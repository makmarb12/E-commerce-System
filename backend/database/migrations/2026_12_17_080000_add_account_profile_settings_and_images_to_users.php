<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table): void {
            $table->string('profile_image_path')->nullable();
            $table->text('store_description')->nullable();
            $table->string('store_logo_path')->nullable();
            $table->string('store_location', 255)->nullable();
            $table->json('settings')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table): void {
            $table->dropColumn([
                'profile_image_path',
                'store_description',
                'store_logo_path',
                'store_location',
                'settings',
            ]);
        });
    }
};
