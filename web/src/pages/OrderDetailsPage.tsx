import { useCallback, useEffect, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { ArrowLeft, PackageCheck, Truck } from "lucide-react";
import axios from "axios";
import { useAuth } from "../context/useAuth";
import apiClient from "../types/api/client";
import { formatCurrency } from "../utils/formatCurrency";

interface OrderDetails {
    id: number;
    order_number: string;
    customer_name: string;
    email: string | null;
    phone: string;
    shipping_address: string;
    shipping_details: {
        recipient_name: string;
        phone: string;
        country: string;
        region: string;
        city: string;
        street: string;
        postal_code?: string | null;
        additional_details?: string | null;
        delivery_instructions?: string | null;
    } | null;
    currency: string;
    subtotal: string;
    delivery_fee: string;
    discount: string;
    total: string;
    status: string;
    payment_method: string;
    payment_status: string;
    estimated_delivery: string | null;
    created_at: string;
    items: { id: number; product_name: string; quantity: number; unit_price: string; line_total: string; fulfillment_status: string }[];
    status_histories: { id: number; from_status: string | null; to_status: string; note: string | null; created_at: string }[];
}

function messageFrom(error: unknown): string {
    if (axios.isAxiosError<{ message?: string }>(error)) {
        return error.response?.data.message ?? "Order information couldn't be loaded.";
    }

    return "Order information couldn't be loaded.";
}

async function fetchOrderDetails(id: string): Promise<OrderDetails> {
    const response = await apiClient.get<{ data: OrderDetails }>(`/orders/${id}`);
    return response.data.data;
}

export default function OrderDetailsPage() {
    const { id } = useParams();
    const { user, loading } = useAuth();
    const [order, setOrder] = useState<OrderDetails | null>(null);
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const validOrderId = Boolean(id && /^\d+$/.test(id));

    const loadOrder = useCallback(async () => {
        if (!id || !validOrderId) return;
        try {
            setOrder(await fetchOrderDetails(id));
            setError("");
        } catch (requestError: unknown) {
            console.error("Could not load ShopLink order details.", requestError);
            setError(messageFrom(requestError));
        }
    }, [id, validOrderId]);

    useEffect(() => {
        if (!user || !id || !validOrderId) return;
        let active = true;
        fetchOrderDetails(id)
            .then((data) => { if (active) { setOrder(data); setError(""); } })
            .catch((requestError: unknown) => {
                console.error("Could not load ShopLink order details.", requestError);
                if (active) setError(messageFrom(requestError));
            });
        return () => { active = false; };
    }, [id, user, validOrderId]);

    if (loading) return <main className="page-shell py-24 text-center text-slate-500">Checking your account…</main>;
    if (!user) return <Navigate to={`/login?redirect=${encodeURIComponent(`/orders/${id ?? ""}`)}`} replace />;

    const cancelOrder = async () => {
        if (!order || !window.confirm(`Cancel order ${order.order_number}?`)) return;
        setBusy(true);
        setError("");
        try {
            await apiClient.post(`/orders/${order.id}/cancel`);
            await loadOrder();
        } catch (requestError: unknown) {
            console.error("Could not cancel ShopLink order.", requestError);
            setError(messageFrom(requestError));
        } finally {
            setBusy(false);
        }
    };

    return (
        <main className="page-shell min-h-[65vh] py-9 sm:py-12">
            <Link to="/account#orders" className="inline-flex items-center gap-2 text-sm font-bold text-blue-700 hover:text-blue-900"><ArrowLeft size={16} /> Back to my orders</Link>
            {!validOrderId ? <div role="alert" className="mt-6 rounded-xl bg-rose-50 p-4 text-sm text-rose-800">That order could not be found.</div>
                : error && !order ? <div role="alert" className="mt-6 rounded-xl bg-rose-50 p-4 text-sm text-rose-800">{error} <button type="button" onClick={() => void loadOrder()} className="ml-1 font-bold underline">Try again</button></div>
                : !order ? <p className="py-16 text-center text-slate-500">Loading order details…</p>
                    : <div className="mt-5 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
                        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7">
                            <div className="flex flex-wrap items-start justify-between gap-4">
                                <div><p className="eyebrow">Order details</p><h1 className="mt-1 text-2xl font-extrabold">{order.order_number}</h1><p className="mt-1 text-sm text-slate-500">Placed {new Date(order.created_at).toLocaleString()}</p></div>
                                <span className="rounded-full bg-blue-50 px-3 py-1.5 text-xs font-bold capitalize text-blue-800">{order.status.replaceAll("_", " ")}</span>
                            </div>
                            <div className="mt-6 space-y-3">
                                {order.items.map((item) => <article key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 p-4">
                                    <div><h2 className="font-bold text-slate-900">{item.product_name}</h2><p className="mt-1 text-xs text-slate-500">{formatCurrency(Number(item.unit_price), order.currency)} each · Quantity {item.quantity}</p><p className="mt-1 text-xs capitalize text-slate-500">Fulfillment: {item.fulfillment_status.replaceAll("_", " ")}</p></div>
                                    {order.status_histories.length > 0 && <div className="mt-6 border-t border-slate-100 pt-5"><h2 className="font-extrabold">Order updates</h2><ol className="mt-3 space-y-3">{order.status_histories.map((history) => <li key={history.id} className="flex gap-3 text-sm"><span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-blue-600" /><span><strong className="capitalize text-slate-800">{history.to_status.replaceAll("_", " ")}</strong>{history.note && <span className="ml-2 text-slate-500">{history.note}</span>}<time className="mt-1 block text-xs text-slate-400">{new Date(history.created_at).toLocaleString()}</time></span></li>)}</ol></div>}
                                    <strong>{formatCurrency(Number(item.line_total), order.currency)}</strong>
                                </article>)}
                            </div>
                            {error && <p role="alert" className="mt-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
                            {["pending", "awaiting_payment"].includes(order.status) && order.payment_status === "pending" && <button type="button" disabled={busy} onClick={() => void cancelOrder()} className="mt-5 rounded-xl border border-rose-200 px-4 py-2.5 text-sm font-bold text-rose-700 hover:bg-rose-50 disabled:opacity-50">{busy ? "Cancelling…" : "Cancel order"}</button>}
                        </section>

                        <aside className="space-y-4">
                            <section className="rounded-2xl border border-slate-200 bg-white p-5">
                                <h2 className="flex items-center gap-2 font-extrabold"><PackageCheck size={18} className="text-blue-700" /> Summary</h2>
                                <div className="mt-4 space-y-3 text-sm">
                                    <p className="flex justify-between text-slate-600"><span>Subtotal</span><span>{formatCurrency(Number(order.subtotal), order.currency)}</span></p>
                                    <p className="flex justify-between text-slate-600"><span>Shipping</span><span>{formatCurrency(Number(order.delivery_fee), order.currency)}</span></p>
                                    {Number(order.discount) > 0 && <p className="flex justify-between text-emerald-700"><span>Discount</span><span>−{formatCurrency(Number(order.discount), order.currency)}</span></p>}
                                    <p className="flex justify-between border-t border-slate-100 pt-3 font-extrabold"><span>Total</span><span>{formatCurrency(Number(order.total), order.currency)}</span></p>
                                </div>
                                <p className="mt-4 text-xs text-slate-500">Payment: Cash on delivery · {order.payment_status}</p>
                            </section>
                            <section className="rounded-2xl border border-slate-200 bg-white p-5">
                                <h2 className="flex items-center gap-2 font-extrabold"><Truck size={18} className="text-blue-700" /> Delivery</h2>
                                {order.shipping_details ? <p className="mt-3 text-sm leading-6 text-slate-600">
                                    <strong className="text-slate-900">{order.shipping_details.recipient_name}</strong><br />
                                    {order.shipping_details.street}<br />{order.shipping_details.city}, {order.shipping_details.region}<br />
                                    {order.shipping_details.country}{order.shipping_details.postal_code ? ` ${order.shipping_details.postal_code}` : ""}<br />
                                    {order.shipping_details.phone}
                                    {order.shipping_details.additional_details && <><br />{order.shipping_details.additional_details}</>}
                                    {order.shipping_details.delivery_instructions && <><br /><span className="font-semibold">Instructions:</span> {order.shipping_details.delivery_instructions}</>}
                                </p> : <p className="mt-3 text-sm text-slate-600">{order.shipping_address}</p>}
                                <p className="mt-3 text-xs text-slate-500">Estimated delivery: {order.estimated_delivery || "To be confirmed by the seller."}</p>
                            </section>
                        </aside>
                    </div>}
        </main>
    );
}
