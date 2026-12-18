import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import type { Product } from "../types/product";
import { useAuth } from "./useAuth";
import apiClient from "../types/api/client";
import { FavoritesContext } from "./FavoritesState";

const STORAGE_KEY = "shoplink_saved_products";

function isProduct(value: unknown): value is Product {
    if (typeof value !== "object" || value === null) return false;
    const product = value as Partial<Product>;
    return Number.isInteger(product.id)
        && typeof product.name === "string"
        && typeof product.slug === "string"
        && typeof product.price === "number"
        && Array.isArray(product.images);
}

function readFavorites(): Product[] {
    try {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (!stored) return [];
        const value: unknown = JSON.parse(stored);
        return Array.isArray(value) ? value.filter(isProduct) : [];
    } catch (error) {
        console.error("Could not read saved ShopLink products.", error);
        return [];
    }
}

export function FavoritesProvider({ children }: { children: ReactNode }) {
    const { user, loading: authLoading } = useAuth();
    const [guestProducts, setGuestProducts] = useState<Product[]>(readFavorites);
    const [accountFavorites, setAccountFavorites] = useState<{ userId: number | null; products: Product[] }>({ userId: null, products: [] });
    const [error, setError] = useState("");

    useEffect(() => {
        if (authLoading || !user) return;

        let active = true;
        apiClient.get<{ data: Product[] }>("/saved-products")
            .then((response) => { if (active) setAccountFavorites({ userId: user.id, products: response.data.data }); })
            .catch((requestError: unknown) => {
                console.error("Could not load saved ShopLink products.", requestError);
                if (active) setError("Saved products couldn't be loaded.");
            });
        return () => { active = false; };
    }, [authLoading, user]);

    useEffect(() => {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(guestProducts));
        } catch (error) {
            console.error("Could not save ShopLink favorites.", error);
        }
    }, [guestProducts]);

    const products = useMemo(() => user
        ? accountFavorites.userId === user.id ? accountFavorites.products : []
        : guestProducts, [accountFavorites, guestProducts, user]);
    const value = useMemo(() => ({
        products,
        error,
        clearError: () => setError(""),
        toggleFavorite: async (product: Product) => {
            const wasSaved = products.some((saved) => saved.id === product.id);
            setError("");
            try {
                if (user) {
                    if (wasSaved) await apiClient.delete(`/saved-products/${product.id}`);
                    else await apiClient.post(`/saved-products/${product.id}`);
                    setAccountFavorites((current) => ({
                        userId: user.id,
                        products: current.userId === user.id
                            ? current.products.some((saved) => saved.id === product.id)
                                ? current.products.filter((saved) => saved.id !== product.id)
                                : [...current.products, product]
                            : wasSaved ? [] : [product],
                    }));
                } else {
                    setGuestProducts((current) => current.some((saved) => saved.id === product.id)
                        ? current.filter((saved) => saved.id !== product.id)
                        : [...current, product]);
                }
            } catch (requestError: unknown) {
                console.error("Could not update saved ShopLink products.", requestError);
                setError("This product couldn't be saved right now. Please try again.");
            }
        },
        isFavorite: (productId: number) => products.some((product) => product.id === productId),
    }), [error, products, user]);

    return <FavoritesContext.Provider value={value}>{children}</FavoritesContext.Provider>;
}
