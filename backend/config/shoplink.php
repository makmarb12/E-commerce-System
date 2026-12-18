<?php

return [
    'shipping_fees' => [
        'ETB' => [
            'domestic' => env('SHOPLINK_SHIPPING_ETB_DOMESTIC', 0),
            'international' => env('SHOPLINK_SHIPPING_ETB_INTERNATIONAL', 0),
        ],
        'USD' => [
            'domestic' => env('SHOPLINK_SHIPPING_USD_DOMESTIC', 0),
            'international' => env('SHOPLINK_SHIPPING_USD_INTERNATIONAL', 0),
        ],
    ],
    'estimated_delivery' => env('SHOPLINK_ESTIMATED_DELIVERY'),
    'commission_percent' => env('SHOPLINK_COMMISSION_PERCENT', 0),
];
