<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Models\Product;
use App\Models\User;
use App\Services\CheckoutSettings;
use App\Services\OrderPricing;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class OrderController extends Controller
{
    public function show(Request $request, Order $order): JsonResponse
    {
        abort_unless($order->user_id === $request->user()->id || $request->user()->role === 'admin', 404);
        $order->load([
            'items:id,order_id,product_id,seller_id,product_name,quantity,unit_price,line_total,fulfillment_status',
            'payments:id,order_id,provider,transaction_reference,status,amount,currency,created_at',
            'statusHistories:id,order_id,from_status,to_status,note,created_at',
        ]);

        return response()->json(['data' => $order]);
    }

    public function index(Request $request): JsonResponse
    {
        $orders = $request->user()
            ->orders()
            ->with([
                'items:id,order_id,product_id,product_name,quantity,unit_price,line_total,fulfillment_status',
                'payments:id,order_id,provider,status,amount,currency',
            ])
            ->latest()
            ->paginate(15);

        return response()->json($orders);
    }

    public function store(Request $request, OrderPricing $pricing, CheckoutSettings $settings): JsonResponse
    {
        $attributes = $request->validate([
            'customer_name' => ['required', 'string', 'max:120'],
            'email' => ['nullable', 'email', 'max:255'],
            'phone' => ['required', 'string', 'max:30'],
            'shipping_address' => ['nullable', 'string', 'max:500'],
            'address_id' => ['nullable', 'integer'],
            'shipping_details' => ['required_without_all:address_id,shipping_address', 'array'],
            'shipping_details.recipient_name' => ['required_with:shipping_details', 'string', 'max:120'],
            'shipping_details.phone' => ['required_with:shipping_details', 'string', 'max:30'],
            'shipping_details.country' => ['required_with:shipping_details', 'string', 'max:100'],
            'shipping_details.region' => ['required_with:shipping_details', 'string', 'max:120'],
            'shipping_details.city' => ['required_with:shipping_details', 'string', 'max:120'],
            'shipping_details.street' => ['required_with:shipping_details', 'string', 'max:255'],
            'shipping_details.postal_code' => ['nullable', 'string', 'max:30'],
            'shipping_details.additional_details' => ['nullable', 'string', 'max:2000'],
            'shipping_details.delivery_instructions' => ['nullable', 'string', 'max:2000'],
            'save_address' => ['sometimes', 'boolean'],
            'shipping_method' => ['sometimes', 'in:standard'],
            'payment_method' => ['sometimes', 'in:cash_on_delivery'],
            'idempotency_key' => ['nullable', 'uuid'],
            'items' => ['required', 'array', 'min:1', 'max:50'],
            'items.*.product_id' => ['required', 'integer', 'distinct', 'exists:products,id'],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:100'],
        ]);

        $shipping = $this->resolveShipping($request, $attributes);
        $key = $attributes['idempotency_key'] ?? null;
        [$order, $created] = DB::transaction(function () use ($attributes, $key, $pricing, $request, $settings, $shipping): array {
            $user = User::query()->lockForUpdate()->findOrFail($request->user()->id);
            if ($key) {
                $existing = $user->orders()->where('idempotency_key', $key)->first();
                if ($existing) {
                    return [$existing->load('items', 'payments'), false];
                }
            }

            $quote = $pricing->quote($attributes['items'], $shipping['country'], true);
            $shippingText = implode(', ', array_filter([
                $shipping['street'],
                $shipping['city'],
                $shipping['region'],
                $shipping['postal_code'] ?? null,
                $shipping['country'],
            ]));

            $order = $user->orders()->create([
                'order_number' => 'SL-'.Str::upper((string) Str::ulid()),
                'customer_name' => $attributes['customer_name'],
                'email' => $attributes['email'] ?? $user->email,
                'phone' => $attributes['phone'],
                'shipping_address' => $attributes['shipping_address'] ?? $shippingText,
                'shipping_details' => $shipping,
                'shipping_method' => $attributes['shipping_method'] ?? 'standard',
                'estimated_delivery' => $settings->all()['estimated_delivery'],
                'currency' => $quote['currency'],
                'subtotal' => OrderPricing::fromCents($quote['subtotal_cents']),
                'delivery_fee' => OrderPricing::fromCents($quote['delivery_fee_cents']),
                'discount' => OrderPricing::fromCents($quote['discount_cents']),
                'total' => OrderPricing::fromCents($quote['total_cents']),
                'status' => 'pending',
                'payment_method' => $attributes['payment_method'] ?? 'cash_on_delivery',
                'payment_status' => 'pending',
                'idempotency_key' => $key,
            ]);

            foreach ($quote['items'] as $item) {
                $product = $item['product'];
                $order->items()->create([
                    'product_id' => $product->id,
                    'seller_id' => $product->seller_id,
                    'product_name' => $product->name,
                    'quantity' => $item['quantity'],
                    'unit_price' => OrderPricing::fromCents($item['unit_cents']),
                    'line_total' => OrderPricing::fromCents($item['line_cents']),
                    'fulfillment_status' => 'pending',
                ]);
                Product::query()->whereKey($product->id)->decrement('stock', $item['quantity']);
            }

            $order->payments()->create([
                'provider' => 'cash_on_delivery',
                'transaction_reference' => 'COD-'.$order->order_number,
                'status' => 'pending',
                'amount' => $order->total,
                'currency' => $order->currency,
            ]);
            $order->statusHistories()->create([
                'user_id' => $user->id,
                'to_status' => 'pending',
                'note' => 'Order placed.',
            ]);
            if (! isset($attributes['address_id']) && ($attributes['save_address'] ?? false)) {
                $this->saveAddress($user, $shipping);
            }

            return [$order->load('items', 'payments'), true];
        });

        return response()->json([
            'data' => [
                'id' => $order->id,
                'orderNumber' => $order->order_number,
                'status' => $order->status,
                'paymentStatus' => $order->payment_status,
                'paymentMethod' => $order->payment_method,
                'currency' => $order->currency,
                'subtotal' => (float) $order->subtotal,
                'deliveryFee' => (float) $order->delivery_fee,
                'discount' => (float) $order->discount,
                'total' => (float) $order->total,
                'estimatedDelivery' => $order->estimated_delivery,
                'items' => $order->items,
            ],
        ], $created ? 201 : 200);
    }

    public function cancel(Request $request, Order $order): JsonResponse
    {
        abort_unless($order->user_id === $request->user()->id, 404);

        DB::transaction(function () use ($order, $request): void {
            $locked = Order::query()->lockForUpdate()->findOrFail($order->id);
            if (! in_array($locked->status, ['pending', 'awaiting_payment'], true) || $locked->payment_status !== 'pending') {
                abort(409, 'This order can no longer be cancelled from your account.');
            }

            $previousStatus = $locked->status;
            foreach ($locked->items()->with('product')->get() as $item) {
                if ($item->product) {
                    Product::query()->whereKey($item->product_id)->lockForUpdate()->increment('stock', $item->quantity);
                }
            }
            $locked->update(['status' => 'cancelled', 'payment_status' => 'cancelled']);
            $locked->payments()->where('status', 'pending')->update(['status' => 'cancelled']);
            $locked->statusHistories()->create([
                'user_id' => $request->user()->id,
                'from_status' => $previousStatus,
                'to_status' => 'cancelled',
                'note' => 'Cancelled by customer.',
            ]);
        });

        return response()->json(['message' => 'Order cancelled.']);
    }

    private function resolveShipping(Request $request, array $attributes): array
    {
        if (isset($attributes['address_id'])) {
            $address = $request->user()->addresses()->find($attributes['address_id']);
            if (! $address) {
                abort(404);
            }

            return [
                'recipient_name' => $address->recipient_name,
                'phone' => $address->phone,
                'country' => $address->country,
                'region' => $address->region,
                'city' => $address->city,
                'street' => $address->street,
                'postal_code' => $address->postal_code,
                'additional_details' => $address->additional_details,
                'delivery_instructions' => $attributes['shipping_details']['delivery_instructions'] ?? null,
            ];
        }

        if (isset($attributes['shipping_details'])) {
            return $attributes['shipping_details'];
        }

        return [
            'recipient_name' => $attributes['customer_name'],
            'phone' => $attributes['phone'],
            'country' => 'Ethiopia',
            'region' => '',
            'city' => '',
            'street' => $attributes['shipping_address'] ?? '',
            'postal_code' => null,
            'additional_details' => null,
            'delivery_instructions' => null,
        ];
    }

    private function saveAddress(User $user, array $shipping): void
    {
        $address = [
            'recipient_name' => $shipping['recipient_name'],
            'phone' => $shipping['phone'],
            'country' => $shipping['country'],
            'region' => $shipping['region'],
            'city' => $shipping['city'],
            'street' => $shipping['street'],
            'postal_code' => $shipping['postal_code'] ?? null,
            'additional_details' => $shipping['additional_details'] ?? null,
        ];
        $exists = $user->addresses()->where($address)->exists();
        if (! $exists) {
            $user->addresses()->create($address + ['is_default' => ! $user->addresses()->exists()]);
        }
    }
}
