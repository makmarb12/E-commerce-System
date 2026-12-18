<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class MarketplaceApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_products_are_searchable_and_returned_in_api_shape(): void
    {
        $category = Category::create([
            'name' => 'Electronics',
            'slug' => 'electronics',
            'is_active' => true,
        ]);
        Product::create([
            'category_id' => $category->id,
            'name' => 'Sample Headphones',
            'slug' => 'sample-headphones',
            'description' => 'Wireless audio for everyday use.',
            'price' => 1000,
            'currency' => 'ETB',
            'type' => 'physical',
            'stock' => 4,
            'images' => [],
            'is_active' => true,
        ]);

        $this->getJson('/api/products?search=headphones')
            ->assertOk()
            ->assertJsonPath('data.0.name', 'Sample Headphones')
            ->assertJsonPath('data.0.category.name', 'Electronics');
    }

    public function test_products_can_be_filtered_by_a_server_side_price_range(): void
    {
        $withinRange = $this->createProduct(stock: 5, price: 1000);
        $categoryId = $withinRange->category_id;

        foreach ([500, 1500] as $index => $price) {
            Product::create([
                'category_id' => $categoryId,
                'name' => "Price range product {$index}",
                'slug' => "price-range-product-{$index}",
                'description' => 'A product for price range testing.',
                'price' => $price,
                'currency' => 'ETB',
                'type' => 'physical',
                'stock' => 4,
                'images' => [],
                'is_active' => true,
            ]);
        }

        $this->getJson('/api/products?min_price=750&max_price=1250')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $withinRange->id)
            ->assertJsonPath('meta.total', 1);
    }

    public function test_products_can_be_sorted_by_popularity(): void
    {
        $category = Category::create([
            'name' => 'Popular category',
            'slug' => 'popular-category',
            'is_active' => true,
        ]);
        foreach ([['popular-item', 12], ['less-reviewed-item', 2]] as [$slug, $reviews]) {
            Product::create([
                'category_id' => $category->id,
                'name' => $slug,
                'slug' => $slug,
                'description' => 'A product for popularity sorting.',
                'price' => 1000,
                'currency' => 'ETB',
                'type' => 'physical',
                'stock' => 5,
                'reviews_count' => $reviews,
                'images' => [],
                'is_active' => true,
            ]);
        }

        $this->getJson('/api/products?sort_by=popular')
            ->assertOk()
            ->assertJsonPath('data.0.slug', 'popular-item');
    }

    public function test_products_can_be_sorted_by_creation_date_newest_first(): void
    {
        $older = $this->createProduct(stock: 5, price: 1000);
        $newer = Product::create([
            'category_id' => $older->category_id,
            'name' => 'Newest product',
            'slug' => 'newest-product',
            'description' => 'A product created most recently.',
            'price' => 1000,
            'currency' => 'ETB',
            'type' => 'physical',
            'stock' => 5,
            'images' => [],
            'is_active' => true,
        ]);
        $older->forceFill(['created_at' => now()->subDay()])->save();
        $newer->forceFill(['created_at' => now()])->save();

        $this->getJson('/api/products?sort_by=newest')
            ->assertOk()
            ->assertJsonPath('data.0.slug', 'newest-product');
    }

    public function test_order_placement_requires_authentication(): void
    {
        $this->postJson('/api/orders', [])
            ->assertUnauthorized();
    }

    public function test_order_uses_server_prices_and_decrements_stock(): void
    {
        $product = $this->createProduct(stock: 5, price: 1250);
        $customer = $this->createCustomer();
        Sanctum::actingAs($customer);

        $this->postJson('/api/orders', [
            'customer_name' => 'Test Customer',
            'phone' => '555-0100',
            'shipping_address' => '1 Market Street',
            'items' => [['product_id' => $product->id, 'quantity' => 2]],
        ])
            ->assertCreated()
            ->assertJsonPath('data.total', 2500);

        $this->assertDatabaseHas('products', ['id' => $product->id, 'stock' => 3]);
        $this->assertDatabaseHas('orders', ['user_id' => $customer->id, 'customer_name' => 'Test Customer', 'total' => 2500]);
    }

    public function test_order_rejects_insufficient_stock_without_changing_inventory(): void
    {
        $product = $this->createProduct(stock: 1, price: 1250);
        Sanctum::actingAs($this->createCustomer());

        $this->postJson('/api/orders', [
            'customer_name' => 'Test Customer',
            'phone' => '555-0100',
            'shipping_address' => '1 Market Street',
            'items' => [['product_id' => $product->id, 'quantity' => 2]],
        ])->assertUnprocessable();

        $this->assertDatabaseHas('products', ['id' => $product->id, 'stock' => 1]);
        $this->assertDatabaseCount('orders', 0);
    }

    private function createCustomer(): User
    {
        return User::create([
            'name' => 'Test Customer',
            'email' => 'customer@example.com',
            'password' => Hash::make('Password123!'),
            'role' => 'customer',
        ]);
    }

    private function createProduct(int $stock, int $price): Product
    {
        $category = Category::create([
            'name' => 'Test category',
            'slug' => 'test-category',
            'is_active' => true,
        ]);

        return Product::create([
            'category_id' => $category->id,
            'name' => 'Test product',
            'slug' => 'test-product',
            'description' => 'A product for API tests.',
            'price' => $price,
            'currency' => 'ETB',
            'type' => 'physical',
            'stock' => $stock,
            'images' => [],
            'is_active' => true,
        ]);
    }
}
