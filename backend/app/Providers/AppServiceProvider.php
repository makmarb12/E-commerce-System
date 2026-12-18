<?php

namespace App\Providers;

use App\Contracts\PaymentGateway;
use App\Services\UnavailablePaymentGateway;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->app->bind(PaymentGateway::class, UnavailablePaymentGateway::class);
    }

    public function boot(): void
    {
        //
    }
}
