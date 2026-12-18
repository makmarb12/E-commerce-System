import type { Product } from "./product";

export interface SellerOrder {
    id: number;
    orderNumber: string;
    status: string;
    createdAt: string;
    total: number;
    currency?: string;
    customerName?: string;
    customerPhone?: string;
    shippingDetails?: {
        phone?: string;
        street?: string;
        city?: string;
        region?: string;
        country?: string;
        postal_code?: string | null;
        additional_details?: string | null;
        delivery_instructions?: string | null;
    } | null;
    items: { id?: number; name: string; quantity: number; unitPrice?: number; lineTotal?: number; fulfillmentStatus?: string }[];
}

export interface SellerDashboardData {
    stats: {
        totalProducts: number;
        totalOrders: number;
        totalRevenue: number;
        revenueByCurrency?: { currency: string; revenue: number }[];
        totalSales: number;
    };
    salesOverview: {
        month: string;
        orders: number;
        revenue: number;
        revenueByCurrency?: Record<string, number>;
        sales: number;
    }[];
    recentOrders: SellerOrder[];
    latestProducts: Product[];
    topProducts: {
        product: Product;
        unitsSold: number;
        revenue: number;
    }[];
}

export interface SellerDashboardResponse {
    data: SellerDashboardData;
}
