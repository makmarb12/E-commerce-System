<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\ProductResource;
use App\Models\Category;
use App\Models\Product;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class SellerProductController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection|JsonResponse
    {
        if ($request->user()->role !== 'seller') {
            return response()->json(['message' => 'Seller account required.'], 403);
        }

        return ProductResource::collection(
            Product::query()
                ->with(['category:id,name,slug', 'seller:id,name'])
                ->where('seller_id', $request->user()->id)
                ->latest()
                ->paginate(20)
        );
    }

    public function store(Request $request): ProductResource|JsonResponse
    {
        if ($request->user()->role !== 'seller') {
            return response()->json(['message' => 'Seller account required.'], 403);
        }

        $attributes = $request->validate([
            'category_id' => ['required', 'integer', 'exists:categories,id'],
            'name' => ['required', 'string', 'max:180'],
            'description' => ['required', 'string', 'max:10000'],
            'price' => ['required', 'numeric', 'gt:0', 'max:9999999999.99'],
            'old_price' => ['nullable', 'numeric', 'min:0.01', 'max:9999999999.99'],
            'currency' => ['nullable', 'string', 'size:3'],
            'type' => ['required', Rule::in(['physical', 'digital'])],
            'stock' => ['required', 'integer', 'min:0', 'max:1000000'],
            'images' => ['nullable', 'array', 'max:5'],
            'images.*' => ['url', 'max:2048'],
        ]);
        if (isset($attributes['old_price']) && (float) $attributes['old_price'] <= (float) $attributes['price']) {
            return response()->json(['message' => 'The previous price must be greater than the current price.'], 422);
        }

        $categoryIsActive = Category::query()
            ->whereKey($attributes['category_id'])
            ->where('is_active', true)
            ->exists();
        if (! $categoryIsActive) {
            return response()->json(['message' => 'The selected category is unavailable.'], 422);
        }

        $product = Product::create($attributes + [
            'seller_id' => $request->user()->id,
            'slug' => Str::slug($attributes['name']).'-'.Str::lower(Str::random(6)),
            'currency' => $attributes['currency'] ?? 'ETB',
            'images' => $attributes['images'] ?? [],
            'is_active' => true,
        ]);

        return new ProductResource($product->load(['category:id,name,slug', 'seller:id,name']));
    }

    public function update(Request $request, Product $product): ProductResource|JsonResponse
    {
        if ($request->user()->role !== 'seller' || $product->seller_id !== $request->user()->id) {
            return response()->json(['message' => 'Product not found.'], 404);
        }

        $attributes = $request->validate([
            'category_id' => ['sometimes', 'required', 'integer', 'exists:categories,id'],
            'name' => ['sometimes', 'required', 'string', 'max:180'],
            'description' => ['sometimes', 'required', 'string', 'max:10000'],
            'price' => ['sometimes', 'required', 'numeric', 'gt:0', 'max:9999999999.99'],
            'old_price' => ['nullable', 'numeric', 'min:0.01', 'max:9999999999.99'],
            'type' => ['sometimes', 'required', Rule::in(['physical', 'digital'])],
            'stock' => ['sometimes', 'required', 'integer', 'min:0', 'max:1000000'],
            'images' => ['sometimes', 'nullable', 'array', 'max:5'],
            'images.*' => ['url', 'max:2048'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $newPrice = (float) ($attributes['price'] ?? $product->price);
        $oldPrice = array_key_exists('old_price', $attributes)
            ? $attributes['old_price']
            : $product->old_price;
        if ($oldPrice !== null && (float) $oldPrice <= $newPrice) {
            return response()->json(['message' => 'The previous price must be greater than the current price.'], 422);
        }

        if (isset($attributes['category_id']) && ! Category::query()
            ->whereKey($attributes['category_id'])
            ->where('is_active', true)
            ->exists()) {
            return response()->json(['message' => 'The selected category is unavailable.'], 422);
        }

        if (isset($attributes['name'])) {
            $attributes['slug'] = Str::slug($attributes['name']).'-'.Str::lower(Str::random(6));
        }
        $product->update($attributes);

        return new ProductResource($product->fresh()->load(['category:id,name,slug', 'seller:id,name']));
    }

    public function destroy(Request $request, Product $product): JsonResponse
    {
        if ($request->user()->role !== 'seller' || $product->seller_id !== $request->user()->id) {
            return response()->json(['message' => 'Product not found.'], 404);
        }

        $product->update(['is_active' => false]);

        return response()->json(['message' => 'Product removed from the marketplace.']);
    }
}
