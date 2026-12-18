<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\CheckoutSettings;
use App\Services\OrderPricing;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CheckoutController extends Controller
{
    public function show(Request $request, CheckoutSettings $settings): JsonResponse
    {
        $user = $request->user();

        return response()->json([
            'data' => [
                'customer' => [
                    'name' => $user->name,
                    'email' => $user->email,
                    'phone' => $user->phone,
                ],
                'addresses' => $user->addresses()->orderByDesc('is_default')->latest()->get(),
                'paymentMethods' => $settings->paymentMethods(),
            ],
        ]);
    }

    public function quote(Request $request, OrderPricing $pricing): JsonResponse
    {
        $attributes = $request->validate([
            'address_id' => ['nullable', 'integer'],
            'shipping_details' => ['required_without:address_id', 'array'],
            'shipping_details.country' => ['required_with:shipping_details', 'string', 'max:100'],
            'shipping_details.region' => ['nullable', 'string', 'max:120'],
            'shipping_details.city' => ['nullable', 'string', 'max:120'],
            'items' => ['required', 'array', 'min:1', 'max:50'],
            'items.*.product_id' => ['required', 'integer', 'distinct', 'exists:products,id'],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:100'],
        ]);

        $country = $this->countryFor($request, $attributes);
        $quote = $pricing->quote($attributes['items'], $country);

        return response()->json(['data' => $this->quotePayload($quote)]);
    }

    private function countryFor(Request $request, array $attributes): string
    {
        if (isset($attributes['address_id'])) {
            $address = $request->user()->addresses()->find($attributes['address_id']);
            if (! $address) {
                abort(404);
            }

            return $address->country;
        }

        return $attributes['shipping_details']['country'] ?? 'Ethiopia';
    }

    private function quotePayload(array $quote): array
    {
        return [
            'items' => $quote['items']->map(function (array $item): array {
                $image = $item['product']->images[0] ?? null;

                return [
                    'productId' => $item['product']->id,
                    'name' => $item['product']->name,
                    'image' => is_array($image) ? ($image['url'] ?? null) : $image,
                    'quantity' => $item['quantity'],
                    'stock' => $item['product']->stock,
                    'unitPrice' => OrderPricing::fromCents($item['unit_cents']),
                    'lineTotal' => OrderPricing::fromCents($item['line_cents']),
                ];
            })->values(),
            'currency' => $quote['currency'],
            'subtotal' => OrderPricing::fromCents($quote['subtotal_cents']),
            'deliveryFee' => OrderPricing::fromCents($quote['delivery_fee_cents']),
            'discount' => OrderPricing::fromCents($quote['discount_cents']),
            'total' => OrderPricing::fromCents($quote['total_cents']),
            'estimatedDelivery' => app(CheckoutSettings::class)->all()['estimated_delivery'],
        ];
    }
}
