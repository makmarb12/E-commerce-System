<?php

use Illuminate\Support\Facades\Artisan;

Artisan::command('shoplink:status', function () {
    $this->info('ShopLink API is ready.');
})->purpose('Check the ShopLink API setup');
