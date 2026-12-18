<?php

namespace Database\Seeders;

use App\Models\Category;
use App\Models\Product;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $categoryIds = [];
        foreach ([
            ['name' => 'Electronics', 'slug' => 'electronics'],
            ['name' => 'Fashion', 'slug' => 'fashion'],
            ['name' => 'Accessories', 'slug' => 'accessories'],
            ['name' => 'Digital learning', 'slug' => 'digital-learning'],
        ] as $category) {
            $categoryIds[$category['slug']] = Category::updateOrCreate(
                ['slug' => $category['slug']],
                $category + ['is_active' => true],
            )->id;
        }

        $products = [
            [
                'name' => 'Studio Wireless Headphones',
                'slug' => 'studio-wireless-headphones',
                'category_id' => $categoryIds['electronics'],
                'description' => 'Comfortable over-ear headphones with rich sound, clear calls, and all-day battery life.',
                'price' => 7490,
                'old_price' => 8990,
                'type' => 'physical',
                'stock' => 18,
                'rating' => 4.8,
                'reviews_count' => 124,
                'is_featured' => true,
                'images' => ['https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=900'],
            ],
            [
                'name' => 'Everyday Running Shoes',
                'slug' => 'everyday-running-shoes',
                'category_id' => $categoryIds['fashion'],
                'description' => 'Lightweight, supportive shoes made for daily walks, training, and everything in between.',
                'price' => 6290,
                'old_price' => 7490,
                'type' => 'physical',
                'stock' => 24,
                'rating' => 4.7,
                'reviews_count' => 86,
                'is_featured' => true,
                'images' => ['https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=900'],
            ],
            [
                'name' => 'Minimalist Everyday Watch',
                'slug' => 'minimalist-everyday-watch',
                'category_id' => $categoryIds['accessories'],
                'description' => 'A timeless everyday watch with a clean dial and a comfortable adjustable strap.',
                'price' => 8990,
                'type' => 'physical',
                'stock' => 11,
                'rating' => 4.6,
                'reviews_count' => 52,
                'is_featured' => true,
                'images' => ['https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=900'],
            ],
            [
                'name' => 'Canvas City Backpack',
                'slug' => 'canvas-city-backpack',
                'category_id' => $categoryIds['accessories'],
                'description' => 'A durable, roomy backpack with organized storage for work, school, or a weekend away.',
                'price' => 3890,
                'type' => 'physical',
                'stock' => 31,
                'rating' => 4.8,
                'reviews_count' => 73,
                'is_featured' => true,
                'images' => ['https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=900'],
            ],
            [
                'name' => 'Modern Product Design Course',
                'slug' => 'modern-product-design-course',
                'category_id' => $categoryIds['digital-learning'],
                'description' => 'A practical, self-paced course covering research, prototyping, and modern product design.',
                'price' => 1990,
                'type' => 'digital',
                'stock' => 999,
                'rating' => 4.9,
                'reviews_count' => 210,
                'is_featured' => true,
                'images' => ['https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=900'],
            ],
        ];

        foreach ($products as $product) {
            Product::updateOrCreate(
                ['slug' => $product['slug']],
                $product + [
                    'currency' => 'ETB',
                    'is_active' => true,
                    'seller_id' => null,
                ],
            );
        }
    }
}
