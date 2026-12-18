<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('addresses', function (Blueprint $table): void {
            $table->string('country', 100)->default('Ethiopia');
            $table->string('postal_code', 30)->nullable();
        });

        Schema::table('orders', function (Blueprint $table): void {
            $table->char('currency', 3)->default('ETB');
            $table->decimal('discount', 12, 2)->default(0);
            $table->string('shipping_method', 40)->default('standard');
            $table->json('shipping_details')->nullable();
            $table->string('estimated_delivery', 120)->nullable();
            $table->uuid('idempotency_key')->nullable();
            $table->unique(['user_id', 'idempotency_key']);
        });

        Schema::table('order_items', function (Blueprint $table): void {
            $table->foreignId('seller_id')->nullable()->after('product_id')->constrained('users')->nullOnDelete();
            $table->string('fulfillment_status', 30)->default('pending');
        });

        Schema::create('payments', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('order_id')->constrained()->cascadeOnDelete();
            $table->string('provider', 40);
            $table->string('transaction_reference', 80)->unique();
            $table->string('provider_reference', 120)->nullable();
            $table->string('status', 30)->default('pending');
            $table->decimal('amount', 12, 2);
            $table->char('currency', 3);
            $table->json('metadata')->nullable();
            $table->timestamp('verified_at')->nullable();
            $table->timestamps();
            $table->index(['order_id', 'status']);
        });

        Schema::create('seller_earnings', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('order_item_id')->unique()->constrained()->cascadeOnDelete();
            $table->foreignId('seller_id')->nullable()->constrained('users')->nullOnDelete();
            $table->decimal('gross_amount', 12, 2);
            $table->decimal('commission_amount', 12, 2);
            $table->decimal('seller_amount', 12, 2);
            $table->decimal('commission_percent', 5, 2);
            $table->char('currency', 3);
            $table->string('status', 20)->default('accrued');
            $table->timestamps();
            $table->index(['seller_id', 'status']);
        });

        Schema::create('order_status_histories', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('order_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->string('from_status', 30)->nullable();
            $table->string('to_status', 30);
            $table->string('note', 255)->nullable();
            $table->timestamps();
            $table->index(['order_id', 'created_at']);
        });

        Schema::create('platform_settings', function (Blueprint $table): void {
            $table->string('key', 80)->primary();
            $table->json('value');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('platform_settings');
        Schema::dropIfExists('order_status_histories');
        Schema::dropIfExists('seller_earnings');
        Schema::dropIfExists('payments');
        Schema::table('order_items', function (Blueprint $table): void {
            $table->dropForeign(['seller_id']);
            $table->dropColumn(['seller_id', 'fulfillment_status']);
        });
        Schema::table('orders', function (Blueprint $table): void {
            $table->dropUnique(['user_id', 'idempotency_key']);
            $table->dropColumn([
                'currency',
                'discount',
                'shipping_method',
                'shipping_details',
                'estimated_delivery',
                'idempotency_key',
            ]);
        });
        Schema::table('addresses', function (Blueprint $table): void {
            $table->dropColumn(['country', 'postal_code']);
        });
    }
};
