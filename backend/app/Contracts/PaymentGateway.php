<?php

namespace App\Contracts;

use App\Models\Payment;

interface PaymentGateway
{
    public function isConfigured(string $provider): bool;

    public function verify(Payment $payment): bool;
}
