<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Order;
use App\Models\Payment;
use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class CheckoutApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_checkout_quote_uses_database_prices_and_admin_shipping_rates_and_order_is_idempotent(): void
    {
        $seller = $this->createUser('Seller', 'seller@example.com', 'seller');
        $customer = $this->createUser('Customer', 'customer@example.com', 'customer');
        $product = $this->createProduct($seller, '100.25', 5);
        $addressId = $this->createAddress($customer);
        $admin = $this->createUser('Admin', 'admin@example.com', 'admin');

        Sanctum::actingAs($admin);
        $this->putJson('/api/admin/settings/checkout', [
            'shipping_fees' => [
                'ETB' => ['domestic' => '20.50', 'international' => '99.00'],
                'USD' => ['domestic' => '2.00', 'international' => '12.00'],
            ],
            'estimated_delivery' => 'Confirm with seller',
            'commission_percent' => '10.00',
        ])->assertOk();

        Sanctum::actingAs($customer);
        $this->getJson('/api/checkout')->assertOk();
        $items = [['product_id' => $product->id, 'quantity' => 2]];
        $this->postJson('/api/checkout/quote', ['address_id' => $addressId, 'items' => $items])
            ->assertOk()
            ->assertJsonPath('data.subtotal', '200.50')
            ->assertJsonPath('data.deliveryFee', '20.50')
            ->assertJsonPath('data.total', '221.00')
            ->assertJsonPath('data.currency', 'ETB');

        $payload = [
            'customer_name' => 'Customer',
            'email' => 'customer@example.com',
            'phone' => '555-0100',
            'address_id' => $addressId,
            'payment_method' => 'cash_on_delivery',
            'payment_status' => 'paid',
            'total' => 0,
            'delivery_fee' => 0,
            'items' => $items,
            'idempotency_key' => '67f8ea46-a6d2-48aa-9d98-71e5868d9785',
        ];
        $first = $this->postJson('/api/orders', $payload)
            ->assertCreated()
            ->assertJsonPath('data.subtotal', 200.5)
            ->assertJsonPath('data.deliveryFee', 20.5)
            ->assertJsonPath('data.total', 221)
            ->assertJsonPath('data.paymentStatus', 'pending');
        $orderId = $first->json('data.id');

        $this->postJson('/api/orders', $payload)->assertOk()->assertJsonPath('data.id', $orderId);
        $this->assertDatabaseCount('orders', 1);
        $this->assertDatabaseCount('order_items', 1);
        $this->assertDatabaseCount('payments', 1);
        $this->assertDatabaseHas('products', ['id' => $product->id, 'stock' => 3]);
        $this->assertDatabaseHas('order_items', ['order_id' => $orderId, 'seller_id' => $seller->id]);
    }

    public function test_guest_checkout_is_rejected_and_saved_address_must_belong_to_customer(): void
    {
        $customer = $this->createUser('Customer', 'customer@example.com', 'customer');
        $other = $this->createUser('Other', 'other@example.com', 'customer');
        $product = $this->createProduct(null, '20.00', 3);
        $otherAddress = $this->createAddress($other);
        $payload = [
            'customer_name' => 'Customer',
            'phone' => '555-0100',
            'address_id' => $otherAddress,
            'items' => [['product_id' => $product->id, 'quantity' => 1]],
        ];

        $this->postJson('/api/orders', $payload)->assertUnauthorized();
        Sanctum::actingAs($customer);
        $this->postJson('/api/orders', $payload)->assertNotFound();
        $this->postJson('/api/orders', array_replace($payload, ['address_id' => null, 'shipping_address' => null]))
            ->assertUnprocessable();
    }

    public function test_unavailable_products_insufficient_stock_and_mixed_currencies_are_rejected(): void
    {
        $customer = $this->createUser('Customer', 'customer@example.com', 'customer');
        $etbProduct = $this->createProduct(null, '10.00', 1, 'ETB');
        $usdProduct = $this->createProduct(null, '10.00', 1, 'USD');
        Sanctum::actingAs($customer);
        $shipping = ['country' => 'Ethiopia', 'city' => 'Addis Ababa'];

        $this->postJson('/api/checkout/quote', [
            'shipping_details' => $shipping,
            'items' => [['product_id' => $etbProduct->id, 'quantity' => 2]],
        ])->assertUnprocessable();

        $this->postJson('/api/checkout/quote', [
            'shipping_details' => $shipping,
            'items' => [
                ['product_id' => $etbProduct->id, 'quantity' => 1],
                ['product_id' => $usdProduct->id, 'quantity' => 1],
            ],
        ])->assertUnprocessable()->assertJsonValidationErrors('items');

        $etbProduct->update(['is_active' => false]);
        $this->postJson('/api/checkout/quote', [
            'shipping_details' => $shipping,
            'items' => [['product_id' => $etbProduct->id, 'quantity' => 1]],
        ])->assertUnprocessable();
    }

    public function test_customer_cannot_cancel_another_orders_order_and_cancellation_restores_stock(): void
    {
        $customer = $this->createUser('Customer', 'customer@example.com', 'customer');
        $other = $this->createUser('Other', 'other@example.com', 'customer');
        $product = $this->createProduct(null, '10.00', 3);
        Sanctum::actingAs($customer);
        $orderId = $this->placeOrder($product, '3b84a28c-fd6a-4b79-97ce-0f877e87a1d5')->json('data.id');

        Sanctum::actingAs($other);
        $this->postJson("/api/orders/{$orderId}/cancel")->assertNotFound();
        Sanctum::actingAs($customer);
        $this->postJson("/api/orders/{$orderId}/cancel")->assertOk();
        $this->assertDatabaseHas('orders', ['id' => $orderId, 'status' => 'cancelled', 'payment_status' => 'cancelled']);
        $this->assertDatabaseHas('products', ['id' => $product->id, 'stock' => 3]);
    }

    public function test_only_the_ordered_seller_can_advance_fulfillment_and_delivery_requires_admin(): void
    {
        $seller = $this->createUser('Seller', 'seller@example.com', 'seller');
        $otherSeller = $this->createUser('Other Seller', 'other@example.com', 'seller');
        $customer = $this->createUser('Customer', 'customer@example.com', 'customer');
        $product = $this->createProduct($seller, '50.00', 4);
        Sanctum::actingAs($customer);
        $order = $this->placeOrder($product, 'e991f307-bde9-4ee7-81dd-4511a30da150')->json('data.id');

        Sanctum::actingAs($otherSeller);
        $this->getJson('/api/seller/orders')->assertOk()->assertJsonCount(0, 'data');
        $this->putJson("/api/seller/orders/{$order}/status", ['status' => 'processing'])->assertNotFound();

        Sanctum::actingAs($seller);
        $this->getJson('/api/seller/orders')->assertOk()
            ->assertJsonPath('data.0.customerName', 'Customer')
            ->assertJsonPath('data.0.items.0.name', $product->name);
        $this->putJson("/api/seller/orders/{$order}/status", ['status' => 'processing'])->assertOk();
        $this->putJson("/api/seller/orders/{$order}/status", ['status' => 'shipped'])->assertOk();
        $this->putJson("/api/seller/orders/{$order}/status", ['status' => 'delivered'])->assertUnprocessable();

        Sanctum::actingAs($customer);
        $this->getJson("/api/orders/{$order}")->assertOk();
        $this->assertDatabaseHas('orders', ['id' => $order, 'status' => 'shipped']);
    }

    public function test_admin_confirms_payment_and_delivery_to_accrue_commission_once_and_refund_reverses_it(): void
    {
        $seller = $this->createUser('Seller', 'seller@example.com', 'seller');
        $customer = $this->createUser('Customer', 'customer@example.com', 'customer');
        $admin = $this->createUser('Admin', 'admin@example.com', 'admin');
        $product = $this->createProduct($seller, '100.00', 5);
        Sanctum::actingAs($customer);
        $orderId = $this->placeOrder($product, '202a0baf-a777-40fc-9699-a74b29ff46e1')->json('data.id');
        $order = Order::findOrFail($orderId);

        Sanctum::actingAs($customer);
        $this->getJson('/api/admin/orders')->assertForbidden();
        $payment = Payment::query()->where('order_id', $order->id)->firstOrFail();
        $this->postJson("/api/payments/{$payment->id}/verify")->assertConflict()
            ->assertJsonPath('data.status', 'pending');
        $unconfiguredProviderPayment = $order->payments()->create([
            'provider' => 'chapa',
            'transaction_reference' => 'CHAPA-PENDING-TEST',
            'status' => 'pending',
            'amount' => $order->total,
            'currency' => $order->currency,
        ]);
        $this->postJson("/api/payments/{$unconfiguredProviderPayment->id}/verify")
            ->assertServiceUnavailable()
            ->assertJsonPath('data.status', 'pending');
        $this->assertDatabaseHas('payments', ['id' => $unconfiguredProviderPayment->id, 'status' => 'pending']);

        Sanctum::actingAs($admin);
        $this->putJson('/api/admin/settings/checkout', [
            'shipping_fees' => [
                'ETB' => ['domestic' => 0, 'international' => 0],
                'USD' => ['domestic' => 0, 'international' => 0],
            ],
            'estimated_delivery' => null,
            'commission_percent' => '10.00',
        ])->assertOk();
        $this->getJson('/api/admin/orders')->assertOk();
        $order->update(['payment_method' => 'chapa']);
        $this->putJson("/api/admin/orders/{$orderId}", [
            'status' => 'delivered',
            'payment_status' => 'paid',
        ])->assertUnprocessable();
        $order->update(['payment_method' => 'cash_on_delivery']);
        $this->putJson("/api/admin/orders/{$orderId}", [
            'status' => 'delivered',
            'payment_status' => 'paid',
        ])->assertOk();
        $this->putJson("/api/admin/orders/{$orderId}", [
            'status' => 'delivered',
            'payment_status' => 'paid',
        ])->assertOk();
        $this->assertDatabaseCount('seller_earnings', 1);
        $this->assertDatabaseHas('seller_earnings', [
            'order_item_id' => $order->items()->value('id'),
            'gross_amount' => '100.00',
            'commission_amount' => '10.00',
            'seller_amount' => '90.00',
            'status' => 'accrued',
        ]);

        $this->putJson("/api/admin/orders/{$orderId}", ['status' => 'refunded'])->assertOk();
        $this->assertDatabaseHas('seller_earnings', ['order_item_id' => $order->items()->value('id'), 'status' => 'reversed']);
        $this->assertDatabaseHas('orders', ['id' => $orderId, 'payment_status' => 'refunded']);
    }

    private function placeOrder(Product $product, string $key)
    {
        return $this->postJson('/api/orders', [
            'customer_name' => 'Customer',
            'email' => 'customer@example.com',
            'phone' => '555-0100',
            'shipping_address' => '12 Market Street',
            'items' => [['product_id' => $product->id, 'quantity' => 1]],
            'idempotency_key' => $key,
        ])->assertCreated();
    }

    private function createAddress(User $user): int
    {
        return $user->addresses()->create([
            'recipient_name' => $user->name,
            'phone' => '555-0100',
            'city' => 'Addis Ababa',
            'region' => 'Addis Ababa',
            'country' => 'Ethiopia',
            'street' => '12 Market Street',
            'is_default' => true,
        ])->id;
    }

    private function createUser(string $name, string $email, string $role): User
    {
        return User::create([
            'name' => $name,
            'email' => $email,
            'password' => Hash::make('Password123!'),
            'role' => $role,
        ]);
    }

    private function createProduct(?User $seller, string $price, int $stock, string $currency = 'ETB'): Product
    {
        $category = Category::create([
            'name' => 'Checkout category',
            'slug' => 'checkout-category-'.Category::count(),
            'is_active' => true,
        ]);

        return Product::create([
            'seller_id' => $seller?->id,
            'category_id' => $category->id,
            'name' => 'Checkout item '.Product::count(),
            'slug' => 'checkout-item-'.Product::count(),
            'description' => 'A checkout test product.',
            'price' => $price,
            'currency' => $currency,
            'type' => 'physical',
            'stock' => $stock,
            'images' => [],
            'is_active' => true,
        ]);
    }
}
