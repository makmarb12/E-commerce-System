
export const APP_CONFIG = {
    name: "ShopLink",
    description: "Your Marketplace, Your World.",
    version: "1.0.0",
    defaultCurrency: "ETB",
    defaultLanguage: "en",
} as const;

export const USER_ROLES = {
    CUSTOMER: "customer",
    SELLER: "seller",
    ADMIN: "admin",
} as const;

export const ORDER_STATUS = {
    PENDING: "pending",
    CONFIRMED: "confirmed",
    PROCESSING: "processing",
    SHIPPED: "shipped",
    DELIVERED: "delivered",
    CANCELLED: "cancelled",
    REFUNDED: "refunded",
} as const;

export const API_CONFIG = {
    timeout: 15000,
    baseURL:
        import.meta.env.VITE_API_BASE_URL ||
        "http://localhost:8000/api",
} as const;
