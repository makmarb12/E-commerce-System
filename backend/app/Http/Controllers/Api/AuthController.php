<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function register(Request $request): JsonResponse
    {
        $attributes = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'max:255', 'unique:users,email'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ]);

        $user = User::create($attributes + ['role' => 'customer']);
        $token = $user->createToken('shoplink-web')->plainTextToken;

        return response()->json([
            'data' => $this->userPayload($user),
            'token' => $token,
        ], 201);
    }

    public function login(Request $request): JsonResponse
    {
        $credentials = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);

        $user = User::query()->where('email', $credentials['email'])->first();
        if (! $user || ! Hash::check($credentials['password'], $user->password)) {
            throw ValidationException::withMessages([
                'email' => ['The provided credentials are incorrect.'],
            ]);
        }

        $token = $user->createToken('shoplink-web')->plainTextToken;

        return response()->json([
            'data' => $this->userPayload($user),
            'token' => $token,
        ]);
    }

    public function me(Request $request): JsonResponse
    {
        return response()->json(['data' => $this->userPayload($request->user())]);
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()?->delete();

        return response()->json(['message' => 'Signed out successfully.']);
    }

    public function becomeSeller(Request $request): JsonResponse
    {
        $request->validate([
            'store_name' => ['required', 'string', 'max:120'],
            'phone' => ['required', 'string', 'max:30'],
        ]);

        $user = $request->user();
        if ($user->role === 'admin') {
            return response()->json(['message' => 'Administrators cannot register as sellers.'], 422);
        }

        $user->update([
            'role' => 'seller',
            'store_name' => $request->string('store_name')->trim()->value(),
            'phone' => $request->string('phone')->trim()->value(),
        ]);

        return response()->json(['data' => $this->userPayload($user->fresh())]);
    }

    private function userPayload(User $user): array
    {
        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'role' => $user->role,
            'storeName' => $user->store_name,
            'phone' => $user->phone,
            'profileImageUrl' => $user->profile_image_path
                ? Storage::disk('public')->url($user->profile_image_path)
                : null,
            'storeDescription' => $user->store_description,
            'storeLogoUrl' => $user->store_logo_path
                ? Storage::disk('public')->url($user->store_logo_path)
                : null,
            'storeLocation' => $user->store_location,
            'emailVerified' => $user->email_verified_at !== null,
        ];
    }
}
