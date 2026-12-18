import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { Link, Navigate } from "react-router-dom";
import { CheckCircle2, CreditCard, MapPin, ShieldCheck, Truck } from "lucide-react";
import axios from "axios";
import { useCart } from "../context/useCart";
import { useAuth } from "../context/useAuth";
import apiClient from "../types/api/client";
import type { SavedAddress } from "../types/account";
import { formatCurrency } from "../utils/formatCurrency";

interface CheckoutResponse {
    data: {
        customer: { name: string; email: string; phone: string | null };
        addresses: SavedAddress[];
        paymentMethods: { id: string; label: string; available: boolean; description: string }[];
    };
}

interface CheckoutQuote {
    items: { productId: number; name: string; image: string | null; quantity: number; stock: number; unitPrice: string; lineTotal: string }[];
    currency: string;
    subtotal: string;
    deliveryFee: string;
    discount: string;
    total: string;
    estimatedDelivery: string | null;
}

interface SavedOrder {
    id: number;
    orderNumber: string;
    status: string;
    paymentStatus: string;
    customerName: string;
    currency: string;
    total: number;
}

function validationError(error: unknown): string {
    if (axios.isAxiosError<{ message?: string; errors?: Record<string, string[]> }>(error)) {
        return Object.values(error.response?.data.errors ?? {})[0]?.[0]
            ?? error.response?.data.message
            ?? "Checkout couldn't be completed. Please try again.";
    }

    return "Checkout couldn't be completed. Please try again.";
}

export default function CheckoutPage() {
    const { lines, clearCart } = useCart();
    const { user, loading } = useAuth();
    const [checkout, setCheckout] = useState<CheckoutResponse["data"] | null>(null);
    const [checkoutLoading, setCheckoutLoading] = useState(true);
    const [checkoutRetry, setCheckoutRetry] = useState(0);
    const [selectedAddress, setSelectedAddress] = useState("");
    const [country, setCountry] = useState("Ethiopia");
    const [quote, setQuote] = useState<CheckoutQuote | null>(null);
    const [quoteRequestKey, setQuoteRequestKey] = useState("");
    const [quoteRetry, setQuoteRetry] = useState(0);
    const [quoteError, setQuoteError] = useState("");
    const [order, setOrder] = useState<SavedOrder | null>(null);
    const [error, setError] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [saveAddress, setSaveAddress] = useState(false);
    const idempotencyKey = useMemo(() => window.crypto.randomUUID(), []);

    const selected = checkout?.addresses.find((address) => String(address.id) === selectedAddress) ?? null;
    const quoteInputKey = JSON.stringify({
        address: selectedAddress,
        country,
        retry: quoteRetry,
        items: lines.map((line) => [line.productId, line.quantity]),
    });
    const quoteLoading = quoteRequestKey !== quoteInputKey;

    useEffect(() => {
        if (!user) return;
        let active = true;
        apiClient.get<CheckoutResponse>("/checkout")
            .then(({ data }) => {
                if (!active) return;
                setCheckout(data.data);
                const defaultAddress = data.data.addresses.find((address) => address.is_default);
                if (defaultAddress) {
                    setSelectedAddress(String(defaultAddress.id));
                    setCountry(defaultAddress.country);
                }
            })
            .catch((requestError: unknown) => {
                console.error("Could not load ShopLink checkout data.", requestError);
                if (active) setError("Checkout information couldn't be loaded. Please try again.");
            })
            .finally(() => { if (active) setCheckoutLoading(false); });
        return () => { active = false; };
    }, [checkoutRetry, user]);

    useEffect(() => {
        if (!user || !lines.length || order) return;
        let active = true;
        const payload = {
            ...(selectedAddress ? { address_id: Number(selectedAddress) } : { shipping_details: { country } }),
            items: lines.map((line) => ({ product_id: line.productId, quantity: line.quantity })),
        };
        apiClient.post<{ data: CheckoutQuote }>("/checkout/quote", payload)
            .then((response) => {
                if (!active) return;
                setQuote(response.data.data);
                setQuoteError("");
                setQuoteRequestKey(quoteInputKey);
            })
            .catch((requestError: unknown) => {
                console.error("Could not calculate the ShopLink checkout quote.", requestError);
                if (active) {
                    setQuote(null);
                    setQuoteError(validationError(requestError));
                    setQuoteRequestKey(quoteInputKey);
                }
            });
        return () => { active = false; };
    }, [country, lines, order, quoteInputKey, quoteRetry, selectedAddress, user]);

    if (loading) return <main className="page-shell py-24 text-center text-slate-500">Checking your account…</main>;
    if (!user) return <Navigate to={`/login?redirect=${encodeURIComponent("/checkout")}`} replace />;
    if (!lines.length && !order) return <Navigate to="/cart" replace />;
    if (!checkout && !order) return <main className="page-shell py-24 text-center text-slate-500">
        {checkoutLoading ? "Loading secure checkout…" : <div role="alert" className="mx-auto max-w-lg rounded-xl bg-rose-50 p-5 text-rose-800">{error || "Checkout information couldn't be loaded."}<button type="button" onClick={() => { setError(""); setCheckoutLoading(true); setCheckoutRetry((value) => value + 1); }} className="ml-2 font-bold underline">Try again</button></div>}
    </main>;

    const placeOrder = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setError("");
        if (!quote) {
            setError(quoteError || "Wait for the order total to be calculated before placing your order.");
            return;
        }

        const formData = new FormData(event.currentTarget);
        setSubmitting(true);
        try {
            const shippingDetails = selected ? undefined : {
                recipient_name: String(formData.get("recipient_name")).trim(),
                phone: String(formData.get("delivery_phone")).trim(),
                country: String(formData.get("country")).trim(),
                region: String(formData.get("region")).trim(),
                city: String(formData.get("city")).trim(),
                street: String(formData.get("street")).trim(),
                postal_code: String(formData.get("postal_code")).trim() || null,
                additional_details: String(formData.get("additional_details")).trim() || null,
                delivery_instructions: String(formData.get("delivery_instructions")).trim() || null,
            };
            const response = await apiClient.post<{ data: Omit<SavedOrder, "customerName"> & { currency: string } }>("/orders", {
                customer_name: String(formData.get("name")).trim(),
                email: String(formData.get("email")).trim() || null,
                phone: String(formData.get("phone")).trim(),
                ...(selected ? { address_id: selected.id } : { shipping_details: shippingDetails }),
                save_address: !selected && saveAddress,
                payment_method: "cash_on_delivery",
                shipping_method: "standard",
                idempotency_key: idempotencyKey,
                items: lines.map((line) => ({ product_id: line.productId, quantity: line.quantity })),
            });
            setOrder({
                id: response.data.data.id,
                orderNumber: response.data.data.orderNumber,
                status: response.data.data.status,
                paymentStatus: response.data.data.paymentStatus,
                customerName: String(formData.get("name")).trim(),
                currency: response.data.data.currency,
                total: response.data.data.total,
            });
            clearCart();
        } catch (requestError: unknown) {
            console.error("Could not create the ShopLink order.", requestError);
            setError(validationError(requestError));
        } finally {
            setSubmitting(false);
        }
    };

    if (order) {
        return (
            <main className="mx-auto flex min-h-[65vh] max-w-2xl flex-col items-center justify-center px-5 py-16 text-center">
                <CheckCircle2 size={58} className="text-emerald-600" />
                <p className="mt-5 text-sm font-bold uppercase tracking-wider text-emerald-700">Order received</p>
                <h1 className="mt-2 text-3xl font-extrabold">Thank you, {order.customerName}!</h1>
                <p className="mt-3 text-slate-500">Order <strong className="text-slate-800">{order.orderNumber}</strong> is {order.status.replaceAll("_", " ")}.</p>
                <p className="mt-2 text-slate-500">Cash on delivery · Total {formatCurrency(order.total, order.currency)}</p>
                <div className="mt-7 flex flex-wrap justify-center gap-3">
                    <Link to={`/orders/${order.id}`} className="rounded-xl bg-blue-700 px-6 py-3 font-semibold text-white hover:bg-blue-800">View order details</Link>
                    <Link to="/products" className="rounded-xl border border-slate-200 px-6 py-3 font-semibold text-slate-700 hover:bg-slate-50">Continue shopping</Link>
                </div>
            </main>
        );
    }

    const paymentMethod = checkout?.paymentMethods.find((method) => method.available);

    return (
        <main className="mx-auto max-w-6xl px-5 py-10 sm:py-12">
            <p className="eyebrow">Secure checkout</p>
            <h1 className="mt-1 text-3xl font-extrabold tracking-tight">Review your order</h1>
            <p className="mt-2 text-sm text-slate-500">Confirm your details and delivery before placing your order.</p>
            <form onSubmit={placeOrder} className="mt-8 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
                <div className="space-y-5">
                    <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
                        <h2 className="font-extrabold">Customer information</h2>
                        <div className="mt-4 grid gap-4 sm:grid-cols-2">
                            <label className="text-sm font-semibold text-slate-700">Full name<input required name="name" defaultValue={checkout?.customer.name} autoComplete="name" maxLength={120} className="field-control mt-2 font-normal" /></label>
                            <label className="text-sm font-semibold text-slate-700">Phone number<input required name="phone" defaultValue={checkout?.customer.phone ?? ""} type="tel" autoComplete="tel" maxLength={30} className="field-control mt-2 font-normal" /></label>
                            <label className="text-sm font-semibold text-slate-700 sm:col-span-2">Email address<input name="email" defaultValue={checkout?.customer.email} type="email" autoComplete="email" maxLength={255} className="field-control mt-2 font-normal" /></label>
                        </div>
                    </section>

                    <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
                        <div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-blue-50 text-blue-700"><MapPin size={19} /></span><div><h2 className="font-extrabold">Delivery address</h2><p className="mt-1 text-xs text-slate-500">Select a saved address or enter a new one.</p></div></div>
                        <label className="mt-5 block text-sm font-semibold text-slate-700">Saved addresses
                            <select value={selectedAddress} onChange={(event) => {
                                const id = event.target.value;
                                setSelectedAddress(id);
                                const address = checkout?.addresses.find((entry) => String(entry.id) === id);
                                if (address) setCountry(address.country);
                            }} className="field-control mt-2 font-normal">
                                <option value="">Enter a new delivery address</option>
                                {checkout?.addresses.map((address) => <option key={address.id} value={address.id}>{address.recipient_name} · {address.street}, {address.city}{address.is_default ? " (Default)" : ""}</option>)}
                            </select>
                        </label>
                        {selected ? <div className="mt-4 rounded-xl border border-blue-100 bg-blue-50/50 p-4 text-sm leading-6 text-slate-700">
                            <strong>{selected.recipient_name}</strong><br />{selected.street}, {selected.city}, {selected.region}<br />{selected.country}{selected.postal_code ? ` ${selected.postal_code}` : ""}<br />{selected.phone}
                            {selected.additional_details && <><br />{selected.additional_details}</>}
                            <p className="mt-2 text-xs text-slate-500"><Link to="/account#addresses" className="font-bold text-blue-700 hover:underline">Edit saved addresses</Link></p>
                        </div> : <div className="mt-4 grid gap-4 sm:grid-cols-2">
                            <label className="text-sm font-semibold text-slate-700">Recipient name<input required name="recipient_name" defaultValue={checkout?.customer.name} maxLength={120} className="field-control mt-2 font-normal" /></label>
                            <label className="text-sm font-semibold text-slate-700">Delivery phone<input required name="delivery_phone" defaultValue={checkout?.customer.phone ?? ""} type="tel" maxLength={30} className="field-control mt-2 font-normal" /></label>
                            <label className="text-sm font-semibold text-slate-700">Country<input required name="country" value={country} onChange={(event) => setCountry(event.target.value)} maxLength={100} className="field-control mt-2 font-normal" /></label>
                            <label className="text-sm font-semibold text-slate-700">Region / state<input required name="region" maxLength={120} className="field-control mt-2 font-normal" /></label>
                            <label className="text-sm font-semibold text-slate-700">City<input required name="city" maxLength={120} className="field-control mt-2 font-normal" /></label>
                            <label className="text-sm font-semibold text-slate-700">Postal code <span className="font-normal text-slate-400">(optional)</span><input name="postal_code" maxLength={30} className="field-control mt-2 font-normal" /></label>
                            <label className="text-sm font-semibold text-slate-700 sm:col-span-2">Street address<input required name="street" autoComplete="street-address" maxLength={255} className="field-control mt-2 font-normal" /></label>
                            <label className="text-sm font-semibold text-slate-700 sm:col-span-2">Address details <span className="font-normal text-slate-400">(optional)</span><textarea name="additional_details" rows={2} maxLength={2000} className="field-control mt-2 font-normal" /></label>
                            <label className="flex items-center gap-2 text-sm text-slate-600 sm:col-span-2"><input type="checkbox" checked={saveAddress} onChange={(event) => setSaveAddress(event.target.checked)} className="accent-blue-700" /> Save this address to my account</label>
                        </div>}
                        <label className="mt-4 block text-sm font-semibold text-slate-700">Delivery instructions <span className="font-normal text-slate-400">(optional)</span><textarea name="delivery_instructions" rows={2} maxLength={2000} placeholder="Helpful directions for the delivery" className="field-control mt-2 font-normal" /></label>
                    </section>

                    <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
                        <h2 className="font-extrabold">Shipping method</h2>
                        <div className="mt-4 flex items-start gap-3 rounded-xl border border-blue-200 bg-blue-50/50 p-4">
                            <Truck size={20} className="mt-0.5 shrink-0 text-blue-700" />
                            <div className="flex-1"><strong className="text-sm">Standard delivery</strong><p className="mt-1 text-xs leading-5 text-slate-500">{quote?.estimatedDelivery || "Delivery timing will be confirmed by the seller."}</p></div>
                            <strong className="text-sm">{quote ? formatCurrency(Number(quote.deliveryFee), quote.currency) : "—"}</strong>
                        </div>
                    </section>

                    <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
                        <h2 className="flex items-center gap-2 font-extrabold"><CreditCard size={18} className="text-blue-700" /> Payment method</h2>
                        {paymentMethod && <label className="mt-4 flex items-start gap-3 rounded-xl border border-blue-200 bg-blue-50/50 p-4">
                            <input type="radio" name="payment_method" value={paymentMethod.id} defaultChecked className="mt-1 accent-blue-700" />
                            <span><strong className="block text-sm">{paymentMethod.label}</strong><span className="mt-1 block text-xs text-slate-500">{paymentMethod.description}</span></span>
                        </label>}
                        <p className="mt-3 text-xs leading-5 text-slate-500">Online payment methods are not available until an approved provider is configured.</p>
                    </section>
                </div>

                <aside className="h-fit rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 lg:sticky lg:top-28">
                    <h2 className="text-lg font-extrabold">Order summary</h2>
                    {quoteLoading ? <p className="py-8 text-center text-sm text-slate-500">Checking prices and stock…</p>
                        : quoteError ? <div role="alert" className="mt-4 rounded-xl bg-rose-50 p-4 text-sm text-rose-800"><p>{quoteError}</p><button type="button" onClick={() => setQuoteRetry((value) => value + 1)} className="mt-2 font-bold underline">Retry quote</button><Link to="/cart" className="ml-3 mt-2 inline-block font-bold underline">Review your cart</Link></div>
                            : quote && <ul className="mt-4 space-y-3">{quote.items.map((item) => <li key={item.productId} className="flex items-center gap-3 text-sm">
                                {item.image ? <img src={item.image} alt="" className="h-12 w-12 rounded-lg object-cover" /> : <span className="grid h-12 w-12 place-items-center rounded-lg bg-slate-100 text-xs text-slate-400">Item</span>}
                                <span className="min-w-0 flex-1"><strong className="line-clamp-2 text-slate-800">{item.name}</strong><span className="text-xs text-slate-500">Qty {item.quantity} · {formatCurrency(Number(item.unitPrice), quote.currency)} each</span></span>
                                <strong className="whitespace-nowrap">{formatCurrency(Number(item.lineTotal), quote.currency)}</strong>
                            </li>)}</ul>}
                    {quote && <div className="mt-5 space-y-3 border-t border-slate-100 pt-4 text-sm">
                        <div className="flex justify-between text-slate-600"><span>Subtotal</span><span>{formatCurrency(Number(quote.subtotal), quote.currency)}</span></div>
                        <div className="flex justify-between text-slate-600"><span>Shipping</span><span>{formatCurrency(Number(quote.deliveryFee), quote.currency)}</span></div>
                        {Number(quote.discount) > 0 && <div className="flex justify-between text-emerald-700"><span>Discount</span><span>−{formatCurrency(Number(quote.discount), quote.currency)}</span></div>}
                        <div className="flex justify-between border-t border-slate-100 pt-4 text-base font-extrabold"><span>Total</span><span>{formatCurrency(Number(quote.total), quote.currency)}</span></div>
                    </div>}
                    {error && <p role="alert" className="mt-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
                    <button disabled={submitting || quoteLoading || !quote} type="submit" className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-3 font-bold text-white transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50">
                        <ShieldCheck size={17} />{submitting ? "Placing order…" : quote ? `Place order · ${formatCurrency(Number(quote.total), quote.currency)}` : "Place order"}
                    </button>
                    <p className="mt-3 text-center text-xs leading-5 text-slate-500">Your final price and stock are verified securely when the order is submitted.</p>
                </aside>
            </form>
        </main>
    );
}
