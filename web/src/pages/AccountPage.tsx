import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { ArrowRight, CircleUserRound, Heart, MapPin, PackageCheck, Settings2, ShoppingBag, Store, Trash2 } from "lucide-react";
import { useAuth } from "../context/useAuth";
import { useCart } from "../context/useCart";
import { useFavorites } from "../context/useFavorites";
import ProductCard from "../components/products/ProductCard";
import ProfileForm from "../components/account/ProfileForm";
import AddressManager from "../components/account/AddressManager";
import PasswordChangeForm from "../components/account/PasswordChangeForm";
import SettingsForm from "../components/account/SettingsForm";
import LogoutButton from "../components/account/LogoutButton";
import apiClient from "../types/api/client";
import { formatCurrency } from "../utils/formatCurrency";

interface AccountOrder {
    id: number;
    order_number: string;
    status: string;
    total: string | number;
    currency: string;
    created_at: string;
    items: { id: number; product_name: string; quantity: number; unit_price?: number | string; line_total?: number | string }[];
}

interface AccountOrdersResponse {
    data: AccountOrder[];
    current_page: number;
    last_page: number;
    total: number;
}

export default function AccountPage() {
    const { user, loading } = useAuth();
    const { lines, itemCount, subtotals, setQuantity, removeItem } = useCart();
    const favorites = useFavorites();
    const savedProducts = favorites.products;
    const [orders, setOrders] = useState<AccountOrder[]>([]);
    const [ordersPage, setOrdersPage] = useState(1);
    const [ordersLastPage, setOrdersLastPage] = useState(1);
    const [ordersTotal, setOrdersTotal] = useState(0);
    const [ordersLoading, setOrdersLoading] = useState(true);
    const [ordersError, setOrdersError] = useState("");
    const [expandedOrder, setExpandedOrder] = useState<number | null>(null);
    const [ordersReload, setOrdersReload] = useState(0);

    useEffect(() => {
        if (!user) return;
        let active = true;
        apiClient.get<AccountOrdersResponse>("/orders", { params: { page: ordersPage } })
            .then((response) => {
                if (!active) return;
                setOrders(response.data.data);
                setOrdersLastPage(response.data.last_page ?? 1);
                setOrdersTotal(response.data.total ?? response.data.data.length);
                setOrdersError("");
            })
            .catch((requestError: unknown) => {
                console.error("Could not load ShopLink orders.", requestError);
                if (active) setOrdersError("Order history couldn't be loaded. Please try again.");
            })
            .finally(() => { if (active) setOrdersLoading(false); });
        return () => { active = false; };
    }, [ordersPage, ordersReload, user]);

    if (loading) return <main className="page-shell py-24 text-center text-slate-500">Loading account…</main>;
    if (!user) return <Navigate to={`/login?redirect=${encodeURIComponent("/account")}`} replace />;

    return (
        <main className="min-h-[70vh] bg-[#f7f8fb] py-8 sm:py-11">
            <div className="page-shell">
                <header className="rounded-3xl bg-gradient-to-r from-[#162b61] to-blue-700 p-6 text-white shadow-lg shadow-blue-950/10 sm:p-8">
                    <p className="text-xs font-bold uppercase tracking-[.15em] text-blue-200">My ShopLink</p>
                    <div className="mt-2 flex flex-wrap items-end justify-between gap-5">
                        <div><h1 className="font-[Manrope] text-3xl font-extrabold tracking-[-.05em] sm:text-4xl">Welcome back, {user.name.split(" ")[0]}.</h1><p className="mt-2 text-sm text-blue-100/80">Your profile, orders, and account details in one place.</p></div>
                        {user.role === "seller" && <Link to="/seller/dashboard" className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-blue-900 transition hover:bg-blue-50"><Store size={16} /> Seller studio</Link>}
                    </div>
                </header>

                <div className="mt-6 grid items-start gap-6 lg:grid-cols-[245px_minmax(0,1fr)]">
                    <aside className="rounded-2xl border border-slate-200 bg-white p-4 lg:sticky lg:top-28">
                        <div className="flex items-center gap-3 border-b border-slate-100 px-2 pb-4">
                            {user.profileImageUrl ? <img src={user.profileImageUrl} alt="" className="h-11 w-11 rounded-full object-cover" /> : <span className="grid h-11 w-11 place-items-center rounded-full bg-blue-50 text-blue-700"><CircleUserRound size={23} /></span>}
                            <div className="min-w-0"><strong className="block truncate text-sm">{user.name}</strong><span className="block truncate text-xs text-slate-500">{user.email}</span></div>
                        </div>
                        <nav aria-label="My account" className="mt-3 grid grid-cols-2 gap-1 text-xs font-semibold sm:grid-cols-3 lg:grid-cols-1 lg:text-sm">
                            <a href="#profile" className="flex items-center gap-2 rounded-xl bg-blue-50 px-3 py-2.5 text-blue-800"><CircleUserRound size={16} /> Profile</a>
                            <a href="#orders" className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-slate-600 hover:bg-slate-50"><PackageCheck size={16} /> My orders</a>
                            <a href="#cart" className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-slate-600 hover:bg-slate-50"><ShoppingBag size={16} /> Cart</a>
                            <a href="#saved" className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-slate-600 hover:bg-slate-50"><Heart size={16} /> Saved</a>
                            <a href="#addresses" className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-slate-600 hover:bg-slate-50"><MapPin size={16} /> Addresses</a>
                            <a href="#settings" className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-slate-600 hover:bg-slate-50"><Settings2 size={16} /> Settings</a>
                        </nav>
                        <div className="mt-4 hidden rounded-xl bg-slate-50 p-3 lg:block"><span className="text-xs font-bold capitalize text-slate-700">{user.role} account</span><p className="mt-1 text-[11px] leading-5 text-slate-500">{user.emailVerified ? "Email address verified" : "Email address not verified"}</p></div>
                    </aside>

                    <div className="min-w-0 space-y-5">
                        <section id="profile" className="scroll-mt-28"><ProfileForm isSeller={user.role === "seller"} /></section>

                        <section id="orders" className="scroll-mt-28 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
                            <div className="flex items-center justify-between gap-4"><div className="flex items-start gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-violet-50 text-violet-700"><PackageCheck size={19} /></span><div><h2 className="font-extrabold text-slate-950">My orders</h2><p className="mt-1 text-sm text-slate-500">Your purchases and their current status.</p></div></div><span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-800">{ordersTotal} {ordersTotal === 1 ? "order" : "orders"}</span></div>
                            {ordersError ? <p role="alert" className="mt-5 rounded-xl bg-rose-50 p-4 text-sm text-rose-800">{ordersError} <button type="button" onClick={() => { setOrdersLoading(true); setOrdersReload((current) => current + 1); }} className="ml-1 font-bold underline">Try again</button></p>
                                : ordersLoading ? <p className="py-8 text-center text-sm text-slate-500">Loading your orders…</p>
                                    : orders.length ? <div className="mt-5 space-y-3">{orders.map((order) => <article key={order.id} className="rounded-xl border border-slate-200 p-4 sm:p-5">
                                        <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="font-bold text-slate-900">{order.order_number}</p><p className="mt-1 text-xs text-slate-500">{new Date(order.created_at).toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" })}</p></div><div className="text-right"><p className="font-extrabold">{formatCurrency(Number(order.total), order.currency)}</p><span className={`mt-1 inline-block rounded-full px-2.5 py-1 text-xs font-bold capitalize ${order.status === "delivered" ? "bg-emerald-50 text-emerald-700" : order.status === "cancelled" ? "bg-rose-50 text-rose-700" : "bg-amber-50 text-amber-800"}`}>{order.status.replaceAll("_", " ")}</span></div></div>
                                        <button type="button" onClick={() => setExpandedOrder((current) => current === order.id ? null : order.id)} aria-expanded={expandedOrder === order.id} className="mt-4 border-t border-slate-100 pt-3 text-xs font-bold text-blue-700 hover:text-blue-900">{expandedOrder === order.id ? "Hide order details" : "View order details"} <ArrowRight size={13} className={`ml-1 inline transition ${expandedOrder === order.id ? "rotate-90" : ""}`} /></button>
                                        {expandedOrder === order.id && <><ul className="mt-3 grid gap-2 rounded-lg bg-slate-50 p-3 text-sm text-slate-600 sm:grid-cols-2">{order.items.map((item) => <li key={item.id} className="flex justify-between gap-3"><span>{item.product_name}</span><span className="shrink-0 text-slate-400">× {item.quantity}</span></li>)}</ul><Link to={`/orders/${order.id}`} className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-blue-700 hover:text-blue-900">Full order details <ArrowRight size={13} /></Link></>}
                                    </article>)}</div>
                                        : <div className="mt-5 rounded-xl bg-slate-50 px-5 py-9 text-center"><PackageCheck size={23} className="mx-auto text-slate-400" /><h3 className="mt-3 font-bold">No orders just yet</h3><p className="mt-1 text-sm text-slate-500">When you find something you love, your orders will show up here.</p><Link to="/products" className="mt-4 inline-flex items-center gap-1 text-sm font-bold text-blue-700">Explore products <ArrowRight size={15} /></Link></div>}
                            {!ordersError && ordersLastPage > 1 && <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4"><button type="button" disabled={ordersPage <= 1} onClick={() => { setOrdersLoading(true); setOrdersPage((current) => current - 1); }} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold disabled:opacity-40">Previous</button><span className="text-xs text-slate-500">Page {ordersPage} of {ordersLastPage}</span><button type="button" disabled={ordersPage >= ordersLastPage} onClick={() => { setOrdersLoading(true); setOrdersPage((current) => current + 1); }} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold disabled:opacity-40">Next</button></div>}
                        </section>

                        <section id="cart" className="scroll-mt-28 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
                            <div className="flex items-center justify-between gap-4"><div className="flex items-start gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-700"><ShoppingBag size={19} /></span><div><h2 className="font-extrabold text-slate-950">Shopping cart</h2><p className="mt-1 text-sm text-slate-500">{itemCount} {itemCount === 1 ? "item" : "items"} saved in this browser.</p></div></div><Link to="/cart" className="text-sm font-bold text-blue-700">Open cart <ArrowRight size={14} className="ml-1 inline" /></Link></div>
                            {lines.length ? <>
                                <div className="mt-5 divide-y divide-slate-100">
                                    {lines.map(({ product, quantity }) => <article key={product.id} className="flex items-center gap-3 py-3 first:pt-0">
                                        <Link to={`/products/${product.slug}`} className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-slate-100"><img src={product.images[0]?.url} alt="" className="h-full w-full object-cover" /></Link>
                                        <div className="min-w-0 flex-1"><Link to={`/products/${product.slug}`} className="block truncate text-sm font-bold text-slate-800 hover:text-blue-700">{product.name}</Link><span className="mt-1 block text-xs text-slate-500">{formatCurrency(product.price, product.currency)} each</span></div>
                                        <div className="flex items-center gap-2"><button type="button" aria-label={`Decrease ${product.name} quantity`} disabled={quantity <= 1} onClick={() => setQuantity(product.id, quantity - 1)} className="grid h-7 w-7 place-items-center rounded-md border border-slate-200 text-sm disabled:opacity-40">−</button><span className="min-w-4 text-center text-xs font-bold">{quantity}</span><button type="button" aria-label={`Increase ${product.name} quantity`} disabled={quantity >= product.stock} onClick={() => setQuantity(product.id, quantity + 1)} className="grid h-7 w-7 place-items-center rounded-md border border-slate-200 text-sm disabled:opacity-40">+</button></div>
                                        <strong className="hidden min-w-24 text-right text-sm sm:block">{formatCurrency(product.price * quantity, product.currency)}</strong><button type="button" onClick={() => removeItem(product.id)} aria-label={`Remove ${product.name}`} className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-700"><Trash2 size={15} /></button>
                                    </article>)}
                                </div>
                                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                                    <span className="text-sm text-slate-600">Subtotal {Object.entries(subtotals).map(([currency, amount]) => <strong key={currency} className="ml-2 text-slate-950">{formatCurrency(amount, currency)}</strong>)}</span>
                                    <Link to="/cart" className="rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-blue-800">Review cart</Link>
                                </div>
                                {Object.keys(subtotals).length > 1 && <p className="mt-3 rounded-lg bg-amber-50 p-3 text-xs leading-5 text-amber-900">Your cart contains multiple currencies. Review and remove items in other currencies before checkout.</p>}
                            </> : <div className="mt-5 rounded-xl bg-slate-50 p-6 text-center"><p className="text-sm font-semibold text-slate-700">Your cart is empty.</p><Link to="/products" className="mt-2 inline-flex items-center gap-1 text-sm font-bold text-blue-700">Find something you love <ArrowRight size={14} /></Link></div>}
                        </section>

                        <section id="saved" className="scroll-mt-28 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
                            <div className="flex items-center justify-between gap-4"><div className="flex items-start gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-rose-50 text-rose-600"><Heart size={19} /></span><div><h2 className="font-extrabold text-slate-950">Saved products</h2><p className="mt-1 text-sm text-slate-500">{savedProducts.length} {savedProducts.length === 1 ? "product" : "products"} saved to your account.</p></div></div><Link to="/products" className="text-sm font-bold text-blue-700">Discover more <ArrowRight size={14} className="ml-1 inline" /></Link></div>
                            {favorites.error && <p role="alert" className="mt-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{favorites.error}</p>}
                            {savedProducts.length ? <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{savedProducts.map((product) => <ProductCard key={product.id} product={product} />)}</div> : <div className="mt-5 rounded-xl bg-slate-50 p-6 text-center"><Heart size={22} className="mx-auto text-slate-400" /><p className="mt-2 text-sm font-semibold text-slate-700">No saved products yet.</p><p className="mt-1 text-xs text-slate-500">Tap the heart on any product to keep it close.</p></div>}
                        </section>

                        <section id="addresses" className="scroll-mt-28"><AddressManager /></section>

                        <section id="settings" className="scroll-mt-28 space-y-5">
                            <SettingsForm isSeller={user.role === "seller"} />
                            <PasswordChangeForm />
                            <LogoutButton />
                        </section>
                    </div>
                </div>
            </div>
        </main>
    );
}
