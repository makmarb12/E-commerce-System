import { createContext } from "react";

export interface ShopLinkUser {
    id: number;
    name: string;
    email: string;
    role: "customer" | "seller" | "admin";
    storeName: string | null;
    phone?: string | null;
    profileImageUrl?: string | null;
    storeDescription?: string | null;
    storeLogoUrl?: string | null;
    storeLocation?: string | null;
    emailVerified?: boolean;
}

export interface AuthContextValue {
    user: ShopLinkUser | null;
    loading: boolean;
    setUser: (user: ShopLinkUser | null) => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);
