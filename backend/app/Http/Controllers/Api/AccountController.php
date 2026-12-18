<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\ProductResource;
use App\Models\Address;
use App\Models\Product;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Laravel\Sanctum\PersonalAccessToken;

class AccountController extends Controller
{
    private const DEFAULT_PREFERENCES = [
        'email_notifications' => true,
        'order_notifications' => true,
        'marketing_notifications' => false,
        'store_visible' => true,
        'show_contact_information' => true,
    ];

    public function showProfile(Request $request): JsonResponse
    {
        return response()->json(['data' => $this->profilePayload($request->user())]);
    }

    public function updateProfile(Request $request): JsonResponse
    {
        $user = $request->user();
        $rules = [
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'max:255', Rule::unique('users', 'email')->ignore($user->id)],
            'phone' => ['nullable', 'string', 'max:30'],
        ];

        if ($user->role === 'seller') {
            $rules += [
                'store_name' => ['required', 'string', 'max:120'],
                'store_description' => ['nullable', 'string', 'max:5000'],
                'store_location' => ['nullable', 'string', 'max:255'],
            ];
        } else {
            $rules += [
                'store_name' => ['prohibited'],
                'store_description' => ['prohibited'],
                'store_location' => ['prohibited'],
            ];
        }

        $attributes = $request->validate($rules);
        $emailChanged = strcasecmp($user->email, $attributes['email']) !== 0;
        if ($emailChanged) {
            $attributes['email_verified_at'] = null;
        }
        $user->update($attributes);

        return response()->json([
            'data' => $this->profilePayload($user->fresh()),
            'emailVerificationRequired' => $emailChanged,
        ]);
    }

    public function updateAvatar(Request $request): JsonResponse
    {
        $user = $request->user();
        $attributes = $request->validate([
            'avatar' => ['sometimes', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
            'store_logo' => [
                $user->role === 'seller' ? 'sometimes' : 'prohibited',
                'image',
                'mimes:jpg,jpeg,png,webp',
                'max:5120',
            ],
        ]);

        if (! $request->hasFile('avatar') && ! $request->hasFile('store_logo')) {
            throw ValidationException::withMessages([
                'avatar' => ['Choose a profile photo or store logo to upload.'],
            ]);
        }

        $stored = [];
        foreach (['avatar' => 'profile_image_path', 'store_logo' => 'store_logo_path'] as $field => $column) {
            if (! isset($attributes[$field])) {
                continue;
            }

            $path = Storage::disk('public')->putFile('profiles', $attributes[$field]);
            if ($path === false) {
                foreach ($stored as $newPath) {
                    Storage::disk('public')->delete($newPath);
                }

                return response()->json(['message' => 'The image could not be stored. Please try again.'], 500);
            }
            $stored[$column] = $path;
        }

        $oldPaths = array_intersect_key($user->only(array_keys($stored)), $stored);
        try {
            $user->update($stored);
        } catch (\Throwable $error) {
            foreach ($stored as $newPath) {
                Storage::disk('public')->delete($newPath);
            }

            throw $error;
        }

        foreach ($oldPaths as $oldPath) {
            if ($oldPath) {
                Storage::disk('public')->delete($oldPath);
            }
        }

        return response()->json(['data' => $this->profilePayload($user->fresh())]);
    }

    public function showSettings(Request $request): JsonResponse
    {
        return response()->json([
            'data' => [
                'preferences' => $this->preferences($request->user()),
            ],
        ]);
    }

    public function updateSettings(Request $request): JsonResponse
    {
        $user = $request->user();
        $attributes = $request->validate([
            'preferences' => ['required', 'array:email_notifications,order_notifications,marketing_notifications,store_visible,show_contact_information'],
            'preferences.email_notifications' => ['required', 'boolean'],
            'preferences.order_notifications' => ['required', 'boolean'],
            'preferences.marketing_notifications' => ['required', 'boolean'],
            'preferences.store_visible' => ['required', 'boolean'],
            'preferences.show_contact_information' => ['required', 'boolean'],
        ]);

        $preferences = array_replace($this->preferences($user), $attributes['preferences']);
        if ($user->role !== 'seller') {
            $preferences['store_visible'] = false;
            $preferences['show_contact_information'] = false;
        }

        $user->update(['settings' => $preferences]);

        return response()->json(['data' => ['preferences' => $preferences]]);
    }

    public function changePassword(Request $request): JsonResponse
    {
        $attributes = $request->validate([
            'current_password' => ['required', 'string'],
            'password' => ['required', 'string', 'min:8', 'confirmed', 'different:current_password'],
        ]);

        $user = $request->user();
        if (! Hash::check($attributes['current_password'], $user->password)) {
            throw ValidationException::withMessages([
                'current_password' => ['The current password is incorrect.'],
            ]);
        }

        $user->update(['password' => $attributes['password']]);
        $currentToken = $user->currentAccessToken();
        $tokens = $user->tokens();
        if ($currentToken instanceof PersonalAccessToken) {
            $tokens->where('id', '!=', $currentToken->getKey());
        }
        $tokens->delete();

        return response()->json(['message' => 'Password changed successfully.']);
    }

    public function addresses(Request $request): JsonResponse
    {
        return response()->json([
            'data' => $request->user()->addresses()
                ->orderByDesc('is_default')
                ->latest()
                ->get()
                ->map(fn (Address $address) => $this->addressPayload($address)),
        ]);
    }

    public function storeAddress(Request $request): JsonResponse
    {
        $user = $request->user();
        $attributes = $this->validatedAddress($request);
        $this->rejectDuplicateAddress($user, $attributes);

        $address = DB::transaction(function () use ($user, $attributes): Address {
            $lockedUser = User::query()->lockForUpdate()->findOrFail($user->id);
            $makeDefault = $attributes['is_default'] ?? ! $lockedUser->addresses()->exists();
            if ($makeDefault) {
                $lockedUser->addresses()->update(['is_default' => false]);
            }

            return $lockedUser->addresses()->create($attributes + ['is_default' => $makeDefault]);
        });

        return response()->json(['data' => $this->addressPayload($address)], 201);
    }

    public function updateAddress(Request $request, Address $address): JsonResponse
    {
        $user = $request->user();
        abort_unless($address->user_id === $user->id, 404);

        $attributes = $this->validatedAddress($request);
        $this->rejectDuplicateAddress($user, $attributes, $address);

        DB::transaction(function () use ($user, $address, $attributes): void {
            $lockedUser = User::query()->lockForUpdate()->findOrFail($user->id);
            if ($attributes['is_default'] ?? false) {
                $lockedUser->addresses()->whereKeyNot($address->id)->update(['is_default' => false]);
            }

            $address->update($attributes);
        });

        return response()->json(['data' => $this->addressPayload($address->fresh())]);
    }

    public function deleteAddress(Request $request, Address $address): JsonResponse
    {
        $user = $request->user();
        abort_unless($address->user_id === $user->id, 404);
        $wasDefault = $address->is_default;

        DB::transaction(function () use ($user, $address, $wasDefault): void {
            $lockedUser = User::query()->lockForUpdate()->findOrFail($user->id);
            $address->delete();
            if ($wasDefault) {
                $lockedUser->addresses()->latest()->first()?->update(['is_default' => true]);
            }
        });

        return response()->json(['message' => 'Address deleted successfully.']);
    }

    public function savedProducts(Request $request): JsonResponse
    {
        $products = $request->user()->savedProducts()
            ->where('products.is_active', true)
            ->with(['category:id,name,slug', 'seller:id,name'])
            ->orderByDesc('saved_products.created_at')
            ->get();

        return response()->json([
            'data' => ProductResource::collection($products)->resolve($request),
        ]);
    }

    public function saveProduct(Request $request, Product $product): JsonResponse
    {
        abort_unless($product->is_active, 404);
        DB::table('saved_products')->insertOrIgnore([
            'user_id' => $request->user()->id,
            'product_id' => $product->id,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return response()->json(['message' => 'Product saved successfully.'], 201);
    }

    public function removeSavedProduct(Request $request, Product $product): JsonResponse
    {
        $request->user()->savedProducts()->detach($product->id);

        return response()->json(['message' => 'Saved product removed.']);
    }

    private function profilePayload(User $user): array
    {
        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'role' => $user->role,
            'phone' => $user->phone,
            'storeName' => $user->store_name,
            'storeDescription' => $user->store_description,
            'storeLocation' => $user->store_location,
            'profileImageUrl' => $user->profile_image_path
                ? Storage::disk('public')->url($user->profile_image_path)
                : null,
            'storeLogoUrl' => $user->store_logo_path
                ? Storage::disk('public')->url($user->store_logo_path)
                : null,
            'emailVerified' => $user->email_verified_at !== null,
        ];
    }

    private function preferences(User $user): array
    {
        return array_replace(self::DEFAULT_PREFERENCES, $user->settings ?? []);
    }

    private function validatedAddress(Request $request): array
    {
        return $request->validate([
            'recipient_name' => ['required', 'string', 'max:120'],
            'phone' => ['required', 'string', 'max:30'],
            'city' => ['required', 'string', 'max:120'],
            'region' => ['required', 'string', 'max:120'],
            'country' => ['sometimes', 'required', 'string', 'max:100'],
            'street' => ['required', 'string', 'max:255'],
            'postal_code' => ['nullable', 'string', 'max:30'],
            'additional_details' => ['nullable', 'string', 'max:2000'],
            'is_default' => ['sometimes', 'boolean'],
        ]);
    }

    private function rejectDuplicateAddress(User $user, array $attributes, ?Address $except = null): void
    {
        $duplicate = $user->addresses()
            ->where('recipient_name', $attributes['recipient_name'])
            ->where('phone', $attributes['phone'])
            ->where('city', $attributes['city'])
            ->where('region', $attributes['region'])
            ->where('country', $attributes['country'] ?? 'Ethiopia')
            ->where('street', $attributes['street'])
            ->where('postal_code', $attributes['postal_code'] ?? null)
            ->where('additional_details', $attributes['additional_details'] ?? null)
            ->when($except, fn ($query) => $query->whereKeyNot($except->id))
            ->exists();

        if ($duplicate) {
            throw ValidationException::withMessages([
                'street' => ['This address is already saved to your account.'],
            ]);
        }
    }

    private function addressPayload(Address $address): array
    {
        return [
            'id' => $address->id,
            'recipient_name' => $address->recipient_name,
            'phone' => $address->phone,
            'city' => $address->city,
            'region' => $address->region,
            'country' => $address->country,
            'street' => $address->street,
            'postal_code' => $address->postal_code,
            'additional_details' => $address->additional_details,
            'is_default' => $address->is_default,
        ];
    }
}
