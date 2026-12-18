<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Models\Product;
use App\Models\SellerEarning;
use App\Services\CheckoutSettings;
use App\Services\OrderPricing;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class AdminOrderController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $this->authorizeAdmin($request);
        $orders = Order::query()
            ->with(['items:id,order_id,product_id,seller_id,product_name,quantity,unit_price,line_total,fulfillment_status', 'payments:id,order_id,provider,transaction_reference,status,amount,currency'])
            ->latest()
            ->paginate(20);

        return response()->json($orders);
    }

    public function update(Request $request, Order $order): JsonResponse
    {
        $this->authorizeAdmin($request);
        $attributes = $request->validate([
            'status' => ['sometimes', 'required', 'in:pending,awaiting_payment,paid,processing,shipped,delivered,cancelled,refunded'],
            'payment_status' => ['sometimes', 'required', 'in:pending,paid,failed,cancelled,refunded'],
            'note' => ['nullable', 'string', 'max:255'],
        ]);
        if (! isset($attributes['status']) && ! isset($attributes['payment_status'])) {
            throw ValidationException::withMessages(['status' => ['Provide an order or payment status to update.']]);
        }

        $order = DB::transaction(function () use ($attributes, $order, $request): Order {
            $locked = Order::query()->lockForUpdate()->findOrFail($order->id);
            $oldStatus = $locked->status;
            $oldPaymentStatus = $locked->payment_status;
            $newStatus = $attributes['status'] ?? $oldStatus;
            $newPaymentStatus = $attributes['payment_status'] ?? $oldPaymentStatus;

            if ($newStatus === 'refunded') {
                $newPaymentStatus = 'refunded';
            }
            if ($newPaymentStatus === 'refunded') {
                $newStatus = 'refunded';
            } elseif ($newPaymentStatus === 'paid' && in_array($newStatus, ['pending', 'awaiting_payment'], true)) {
                $newStatus = 'paid';
            } elseif ($newStatus === 'cancelled' && $newPaymentStatus === 'pending') {
                $newPaymentStatus = 'cancelled';
            }
            if ($oldPaymentStatus === 'refunded' && $newPaymentStatus !== 'refunded') {
                throw ValidationException::withMessages([
                    'payment_status' => ['A refunded payment cannot be reactivated.'],
                ]);
            }
            if ($oldPaymentStatus === 'paid' && ! in_array($newPaymentStatus, ['paid', 'refunded'], true)) {
                throw ValidationException::withMessages([
                    'payment_status' => ['A confirmed payment can only remain paid or be refunded.'],
                ]);
            }
            if ($newStatus === 'delivered' && $newPaymentStatus === 'pending') {
                throw ValidationException::withMessages([
                    'payment_status' => ['Confirm payment before marking this order delivered.'],
                ]);
            }
            if (
                $newPaymentStatus === 'paid'
                && $oldPaymentStatus !== 'paid'
                && $locked->payment_method !== 'cash_on_delivery'
            ) {
                throw ValidationException::withMessages([
                    'payment_status' => ['Online payments must be confirmed by the configured provider verifier.'],
                ]);
            }
            if ($oldStatus === 'refunded' && $newStatus !== 'refunded') {
                throw ValidationException::withMessages([
                    'status' => ['A refunded order cannot be reactivated.'],
                ]);
            }
            if ($oldStatus === 'cancelled' && ! in_array($newStatus, ['cancelled', 'refunded'], true)) {
                throw ValidationException::withMessages([
                    'status' => ['A cancelled order cannot be reactivated.'],
                ]);
            }
            if (in_array($newStatus, ['cancelled', 'refunded'], true) && $oldPaymentStatus === 'paid' && $newPaymentStatus !== 'refunded') {
                throw ValidationException::withMessages([
                    'payment_status' => ['A paid order must be refunded before cancellation.'],
                ]);
            }

            $locked->update([
                'status' => $newStatus,
                'payment_status' => $newPaymentStatus,
            ]);
            if ($oldStatus !== $newStatus) {
                $locked->statusHistories()->create([
                    'user_id' => $request->user()->id,
                    'from_status' => $oldStatus,
                    'to_status' => $newStatus,
                    'note' => $attributes['note'] ?? null,
                ]);
            }
            if ($newStatus === 'cancelled' && $oldStatus !== 'cancelled' && $oldPaymentStatus !== 'paid') {
                foreach ($locked->items()->whereNotNull('product_id')->get() as $item) {
                    Product::query()->whereKey($item->product_id)->lockForUpdate()->increment('stock', $item->quantity);
                }
                $locked->items()->update(['fulfillment_status' => 'cancelled']);
            }

            if ($newPaymentStatus !== $oldPaymentStatus) {
                $payment = $locked->payments()->latest()->first();
                $payment?->update(['status' => $newPaymentStatus]);
            }

            if ($newPaymentStatus === 'refunded') {
                SellerEarning::query()->whereIn('order_item_id', $locked->items()->select('id'))
                    ->where('status', 'accrued')
                    ->update(['status' => 'reversed', 'updated_at' => now()]);
            } elseif ($newPaymentStatus === 'paid' && $newStatus === 'delivered') {
                $this->accrueEarnings($locked, app(CheckoutSettings::class)->all()['commission_percent']);
            }

            return $locked->fresh(['items', 'payments']);
        });

        return response()->json(['data' => $order]);
    }

    public function settings(Request $request, CheckoutSettings $settings): JsonResponse
    {
        $this->authorizeAdmin($request);

        return response()->json(['data' => $settings->all()]);
    }

    public function commissions(Request $request): JsonResponse
    {
        $this->authorizeAdmin($request);
        $rows = SellerEarning::query()->with('seller:id,name,store_name')
            ->latest()
            ->paginate(25);
        $totals = SellerEarning::query()
            ->selectRaw('currency, status, SUM(gross_amount) as gross, SUM(commission_amount) as commission, SUM(seller_amount) as seller')
            ->groupBy('currency', 'status')
            ->get();

        return response()->json(['data' => ['totals' => $totals, 'transactions' => $rows]]);
    }

    public function updateSettings(Request $request, CheckoutSettings $settings): JsonResponse
    {
        $this->authorizeAdmin($request);
        $attributes = $request->validate([
            'shipping_fees.ETB.domestic' => ['required', 'numeric', 'min:0', 'max:9999999999.99'],
            'shipping_fees.ETB.international' => ['required', 'numeric', 'min:0', 'max:9999999999.99'],
            'shipping_fees.USD.domestic' => ['required', 'numeric', 'min:0', 'max:9999999999.99'],
            'shipping_fees.USD.international' => ['required', 'numeric', 'min:0', 'max:9999999999.99'],
            'estimated_delivery' => ['nullable', 'string', 'max:120'],
            'commission_percent' => ['required', 'numeric', 'min:0', 'max:100'],
        ]);

        DB::table('platform_settings')->updateOrInsert(
            ['key' => 'checkout'],
            ['value' => json_encode($attributes, JSON_THROW_ON_ERROR), 'updated_at' => now()]
        );

        return response()->json(['data' => $settings->all()]);
    }

    private function authorizeAdmin(Request $request): void
    {
        abort_unless($request->user()->role === 'admin', 403, 'Administrator access required.');
    }

    private function accrueEarnings(Order $order, string|int|float $commissionPercent): void
    {
        $percentCents = OrderPricing::toCents(number_format((float) $commissionPercent, 2, '.', ''));
        foreach ($order->items()->whereNotNull('seller_id')->get() as $item) {
            $grossCents = OrderPricing::toCents((string) $item->line_total);
            $commissionCents = intdiv(($grossCents * $percentCents) + 5000, 10000);
            SellerEarning::query()->updateOrCreate(
                ['order_item_id' => $item->id],
                [
                    'seller_id' => $item->seller_id,
                    'gross_amount' => OrderPricing::fromCents($grossCents),
                    'commission_amount' => OrderPricing::fromCents($commissionCents),
                    'seller_amount' => OrderPricing::fromCents($grossCents - $commissionCents),
                    'commission_percent' => number_format((float) $commissionPercent, 2, '.', ''),
                    'currency' => $order->currency,
                    'status' => 'accrued',
                ]
            );
        }
    }
}
