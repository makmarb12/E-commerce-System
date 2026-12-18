<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SellerDashboardApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_dashboard_and_orders_report_only_the_sellers_product_sales(): void
    {
        $category = Category::create([
            'name' => 'Seller category',
            'slug' => 'seller-category',
            'is_active' => true,
        ]);
        $seller = $this->createUser('Seller', 'seller@example.com', 'seller');
        $otherSeller = $this->createUser('Other Seller', 'other-seller@example.com', 'seller');
        $buyer = $this->createUser('Buyer', 'buyer@example.com', 'customer');
        $sellerProduct = $this->createProduct($category, $seller, 'Seller item', 'seller-item', 1000);
        $otherProduct = $this->createProduct($category, $otherSeller, 'Other item', 'other-item', 500);

        Sanctum::actingAs($buyer);
        $order = $this->postJson('/api/orders', [
            'customer_name' => 'Buyer',
            'phone' => '555-0100',
            'shipping_address' => '1 Market Street',
            'items' => [
                ['product_id' => $sellerProduct->id, 'quantity' => 2],
                ['product_id' => $otherProduct->id, 'quantity' => 1],
            ],
        ])->assertCreated()->json('data');
        $admin = $this->createUser('Admin', 'admin@example.com', 'admin');
        Sanctum::actingAs($admin);
        $this->putJson('/api/admin/orders/'.$order['id'], [
            'status' => 'delivered',
            'payment_status' => 'paid',
        ])->assertOk();

        Sanctum::actingAs($seller);
        $this->getJson('/api/seller/dashboard')
            ->assertOk()
            ->assertJsonPath('data.stats.totalProducts', 1)
            ->assertJsonPath('data.stats.totalOrders', 1)
            ->assertJsonPath('data.stats.totalRevenue', 2000)
            ->assertJsonPath('data.stats.revenueByCurrency.0.currency', 'ETB')
            ->assertJsonPath('data.stats.revenueByCurrency.0.revenue', 2000)
            ->assertJsonPath('data.stats.totalSales', 2)
            ->assertJsonCount(6, 'data.salesOverview')
            ->assertJsonPath('data.salesOverview.5.orders', 1)
            ->assertJsonPath('data.salesOverview.5.revenue', 2000)
            ->assertJsonPath('data.salesOverview.5.revenueByCurrency.ETB', 2000)
            ->assertJsonPath('data.salesOverview.5.sales', 2)
            ->assertJsonPath('data.recentOrders.0.total', 2000)
            ->assertJsonPath('data.recentOrders.0.items.0.name', 'Seller item')
            ->assertJsonPath('data.latestProducts.0.name', 'Seller item')
            ->assertJsonPath('data.topProducts.0.product.name', 'Seller item')
            ->assertJsonPath('data.topProducts.0.unitsSold', 2)
            ->assertJsonPath('data.topProducts.0.revenue', 2000);

        $this->getJson('/api/seller/orders')
            ->assertOk()
            ->assertJsonPath('data.0.total', 2000)
            ->assertJsonPath('data.0.items.0.name', 'Seller item');
    }

    public function test_seller_dashboard_requires_a_seller_account(): void
    {
        $this->getJson('/api/seller/dashboard')->assertUnauthorized();

        Sanctum::actingAs($this->createUser('Customer', 'customer@example.com', 'customer'));
        $this->getJson('/api/seller/dashboard')->assertForbidden();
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

    private function createProduct(Category $category, User $seller, string $name, string $slug, int $price): Product
    {
        return Product::create([
            'seller_id' => $seller->id,
            'category_id' => $category->id,
            'name' => $name,
            'slug' => $slug,
            'description' => 'A realistic seller product for dashboard tests.',
            'price' => $price,
            'currency' => 'ETB',
            'type' => 'physical',
            'stock' => 10,
            'images' => [],
            'is_active' => true,
        ]);
    }
}
