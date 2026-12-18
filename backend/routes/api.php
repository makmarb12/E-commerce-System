<?php

use App\Http\Controllers\Api\AccountController;
use App\Http\Controllers\Api\AdminOrderController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CategoryController;
use App\Http\Controllers\Api\CheckoutController;
use App\Http\Controllers\Api\OrderController;
use App\Http\Controllers\Api\PaymentController;
use App\Http\Controllers\Api\ProductController;
use App\Http\Controllers\Api\SellerDashboardController;
use App\Http\Controllers\Api\SellerProductController;
use Illuminate\Support\Facades\Route;

Route::get('/categories', [CategoryController::class, 'index']);
Route::get('/products', [ProductController::class, 'index']);
Route::get('/products/{product:slug}', [ProductController::class, 'show']);

Route::prefix('auth')->group(function () {
    Route::post('/register', [AuthController::class, 'register'])->middleware('throttle:6,1');
    Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:6,1');
    Route::middleware('auth:sanctum')->group(function () {
        Route::get('/me', [AuthController::class, 'me']);
        Route::post('/logout', [AuthController::class, 'logout']);
        Route::post('/seller', [AuthController::class, 'becomeSeller']);
        Route::put('/change-password', [AccountController::class, 'changePassword'])->middleware('throttle:6,1');
    });
});

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/checkout', [CheckoutController::class, 'show']);
    Route::post('/checkout/quote', [CheckoutController::class, 'quote'])->middleware('throttle:30,1');
    Route::post('/orders', [OrderController::class, 'store'])->middleware('throttle:10,1');
    Route::get('/orders', [OrderController::class, 'index']);
    Route::get('/orders/{order}', [OrderController::class, 'show']);
    Route::post('/orders/{order}/cancel', [OrderController::class, 'cancel'])->middleware('throttle:10,1');
    Route::get('/payments/{payment}', [PaymentController::class, 'show']);
    Route::post('/payments/{payment}/verify', [PaymentController::class, 'verify'])->middleware('throttle:10,1');
    Route::get('/profile', [AccountController::class, 'showProfile']);
    Route::put('/profile', [AccountController::class, 'updateProfile']);
    Route::post('/profile/avatar', [AccountController::class, 'updateAvatar']);
    Route::get('/settings', [AccountController::class, 'showSettings']);
    Route::put('/settings', [AccountController::class, 'updateSettings']);
    Route::get('/addresses', [AccountController::class, 'addresses']);
    Route::post('/addresses', [AccountController::class, 'storeAddress']);
    Route::put('/addresses/{address}', [AccountController::class, 'updateAddress']);
    Route::delete('/addresses/{address}', [AccountController::class, 'deleteAddress']);
    Route::get('/saved-products', [AccountController::class, 'savedProducts']);
    Route::post('/saved-products/{product}', [AccountController::class, 'saveProduct']);
    Route::delete('/saved-products/{product}', [AccountController::class, 'removeSavedProduct']);
    Route::prefix('seller')->group(function () {
        Route::get('/dashboard', [SellerDashboardController::class, 'show']);
        Route::get('/orders', [SellerDashboardController::class, 'orders']);
        Route::put('/orders/{order}/status', [SellerDashboardController::class, 'updateOrderStatus'])->middleware('throttle:20,1');
        Route::get('/products', [SellerProductController::class, 'index']);
        Route::post('/products', [SellerProductController::class, 'store']);
        Route::put('/products/{product}', [SellerProductController::class, 'update']);
        Route::delete('/products/{product}', [SellerProductController::class, 'destroy']);
    });
    Route::prefix('admin')->group(function () {
        Route::get('/orders', [AdminOrderController::class, 'index']);
        Route::get('/reports/commissions', [AdminOrderController::class, 'commissions']);
        Route::put('/orders/{order}', [AdminOrderController::class, 'update'])->middleware('throttle:30,1');
        Route::get('/settings/checkout', [AdminOrderController::class, 'settings']);
        Route::put('/settings/checkout', [AdminOrderController::class, 'updateSettings'])->middleware('throttle:10,1');
    });
});
