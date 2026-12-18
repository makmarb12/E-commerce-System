import apiClient from "../types/api/client";
import type { Product, ProductCategory } from "../types/product";

interface ProductCollectionResponse {
    data: Product[];
    meta?: {
        current_page: number;
        last_page: number;
        per_page: number;
        total: number;
    };
}

interface ProductResponse {
    data: Product;
}

interface CategoryResponse {
    data: ProductCategory[];
}

export interface ProductPage {
    products: Product[];
    currentPage: number;
    lastPage: number;
    perPage: number;
    total: number;
}

export async function fetchCategories(): Promise<ProductCategory[]> {
    const response = await apiClient.get<CategoryResponse>("/categories");
    return response.data.data;
}

export async function fetchProducts(filters: {
    search?: string;
    category?: string;
    sortBy?: string;
    perPage?: number;
} = {}): Promise<Product[]> {
    const response = await apiClient.get<ProductCollectionResponse>("/products", {
        params: {
            search: filters.search || undefined,
            category: filters.category || undefined,
            sort_by: filters.sortBy || undefined,
            per_page: filters.perPage || undefined,
        },
    });

    return response.data.data;
}

export async function fetchProductPage(filters: {
    search?: string;
    category?: string;
    sortBy?: string;
    minPrice?: number;
    maxPrice?: number;
    page?: number;
} = {}): Promise<ProductPage> {
    const response = await apiClient.get<ProductCollectionResponse>("/products", {
        params: {
            search: filters.search || undefined,
            category: filters.category || undefined,
            sort_by: filters.sortBy || undefined,
            min_price: filters.minPrice,
            max_price: filters.maxPrice,
            page: filters.page || undefined,
        },
    });

    const meta = response.data.meta;
    return {
        products: response.data.data,
        currentPage: meta?.current_page ?? 1,
        lastPage: meta?.last_page ?? 1,
        perPage: meta?.per_page ?? response.data.data.length,
        total: meta?.total ?? response.data.data.length,
    };
}

export async function fetchProduct(slug: string): Promise<Product> {
    const response = await apiClient.get<ProductResponse>(`/products/${encodeURIComponent(slug)}`);
    return response.data.data;
}
