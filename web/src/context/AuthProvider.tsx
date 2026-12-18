import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import axios from "axios";
import apiClient from "../types/api/client";
import { AuthContext, type ShopLinkUser } from "./AuthState";

const TOKEN_KEY = "shoplink_access_token";

export function AuthProvider({ children }: { children: ReactNode }) {
    const [user, setUser] = useState<ShopLinkUser | null>(null);
    const [loading, setLoading] = useState(() => Boolean(localStorage.getItem(TOKEN_KEY)));

    useEffect(() => {
        const handleInvalidSession = () => {
            setUser(null);
            setLoading(false);
        };
        window.addEventListener("shoplink:auth-invalid", handleInvalidSession);
        if (!localStorage.getItem(TOKEN_KEY)) {
            return () => window.removeEventListener("shoplink:auth-invalid", handleInvalidSession);
        }
        let active = true;

        apiClient.get<{ data: ShopLinkUser }>("/auth/me")
            .then((response) => {
                if (active) setUser(response.data.data);
            })
            .catch((error: unknown) => {
                console.error("Could not restore the ShopLink session.", error);
                if (axios.isAxiosError(error) && error.response?.status === 401) {
                    localStorage.removeItem(TOKEN_KEY);
                }
                if (active) setUser(null);
            })
            .finally(() => {
                if (active) setLoading(false);
            });

        return () => {
            active = false;
            window.removeEventListener("shoplink:auth-invalid", handleInvalidSession);
        };
    }, []);

    const value = useMemo(() => ({ user, loading, setUser }), [user, loading]);

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
