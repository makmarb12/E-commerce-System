<?php

namespace Tests\Feature;

use App\Models\Address;
use App\Models\Category;
use App\Models\Order;
use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AccountApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_profile_updates_only_the_authenticated_users_details_and_resets_email_verification(): void
    {
        $user = $this->createUser('Customer', 'customer@example.com', 'customer');
        $user->forceFill(['email_verified_at' => now()])->save();
        $other = $this->createUser('Other Customer', 'other@example.com', 'customer');
        Sanctum::actingAs($user);

        $this->getJson('/api/profile')->assertOk()
            ->assertJsonPath('data.email', 'customer@example.com')
            ->assertJsonPath('data.emailVerified', true);

        $this->putJson('/api/profile', [
            'name' => 'Updated Customer',
            'email' => 'updated@example.com',
            'phone' => '555-0101',
        ])->assertOk()
            ->assertJsonPath('emailVerificationRequired', true)
            ->assertJsonPath('data.name', 'Updated Customer')
            ->assertJsonPath('data.emailVerified', false);

        $this->assertDatabaseHas('users', ['id' => $user->id, 'name' => 'Updated Customer', 'email' => 'updated@example.com', 'email_verified_at' => null]);
        $this->assertDatabaseHas('users', ['id' => $other->id, 'name' => 'Other Customer', 'email' => 'other@example.com']);
    }

    public function test_seller_can_update_store_profile_and_customer_cannot(): void
    {
        $seller = $this->createUser('Seller', 'seller@example.com', 'seller');
        Sanctum::actingAs($seller);

        $this->putJson('/api/profile', [
            'name' => 'Seller Name',
            'email' => 'seller@example.com',
            'phone' => '555-0200',
            'store_name' => 'New Shop',
            'store_description' => 'Handmade goods for everyday life.',
            'store_location' => 'Addis Ababa',
        ])->assertOk()
            ->assertJsonPath('data.storeName', 'New Shop')
            ->assertJsonPath('data.storeDescription', 'Handmade goods for everyday life.')
            ->assertJsonPath('data.storeLocation', 'Addis Ababa');

        $this->putJson('/api/settings', [
            'preferences' => [
                'email_notifications' => false,
                'order_notifications' => true,
                'marketing_notifications' => false,
                'store_visible' => false,
                'show_contact_information' => true,
            ],
        ])->assertOk()
            ->assertJsonPath('data.preferences.store_visible', false)
            ->assertJsonPath('data.preferences.show_contact_information', true);

        Sanctum::actingAs($this->createUser('Customer', 'customer@example.com', 'customer'));
        $this->putJson('/api/profile', [
            'name' => 'Customer',
            'email' => 'customer@example.com',
            'store_name' => 'Not allowed',
        ])->assertUnprocessable();
    }

    public function test_profile_image_upload_is_validated_and_persisted(): void
    {
        Storage::fake('public');
        $seller = $this->createUser('Seller', 'seller@example.com', 'seller');
        Sanctum::actingAs($seller);
        $image = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lO8AAAAASUVORK5CYII=');

        $this->postJson('/api/profile/avatar', [
            'avatar' => UploadedFile::fake()->createWithContent('portrait.png', $image),
            'store_logo' => UploadedFile::fake()->createWithContent('logo.png', $image),
        ])->assertOk()
            ->assertJsonPath('data.role', 'seller');

        $seller->refresh();
        $this->assertNotNull($seller->profile_image_path);
        $this->assertNotNull($seller->store_logo_path);
        Storage::disk('public')->assertExists($seller->profile_image_path);
        Storage::disk('public')->assertExists($seller->store_logo_path);
    }

    public function test_password_change_requires_the_current_password_and_revokes_other_tokens(): void
    {
        $user = $this->createUser('Customer', 'customer@example.com', 'customer');
        $user->createToken('other-device');
        $currentToken = $user->createToken('current-device');

        $this->withToken($currentToken->plainTextToken)->putJson('/api/auth/change-password', [
            'current_password' => 'wrong-password',
            'password' => 'NewPassword123!',
            'password_confirmation' => 'NewPassword123!',
        ])->assertUnprocessable();

        $this->withToken($currentToken->plainTextToken)->putJson('/api/auth/change-password', [
            'current_password' => 'Password123!',
            'password' => 'NewPassword123!',
            'password_confirmation' => 'NewPassword123!',
        ])->assertOk();

        $this->assertTrue(Hash::check('NewPassword123!', $user->fresh()->password));
        $this->assertDatabaseCount('personal_access_tokens', 1);
    }

    public function test_settings_are_saved_and_store_only_preferences_are_disabled_for_customers(): void
    {
        $user = $this->createUser('Customer', 'customer@example.com', 'customer');
        Sanctum::actingAs($user);

        $this->getJson('/api/settings')->assertOk()
            ->assertJsonPath('data.preferences.order_notifications', true);

        $this->putJson('/api/settings', [
            'preferences' => [
                'email_notifications' => false,
                'order_notifications' => true,
                'marketing_notifications' => true,
                'store_visible' => true,
                'show_contact_information' => true,
            ],
        ])->assertOk()
            ->assertJsonPath('data.preferences.email_notifications', false)
            ->assertJsonPath('data.preferences.store_visible', false)
            ->assertJsonPath('data.preferences.show_contact_information', false);

        $this->assertFalse($user->fresh()->settings['email_notifications']);
    }

    public function test_addresses_are_owned_validated_and_keep_only_one_default(): void
    {
        $user = $this->createUser('Customer', 'customer@example.com', 'customer');
        $other = $this->createUser('Other Customer', 'other@example.com', 'customer');
        Sanctum::actingAs($user);

        $first = $this->postJson('/api/addresses', $this->addressPayload())
            ->assertCreated()
            ->assertJsonPath('data.is_default', true)
            ->json('data.id');
        $second = $this->postJson('/api/addresses', $this->addressPayload(['street' => '22 New Street']))
            ->assertCreated()
            ->assertJsonPath('data.is_default', false)
            ->json('data.id');

        $this->postJson('/api/addresses', $this->addressPayload())
            ->assertUnprocessable()
            ->assertJsonValidationErrors('street');

        $this->putJson("/api/addresses/{$second}", $this->addressPayload([
            'street' => '22 New Street',
            'is_default' => true,
        ]))->assertOk()->assertJsonPath('data.is_default', true);

        Sanctum::actingAs($other);
        $this->putJson("/api/addresses/{$first}", $this->addressPayload())->assertNotFound();
        $this->deleteJson("/api/addresses/{$second}")->assertNotFound();

        Sanctum::actingAs($user);
        $this->deleteJson("/api/addresses/{$second}")->assertOk();
        $this->assertTrue(Address::query()->findOrFail($first)->is_default);
    }

    public function test_saved_products_are_persisted_once_and_scoped_to_the_owner(): void
    {
        $user = $this->createUser('Customer', 'customer@example.com', 'customer');
        $other = $this->createUser('Other Customer', 'other@example.com', 'customer');
        $product = $this->createProduct();
        Sanctum::actingAs($user);

        $this->postJson("/api/saved-products/{$product->id}")->assertCreated();
        $this->postJson("/api/saved-products/{$product->id}")->assertCreated();
        $this->getJson('/api/saved-products')->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $product->id);
        $this->assertDatabaseCount('saved_products', 1);

        Sanctum::actingAs($other);
        $this->getJson('/api/saved-products')->assertOk()->assertJsonCount(0, 'data');
        $this->deleteJson("/api/saved-products/{$product->id}")->assertOk();
        $this->assertDatabaseHas('saved_products', ['user_id' => $user->id, 'product_id' => $product->id]);
    }

    public function test_order_details_are_visible_only_to_the_customer_who_placed_them(): void
    {
        $user = $this->createUser('Customer', 'customer@example.com', 'customer');
        $other = $this->createUser('Other Customer', 'other@example.com', 'customer');
        $order = Order::create([
            'user_id' => $user->id,
            'order_number' => 'SL-260101-ABC123',
            'customer_name' => 'Customer',
            'email' => $user->email,
            'phone' => '555-0100',
            'shipping_address' => '1 Market Street',
            'subtotal' => 1000,
            'delivery_fee' => 0,
            'total' => 1000,
        ]);
        $order->items()->create([
            'product_name' => 'Order item',
            'quantity' => 2,
            'unit_price' => 500,
            'line_total' => 1000,
        ]);

        Sanctum::actingAs($user);
        $this->getJson("/api/orders/{$order->id}")->assertOk()
            ->assertJsonPath('data.order_number', 'SL-260101-ABC123')
            ->assertJsonPath('data.items.0.quantity', 2);

        Sanctum::actingAs($other);
        $this->getJson("/api/orders/{$order->id}")->assertNotFound();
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

    private function createProduct(): Product
    {
        $category = Category::create([
            'name' => 'Account test category',
            'slug' => 'account-test-category',
            'is_active' => true,
        ]);

        return Product::create([
            'category_id' => $category->id,
            'name' => 'Saved product',
            'slug' => 'saved-product',
            'description' => 'A product saved in account tests.',
            'price' => 500,
            'currency' => 'ETB',
            'type' => 'physical',
            'stock' => 4,
            'images' => [],
            'is_active' => true,
        ]);
    }

    private function addressPayload(array $overrides = []): array
    {
        return array_replace([
            'recipient_name' => 'Customer',
            'phone' => '555-0100',
            'city' => 'Addis Ababa',
            'region' => 'Addis Ababa',
            'street' => '12 Market Street',
            'additional_details' => 'Blue gate',
        ], $overrides);
    }
}
