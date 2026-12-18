<?php

use Laravel\Sanctum\Http\Middleware\AuthenticateSession;
use Illuminate\Foundation\Http\Middleware\ValidateCsrfToken;

return [
    'stateful' => explode(',', env(
        'SANCTUM_STATEFUL_DOMAINS',
        'localhost,localhost:5173,127.0.0.1,127.0.0.1:5173',
    )),
    'guard' => ['web'],
    'expiration' => (int) env('SANCTUM_EXPIRATION', 10080),
    'token_prefix' => env('SANCTUM_TOKEN_PREFIX', ''),
    'middleware' => [
        'authenticate_session' => AuthenticateSession::class,
        'encrypt_cookies' => Illuminate\Cookie\Middleware\EncryptCookies::class,
        'validate_csrf_token' => ValidateCsrfToken::class,
    ],
];
