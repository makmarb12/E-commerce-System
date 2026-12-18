<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ProductResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'slug' => $this->slug,
            'description' => $this->description,
            'categoryId' => $this->category_id,
            'category' => $this->whenLoaded('category', fn () => [
                'id' => $this->category->id,
                'name' => $this->category->name,
                'slug' => $this->category->slug,
            ]),
            'sellerId' => $this->seller_id,
            'sellerName' => $this->seller?->name,
            'price' => (float) $this->price,
            'oldPrice' => $this->old_price === null ? null : (float) $this->old_price,
            'currency' => $this->currency,
            'type' => $this->type,
            'rating' => (float) $this->rating,
            'reviewsCount' => $this->reviews_count,
            'stock' => $this->stock,
            'images' => collect($this->images ?? [])->values()->map(
                fn (string $url, int $index) => [
                    'id' => $index + 1,
                    'url' => $url,
                    'alt' => $this->name,
                ]
            ),
            'isFeatured' => $this->is_featured,
            'isActive' => $this->is_active,
            'createdAt' => $this->created_at?->toISOString(),
        ];
    }
}
