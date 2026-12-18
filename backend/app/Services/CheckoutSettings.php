<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;

class CheckoutSettings
{
    public function all(): array
    {
        $defaults = [
            'shipping_fees' => config('shoplink.shipping_fees'),
            'estimated_delivery' => config('shoplink.estimated_delivery'),
            'commission_percent' => config('shoplink.commission_percent'),
        ];

        $stored = DB::table('platform_settings')->where('key', 'checkout')->value('value');
        if (! is_string($stored)) {
            return $defaults;
        }

        $decoded = json_decode($stored, true);

        return is_array($decoded) ? array_replace_recursive($defaults, $decoded) : $defaults;
    }

    public function shippingFee(string $currency, string $country): string
    {
        $zone = in_array(strtoupper(trim($country)), ['ET', 'ETH', 'ETHIOPIA'], true)
            ? 'domestic'
            : 'international';

        return (string) ($this->all()['shipping_fees'][$currency][$zone] ?? '0.00');
    }

    public function paymentMethods(): array
    {
        return [
            [
                'id' => 'cash_on_delivery',
                'label' => 'Cash on delivery',
                'available' => true,
                'description' => 'Pay when your order is delivered.',
            ],
        ];
    }
}
