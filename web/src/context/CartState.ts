import { createContext } from "react";
import type { Product } from "../types/product";

export interface CartLine {
    productId: number;
    quantity: number;
    product: Product;
}

export interface CartContextValue {
    lines: CartLine[];
    itemCount: number;
    subtotal: number;
    subtotals: Record<string, number>;
    addItem: (product: Product) => boolean;
    setQuantity: (productId: number, quantity: number) => void;
    removeItem: (productId: number) => void;
    clearCart: () => void;
}

export const CartContext = createContext<CartContextValue | null>(null);
