
export type ProductType = "physical" | "digital";

export interface ProductImage {
    id: number;
    url: string;
    alt: string;
}

export interface Product {
    id: number;
    name: string;
    slug: string;
    description: string;
    categoryId: number;
    sellerId: number | null;
    category?: {
        id: number;
        name: string;
        slug: string;
    };
    sellerName?: string | null;
    price: number;
    oldPrice?: number;
    currency: string;
    type: ProductType;
    rating: number;
    reviewsCount: number;
    stock: number;
    images: ProductImage[];
    isFeatured: boolean;
    isActive: boolean;
    createdAt: string;
}

export interface ProductCategory {
    id: number;
    name: string;
    slug: string;
    image?: string;
}

export interface ProductFilters {
    search?: string;
    category?: string;
    minPrice?: number;
    maxPrice?: number;
    sortBy?: "featured" | "newest" | "price_low" | "price_high" | "rating" | "popular";
    page?: number;
    limit?: number;
}

export interface PaginatedResponse<T> {
    data: T[];
    currentPage: number;
    lastPage: number;
    total: number;
}
