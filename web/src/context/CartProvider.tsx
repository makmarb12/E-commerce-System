import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import type { Product } from "../types/product";
import { CartContext, type CartContextValue, type CartLine } from "./CartState";

const STORAGE_KEY = "shoplink_cart";

function readCart(): CartLine[] {
    try {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (!stored) return [];

        const value: unknown = JSON.parse(stored);
        if (!Array.isArray(value)) return [];

        return value.filter(
            (line): line is CartLine =>
                typeof line === "object" &&
                line !== null &&
                Number.isInteger(line.productId) &&
                Number.isInteger(line.quantity) &&
                line.quantity > 0 &&
                typeof line.product === "object" &&
                line.product !== null &&
                line.product.id === line.productId &&
                typeof line.product.price === "number"
        );
    } catch (error) {
        console.error("Could not read the saved ShopLink cart.", error);
        return [];
    }
}

export function CartProvider({ children }: { children: ReactNode }) {
    const [lines, setLines] = useState<CartLine[]>(readCart);

    useEffect(() => {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
        } catch (error) {
            console.error("Could not save the ShopLink cart.", error);
        }
    }, [lines]);

    const value = useMemo<CartContextValue>(() => ({
        lines,
        itemCount: lines.reduce((total, line) => total + line.quantity, 0),
        subtotal: lines.reduce((total, line) => total + line.product.price * line.quantity, 0),
        subtotals: lines.reduce<Record<string, number>>((totals, line) => ({
            ...totals,
            [line.product.currency]: (totals[line.product.currency] ?? 0) + line.product.price * line.quantity,
        }), {}),
        addItem: (product: Product) => {
            if (product.stock < 1 || lines.some((line) => line.product.currency !== product.currency)) return false;
            const existing = lines.find((line) => line.productId === product.id);
            setLines(existing
                ? lines.map((line) => line.productId === product.id
                    ? { ...line, product, quantity: Math.min(line.quantity + 1, product.stock) }
                    : line)
                : [...lines, { productId: product.id, quantity: 1, product }]);
            return true;
        },
        setQuantity: (productId, quantity) => setLines((current) => current.flatMap((line) => {
            if (line.productId !== productId) return [line];
            if (quantity <= 0 || line.product.stock < 1) return [];
            return [{ ...line, quantity: Math.min(quantity, line.product.stock) }];
        })),
        removeItem: (productId) => setLines((current) =>
            current.filter((line) => line.productId !== productId)
        ),
        clearCart: () => setLines([]),
    }), [lines]);

    return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

