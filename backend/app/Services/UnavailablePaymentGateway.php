<?php

namespace App\Services;

use App\Contracts\PaymentGateway;
use App\Models\Payment;

class UnavailablePaymentGateway implements PaymentGateway
{
    public function isConfigured(string $provider): bool
    {
        return false;
    }

    public function verify(Payment $payment): bool
    {
        return false;
    }
}
