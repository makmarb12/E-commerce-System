import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, PackageCheck, Truck } from "lucide-react";
import apiClient from "../../types/api/client";
import type { SellerOrder } from "../../types/seller";
import { formatCurrency } from "../../utils/formatCurrency";

interface SellerOrdersResponse {
    data: SellerOrder[];
    current_page: number;
    last_page: number;
    total: number;
}

export default function SellerOrdersPage() {
    const [orders, setOrders] = useState<SellerOrder[]>([]);
    const [page, setPage] = useState(1);
    const [lastPage, setLastPage] = useState(1);
    const [total, setTotal] = useState(0);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [reload, setReload] = useState(0);
    const [updatingOrderId, setUpdatingOrderId] = useState<number | null>(null);

    useEffect(() => {
        let active = true;
        apiClient.get<SellerOrdersResponse>("/seller/orders", { params: { page } })
            .then((response) => {
                if (!active) return;
                setOrders(response.data.data);
                setLastPage(response.data.last_page ?? 1);
                setTotal(response.data.total ?? response.data.data.length);
                setError("");
            })
            .catch((requestError: unknown) => {
                console.error("Could not load seller orders.", requestError);
                if (active) setError("Orders couldn't be loaded. Please try again.");
            })
            .finally(() => { if (active) setLoading(false); });
        return () => { active = false; };
    }, [page, reload]);

    const updateFulfillment = async (order: SellerOrder, status: "processing" | "shipped") => {
        setUpdatingOrderId(order.id);
        setError("");
        try {
            await apiClient.put(`/seller/orders/${order.id}/status`, { status });
            setReload((value) => value + 1);
        } catch (requestError: unknown) {
            console.error("Could not update seller order fulfillment.", requestError);
            setError("Order status couldn't be updated. Check that the fulfillment step is valid and try again.");
        } finally {
            setUpdatingOrderId(null);
        }
    };

    return (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-8">
            <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="eyebrow">Fulfillment</p><h2 className="mt-1 font-[Manrope] text-2xl font-extrabold tracking-tight text-slate-950">Orders</h2><p className="mt-1 text-sm text-slate-500">Orders containing products from your shop.</p></div><span className="rounded-full bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-800">{total} {total === 1 ? "order" : "orders"}</span></div>
            {error ? <div role="alert" className="mt-6 rounded-xl bg-rose-50 p-4 text-sm text-rose-800">{error} <button type="button" onClick={() => { setLoading(true); setReload((value) => value + 1); }} className="ml-1 font-bold underline">Try again</button></div>
                : loading ? <p className="py-12 text-center text-sm text-slate-500">Loading orders…</p>
                    : orders.length ? <div className="mt-6 space-y-3">{orders.map((order) => {
                        const itemStatuses = order.items.map((item) => item.fulfillmentStatus);
                        const nextStatus: "processing" | "shipped" | null = itemStatuses.every((status) => status === "pending") ? "processing"
                            : itemStatuses.every((status) => status === "processing") ? "shipped" : null;
                        const destination = order.shippingDetails;
                        return <article key={order.id} className="rounded-xl border border-slate-200 p-4 sm:p-5">
                        <div className="flex flex-wrap items-start justify-between gap-3"><div><strong className="text-sm text-slate-900">{order.orderNumber}</strong><p className="mt-1 text-xs text-slate-500">{new Date(order.createdAt).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" })}</p></div><div className="text-right"><strong className="block text-sm">{formatCurrency(order.total, order.currency ?? "ETB")}</strong><span className="mt-1 inline-block rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold capitalize text-amber-800">{order.status.replaceAll("_", " ")}</span></div></div>
                        {order.customerName && <div className="mt-4 rounded-lg bg-slate-50 p-3 text-xs leading-5 text-slate-600"><strong className="text-slate-900">Delivery details</strong><br />{order.customerName} · {destination?.phone ?? order.customerPhone}<br />{destination?.street}, {destination?.city}, {destination?.region}, {destination?.country}{destination?.postal_code ? ` ${destination.postal_code}` : ""}{destination?.additional_details ? <><br />{destination.additional_details}</> : null}{destination?.delivery_instructions ? <><br /><span className="font-semibold">Instructions:</span> {destination.delivery_instructions}</> : null}</div>}
                        <ul className="mt-4 grid gap-2 border-t border-slate-100 pt-4 text-sm text-slate-600 sm:grid-cols-2">{order.items.map((item, index) => <li key={item.id ?? `${item.name}-${index}`} className="flex justify-between gap-3"><span>{item.name}<span className="ml-2 text-xs capitalize text-slate-400">{item.fulfillmentStatus?.replaceAll("_", " ")}</span></span><span className="shrink-0 text-slate-400">× {item.quantity}</span></li>)}</ul>
                        {nextStatus && <button type="button" disabled={updatingOrderId === order.id} onClick={() => void updateFulfillment(order, nextStatus)} className="mt-4 inline-flex items-center gap-2 rounded-lg bg-blue-700 px-3 py-2 text-xs font-bold text-white hover:bg-blue-800 disabled:opacity-50"><Truck size={14} />{updatingOrderId === order.id ? "Updating…" : nextStatus === "processing" ? "Start fulfillment" : "Mark shipped"}</button>}
                    </article>;
                    })}</div>
                        : <div className="mt-6 rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-5 py-12 text-center"><span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-white text-slate-400 shadow-sm"><PackageCheck size={25} /></span><h3 className="mt-4 text-lg font-extrabold text-slate-900">No orders yet</h3><p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-slate-500">When a customer orders one of your products, it will appear here.</p></div>}
            {!error && lastPage > 1 && <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4"><button type="button" disabled={page <= 1} onClick={() => { setLoading(true); setPage((current) => current - 1); }} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold disabled:opacity-40"><ArrowLeft size={14} /> Previous</button><span className="text-xs text-slate-500">Page {page} of {lastPage}</span><button type="button" disabled={page >= lastPage} onClick={() => { setLoading(true); setPage((current) => current + 1); }} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold disabled:opacity-40">Next <ArrowRight size={14} /></button></div>}
        </section>
    );
}
