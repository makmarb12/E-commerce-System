<?php

use Illuminate\Support\Facades\Route;

Route::get('/', fn () => response()->json([
    'name' => 'ShopLink API',
    'status' => 'ok',
]));
