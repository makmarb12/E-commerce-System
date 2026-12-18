<?php

namespace App\Http\Controllers\Api;

use App\Contracts\PaymentGateway;
use App\Http\Controllers\Controller;
use App\Models\Payment;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class PaymentController extends Controller
{
    public function show(Request $request, Payment $payment): JsonResponse
    {
        $this->authorizePayment($request, $payment);

        return response()->json(['data' => $payment->only([
            'id',
            'order_id',
            'provider',
            'transaction_reference',
            'provider_reference',
            'status',
            'amount',
            'currency',
            'verified_at',
            'created_at',
        ])]);
    }

    public function verify(Request $request, Payment $payment, PaymentGateway $gateway): JsonResponse
    {
        $this->authorizePayment($request, $payment);
        if ($payment->status !== 'pending') {
            return response()->json(['data' => ['status' => $payment->status]]);
        }
        if ($payment->provider === 'cash_on_delivery') {
            return response()->json([
                'message' => 'Cash-on-delivery payment can only be confirmed by an administrator.',
                'data' => ['status' => 'pending'],
            ], 409);
        }
        if (! $gateway->isConfigured($payment->provider)) {
            return response()->json([
                'message' => 'This payment provider is not configured. The payment remains pending.',
                'data' => ['status' => 'pending'],
            ], 503);
        }
        if (! $gateway->verify($payment)) {
            return response()->json([
                'message' => 'The provider has not confirmed this payment.',
                'data' => ['status' => 'pending'],
            ], 409);
        }

        $payment = DB::transaction(function () use ($payment): Payment {
            $lockedPayment = Payment::query()->lockForUpdate()->findOrFail($payment->id);
            if ($lockedPayment->status !== 'pending') {
                return $lockedPayment;
            }
            $order = $lockedPayment->order()->lockForUpdate()->firstOrFail();
            if (in_array($order->status, ['cancelled', 'refunded'], true)) {
                abort(409, 'A cancelled or refunded order cannot be marked paid.');
            }
            $lockedPayment->update(['status' => 'paid', 'verified_at' => now()]);
            $previousStatus = $order->status;
            $nextStatus = $previousStatus === 'awaiting_payment' ? 'paid' : $previousStatus;
            $order->update(['payment_status' => 'paid', 'status' => $nextStatus]);
            if ($nextStatus !== $previousStatus) {
                $order->statusHistories()->create([
                    'from_status' => $previousStatus,
                    'to_status' => $nextStatus,
                    'note' => 'Payment verified with the payment provider.',
                ]);
            }

            return $lockedPayment->fresh();
        });

        return response()->json(['data' => ['status' => $payment->status]]);
    }

    private function authorizePayment(Request $request, Payment $payment): void
    {
        abort_unless(
            $request->user()->role === 'admin' || $payment->order()->where('user_id', $request->user()->id)->exists(),
            404
        );
    }
}
