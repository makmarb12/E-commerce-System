<?php

namespace App\Services;

use App\Models\Product;
use Illuminate\Support\Collection;
use Illuminate\Validation\ValidationException;

class OrderPricing
{
    public function __construct(private readonly CheckoutSettings $settings) {}

    /**
     * @param  array<int, array{product_id: int|string, quantity: int|string}>  $requestedItems
     * @return array{items: Collection<int, array{product: Product, quantity: int, unit_cents: int, line_cents: int}>, currency: string, subtotal_cents: int, delivery_fee_cents: int, discount_cents: int, total_cents: int}
     */
    public function quote(array $requestedItems, string $country, bool $lockStock = false): array
    {
        usort($requestedItems, fn (array $left, array $right) => (int) $left['product_id'] <=> (int) $right['product_id']);
        $items = collect();
        $currency = null;
        $subtotalCents = 0;

        foreach ($requestedItems as $requestedItem) {
            $query = Product::query();
            if ($lockStock) {
                $query->lockForUpdate();
            }
            $product = $query->findOrFail($requestedItem['product_id']);
            $quantity = (int) $requestedItem['quantity'];

            if (! $product->is_active) {
                throw ValidationException::withMessages([
                    'items' => ["{$product->name} is no longer available."],
                ]);
            }
            if ($product->stock < $quantity) {
                throw ValidationException::withMessages([
                    'items' => ["There is not enough stock for {$product->name}."],
                ]);
            }

            $productCurrency = strtoupper($product->currency);
            if (! in_array($productCurrency, ['ETB', 'USD'], true)) {
                throw ValidationException::withMessages([
                    'items' => ["{$product->name} uses an unsupported currency."],
                ]);
            }
            if ($currency !== null && $currency !== $productCurrency) {
                throw ValidationException::withMessages([
                    'items' => ['Products in different currencies must be checked out separately.'],
                ]);
            }
            $currency = $productCurrency;

            $unitCents = self::toCents((string) $product->price);
            $lineCents = $unitCents * $quantity;
            $subtotalCents += $lineCents;
            if ($subtotalCents > 999_999_999_999) {
                throw ValidationException::withMessages([
                    'items' => ['The order total exceeds the supported amount.'],
                ]);
            }

            $items->push([
                'product' => $product,
                'quantity' => $quantity,
                'unit_cents' => $unitCents,
                'line_cents' => $lineCents,
            ]);
        }

        if ($items->isEmpty()) {
            throw ValidationException::withMessages([
                'items' => ['Your cart is empty.'],
            ]);
        }

        $currency ??= 'ETB';
        $feeCents = self::toCents($this->settings->shippingFee($currency, $country));
        $discountCents = 0;
        if ($subtotalCents + $feeCents > 999_999_999_999) {
            throw ValidationException::withMessages([
                'items' => ['The order total exceeds the supported amount.'],
            ]);
        }

        return [
            'items' => $items,
            'currency' => $currency,
            'subtotal_cents' => $subtotalCents,
            'delivery_fee_cents' => $feeCents,
            'discount_cents' => $discountCents,
            'total_cents' => $subtotalCents + $feeCents - $discountCents,
        ];
    }

    public static function toCents(string $amount): int
    {
        if (! preg_match('/^\d+(?:\.\d{1,2})?$/', $amount)) {
            throw new \InvalidArgumentException('Invalid monetary value.');
        }

        [$whole, $fraction] = array_pad(explode('.', $amount, 2), 2, '');

        return ((int) $whole * 100) + (int) str_pad($fraction, 2, '0');
    }

    public static function fromCents(int $amount): string
    {
        return intdiv($amount, 100).'.'.str_pad((string) ($amount % 100), 2, '0', STR_PAD_LEFT);
    }
}
