import { useCallback, useEffect, useState } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { ArrowRight, Save, ShieldCheck } from "lucide-react";
import axios from "axios";
import type { FormEvent } from "react";
import { useAuth } from "../context/useAuth";
import apiClient from "../types/api/client";
import { formatCurrency } from "../utils/formatCurrency";

type OrderStatus = "pending" | "awaiting_payment" | "paid" | "processing" | "shipped" | "delivered" | "cancelled" | "refunded";
type PaymentStatus = "pending" | "paid" | "failed" | "cancelled" | "refunded";

interface AdminOrder {
    id: number;
    order_number: string;
    customer_name: string;
    email: string | null;
    phone: string;
    status: OrderStatus;
    payment_status: PaymentStatus;
    payment_method: string;
    currency: string;
    total: string;
    created_at: string;
    items: { id: number; product_name: string; quantity: number; unit_price: string; line_total: string; fulfillment_status: string }[];
    payments: { provider: string; transaction_reference: string; status: string }[];
}

interface AdminOrdersResponse {
    data: AdminOrder[];
    current_page: number;
    last_page: number;
    total: number;
}

interface Settings {
    shipping_fees: {
        ETB: { domestic: number | string; international: number | string };
        USD: { domestic: number | string; international: number | string };
    };
    estimated_delivery: string | null;
    commission_percent: number | string;
}

interface CommissionReport {
    totals: { currency: string; status: string; gross: string; commission: string; seller: string }[];
    transactions: { data: { id: number; seller_id: number | null; gross_amount: string; commission_amount: string; seller_amount: string; currency: string; status: string; seller: { name: string; store_name: string | null } | null }[] };
}

interface ApiError {
    message?: string;
    errors?: Record<string, string[]>;
}

const ORDER_STATUSES: OrderStatus[] = ["pending", "awaiting_payment", "paid", "processing", "shipped", "delivered", "cancelled", "refunded"];
const PAYMENT_STATUSES: PaymentStatus[] = ["pending", "paid", "failed", "cancelled", "refunded"];

function fetchAdminData(page: number) {
    return Promise.all([
        apiClient.get<AdminOrdersResponse>("/admin/orders", { params: { page } }),
        apiClient.get<{ data: Settings }>("/admin/settings/checkout"),
        apiClient.get<{ data: CommissionReport }>("/admin/reports/commissions"),
    ]);
}

function errorText(error: unknown): string {
    if (axios.isAxiosError<ApiError>(error)) {
        return Object.values(error.response?.data.errors ?? {})[0]?.[0]
            ?? error.response?.data.message
            ?? "The request couldn't be completed.";
    }

    return "The request couldn't be completed.";
}

export default function AdminDashboardPage() {
    const { user, loading } = useAuth();
    const location = useLocation();
    const [orders, setOrders] = useState<AdminOrder[]>([]);
    const [settings, setSettings] = useState<Settings | null>(null);
    const [commissions, setCommissions] = useState<CommissionReport["totals"]>([]);
    const [ordersPage, setOrdersPage] = useState(1);
    const [ordersLastPage, setOrdersLastPage] = useState(1);
    const [ordersTotal, setOrdersTotal] = useState(0);
    const [loadingData, setLoadingData] = useState(true);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const [savingOrderId, setSavingOrderId] = useState<number | null>(null);
    const [savingSettings, setSavingSettings] = useState(false);

    const applyData = useCallback(([
        ordersResponse,
        settingsResponse,
        commissionsResponse,
    ]: Awaited<ReturnType<typeof fetchAdminData>>) => {
        setOrders(ordersResponse.data.data);
        setOrdersPage(ordersResponse.data.current_page);
        setOrdersLastPage(ordersResponse.data.last_page);
        setOrdersTotal(ordersResponse.data.total);
        setSettings(settingsResponse.data.data);
        setCommissions(commissionsResponse.data.data.totals);
    }, []);

    const loadData = useCallback(async () => {
        setLoadingData(true);
        try {
            applyData(await fetchAdminData(ordersPage));
            setError("");
        } catch (requestError: unknown) {
            console.error("Could not load ShopLink admin order tools.", requestError);
            setError(errorText(requestError));
        } finally {
            setLoadingData(false);
        }
    }, [applyData, ordersPage]);

    useEffect(() => {
        if (user?.role !== "admin") return;
        let active = true;
        fetchAdminData(ordersPage)
            .then((response) => { if (active) applyData(response); })
            .catch((requestError: unknown) => {
                console.error("Could not load ShopLink admin order tools.", requestError);
                if (active) setError(errorText(requestError));
            })
            .finally(() => { if (active) setLoadingData(false); });
        return () => { active = false; };
    }, [applyData, ordersPage, user]);

    if (loading) return <main className="page-shell py-24 text-center text-slate-500">Checking administrator access…</main>;
    if (!user) return <Navigate to={`/login?redirect=${encodeURIComponent(`${location.pathname}${location.search}`)}`} replace />;
    if (user.role !== "admin") return <Navigate to={user.role === "seller" ? "/seller/dashboard" : "/account"} replace />;

    const updateOrder = async (order: AdminOrder) => {
        if (
            (order.status === "cancelled" || order.status === "refunded" || order.payment_status === "refunded")
            && !window.confirm(`Confirm this cancellation or refund for order ${order.order_number}?`)
        ) return;
        setSavingOrderId(order.id);
        setError("");
        setMessage("");
        try {
            await apiClient.put(`/admin/orders/${order.id}`, {
                status: order.status,
                payment_status: order.payment_status,
                note: "Updated from the ShopLink admin dashboard.",
            });
            setMessage(`Order ${order.order_number} updated.`);
            await loadData();
        } catch (requestError: unknown) {
            console.error("Could not update ShopLink order.", requestError);
            setError(errorText(requestError));
        } finally {
            setSavingOrderId(null);
        }
    };

    const saveSettings = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!settings) return;
        setSavingSettings(true);
        setError("");
        setMessage("");
        try {
            const response = await apiClient.put<{ data: Settings }>("/admin/settings/checkout", settings);
            setSettings(response.data.data);
            setMessage("Checkout and commission settings saved.");
        } catch (requestError: unknown) {
            console.error("Could not save ShopLink checkout settings.", requestError);
            setError(errorText(requestError));
        } finally {
            setSavingSettings(false);
        }
    };

    const setSetting = (path: "ETB.domestic" | "ETB.international" | "USD.domestic" | "USD.international", value: string) => {
        if (!settings) return;
        const [currency, zone] = path.split(".") as ["ETB" | "USD", "domestic" | "international"];
        setSettings({
            ...settings,
            shipping_fees: {
                ...settings.shipping_fees,
                [currency]: { ...settings.shipping_fees[currency], [zone]: value },
            },
        });
    };

    return (
        <main className="page-shell py-9 sm:py-12">
            <section className="rounded-3xl bg-[#162b61] p-6 text-white sm:p-9">
                <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-xs font-bold text-blue-100"><ShieldCheck size={15} /> Administrator access</span>
                <h1 className="mt-4 font-[Manrope] text-3xl font-extrabold tracking-tight sm:text-4xl">Marketplace operations</h1>
                <p className="mt-2 text-sm leading-6 text-blue-100/80">Manage order status, payment confirmation, shipping fees, and commission reporting.</p>
            </section>

            {error && <p role="alert" className="mt-5 rounded-xl bg-rose-50 p-4 text-sm text-rose-800">{error} <button type="button" onClick={() => void loadData()} className="ml-1 font-bold underline">Retry</button></p>}
            {message && <p role="status" className="mt-5 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800">{message}</p>}
            {loadingData ? <p className="py-16 text-center text-sm text-slate-500">Loading marketplace operations…</p> : <>
                <section className="mt-6 grid gap-5 xl:grid-cols-[minmax(0,1.3fr)_minmax(320px,.7fr)]">
                    <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
                        <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="eyebrow">Order management</p><h2 className="mt-1 text-xl font-extrabold">Platform orders</h2></div><span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-800">{ordersTotal} total</span></div>
                        {orders.length ? <div className="mt-5 space-y-3">{orders.map((order) => <article key={order.id} className="rounded-xl border border-slate-200 p-4">
                            <div className="flex flex-wrap justify-between gap-2"><div><strong className="text-sm">{order.order_number}</strong><p className="mt-1 text-xs text-slate-500">{order.customer_name} · {order.phone} · {new Date(order.created_at).toLocaleDateString()}</p></div><strong className="text-sm">{formatCurrency(Number(order.total), order.currency)}</strong></div>
                            <p className="mt-2 text-xs text-slate-500">{order.items.map((item) => `${item.product_name} × ${item.quantity}`).join(" · ")}</p>
                            <p className="mt-2 text-[11px] text-slate-500">Payment ref: {order.payments[0]?.transaction_reference ?? "—"} · {order.payment_method}</p>
                            <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
                                <label className="text-[11px] font-semibold text-slate-600">Order status<select value={order.status} onChange={(event) => setOrders((current) => current.map((item) => item.id === order.id ? { ...item, status: event.target.value as OrderStatus } : item))} className="field-control mt-1 py-2 text-xs">{ORDER_STATUSES.map((status) => <option key={status} value={status}>{status.replaceAll("_", " ")}</option>)}</select></label>
                                <label className="text-[11px] font-semibold text-slate-600">Payment status<select value={order.payment_status} onChange={(event) => setOrders((current) => current.map((item) => item.id === order.id ? { ...item, payment_status: event.target.value as PaymentStatus } : item))} className="field-control mt-1 py-2 text-xs">{PAYMENT_STATUSES.map((status) => <option key={status} value={status}>{status}</option>)}</select></label>
                                <button type="button" disabled={savingOrderId === order.id} onClick={() => void updateOrder(order)} className="mt-4 inline-flex items-center justify-center gap-1 rounded-lg bg-blue-700 px-3 py-2 text-xs font-bold text-white hover:bg-blue-800 disabled:opacity-50"><Save size={13} /> Save</button>
                            </div>
                        </article>)}</div> : <p className="mt-6 rounded-xl bg-slate-50 p-6 text-center text-sm text-slate-500">No orders have been placed yet.</p>}
                        {ordersLastPage > 1 && <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4"><button type="button" disabled={ordersPage <= 1} onClick={() => { setLoadingData(true); setOrdersPage((current) => current - 1); }} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold disabled:opacity-40">Previous</button><span className="text-xs text-slate-500">Page {ordersPage} of {ordersLastPage}</span><button type="button" disabled={ordersPage >= ordersLastPage} onClick={() => { setLoadingData(true); setOrdersPage((current) => current + 1); }} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold disabled:opacity-40">Next</button></div>}
                    </div>

                    <div className="space-y-5">
                        {settings && <form onSubmit={saveSettings} className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
                            <p className="eyebrow">Backend configuration</p><h2 className="mt-1 text-xl font-extrabold">Shipping & commission</h2>
                            <div className="mt-4 grid grid-cols-2 gap-3">{(["ETB.domestic", "ETB.international", "USD.domestic", "USD.international"] as const).map((path) => {
                                const [currency, zone] = path.split(".") as ["ETB" | "USD", "domestic" | "international"];
                                return <label key={path} className="text-xs font-semibold text-slate-600">{currency} · {zone}<input required type="number" min="0" step="0.01" value={settings.shipping_fees[currency][zone]} onChange={(event) => setSetting(path, event.target.value)} className="field-control mt-1 font-normal" /></label>;
                            })}</div>
                            <label className="mt-3 block text-xs font-semibold text-slate-600">Estimated delivery wording<input value={settings.estimated_delivery ?? ""} onChange={(event) => setSettings({ ...settings, estimated_delivery: event.target.value || null })} maxLength={120} className="field-control mt-1 font-normal" placeholder="Leave blank to confirm with seller" /></label>
                            <label className="mt-3 block text-xs font-semibold text-slate-600">Marketplace commission (%)<input required type="number" min="0" max="100" step="0.01" value={settings.commission_percent} onChange={(event) => setSettings({ ...settings, commission_percent: event.target.value })} className="field-control mt-1 font-normal" /></label>
                            <button disabled={savingSettings} className="mt-4 inline-flex items-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-blue-800 disabled:opacity-50"><Save size={15} />{savingSettings ? "Saving…" : "Save settings"}</button>
                        </form>}

                        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
                            <p className="eyebrow">Completed transactions</p><h2 className="mt-1 text-xl font-extrabold">Commission report</h2>
                            {commissions.length ? <div className="mt-4 space-y-3">{commissions.map((entry) => <article key={`${entry.currency}-${entry.status}`} className="rounded-xl bg-slate-50 p-4">
                                <div className="flex justify-between"><strong className="text-sm">{entry.currency}</strong><span className="text-xs capitalize text-slate-500">{entry.status}</span></div>
                                <div className="mt-2 grid grid-cols-3 gap-2 text-xs"><span>Gross<strong className="mt-1 block">{formatCurrency(Number(entry.gross), entry.currency)}</strong></span><span>Commission<strong className="mt-1 block">{formatCurrency(Number(entry.commission), entry.currency)}</strong></span><span>Seller<strong className="mt-1 block">{formatCurrency(Number(entry.seller), entry.currency)}</strong></span></div>
                            </article>)}</div> : <p className="mt-4 text-sm text-slate-500">No completed sales have commission records yet.</p>}
                        </section>
                    </div>
                </section>
            </>}
            <Link to="/products" className="mt-6 inline-flex items-center gap-2 text-sm font-bold text-blue-700">Browse products <ArrowRight size={16} /></Link>
        </main>
    );
}
