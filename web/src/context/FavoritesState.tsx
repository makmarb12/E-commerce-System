import { createContext } from "react";
import type { Product } from "../types/product";

export interface FavoritesContextValue {
    products: Product[];
    error: string;
    clearError: () => void;
    toggleFavorite: (product: Product) => Promise<void>;
    isFavorite: (productId: number) => boolean;
}

export const FavoritesContext = createContext<FavoritesContextValue | null>(null);
