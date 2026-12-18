import { useEffect, useMemo, useState } from "react";
import { ArrowRight, BarChart3, Boxes, CircleDollarSign, PackageCheck, Plus, ShoppingBag, Star } from "lucide-react";
import { Link } from "react-router-dom";
import apiClient from "../types/api/client";
import type { SellerDashboardData, SellerDashboardResponse } from "../types/seller";
import { useAuth } from "../context/useAuth";
import { formatCurrency } from "../utils/formatCurrency";

export default function SellerDashboardPage() {
    const { user } = useAuth();
    const [dashboard, setDashboard] = useState<SellerDashboardData | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [reload, setReload] = useState(0);
    const [chartCurrency, setChartCurrency] = useState("ETB");

    useEffect(() => {
        let active = true;
        apiClient.get<SellerDashboardResponse>("/seller/dashboard")
            .then((response) => {
                if (!active) return;
                setDashboard(response.data.data);
                setError("");
            })
            .catch((requestError: unknown) => {
                console.error("Could not load seller dashboard reporting.", requestError);
                if (active) setError("Your shop data couldn't be loaded. Please try again.");
            })
            .finally(() => { if (active) setLoading(false); });
        return () => { active = false; };
    }, [reload]);

    const stats = dashboard?.stats;
    const revenueByCurrency = stats?.revenueByCurrency ?? [];
    const availableCurrencies = useMemo(() => [...new Set([
        ...(dashboard?.stats.revenueByCurrency?.map((entry) => entry.currency) ?? []),
        ...(dashboard?.latestProducts.map((product) => product.currency) ?? []),
        ...(dashboard?.topProducts.map(({ product }) => product.currency) ?? []),
    ])], [dashboard]);
    const chartCurrencyOptions = availableCurrencies.length ? availableCurrencies : ["ETB"];
    const activeChartCurrency = chartCurrencyOptions.includes(chartCurrency) ? chartCurrency : chartCurrencyOptions[0] ?? "ETB";
    const chartRevenue = (month: SellerDashboardData["salesOverview"][number]) => month.revenueByCurrency?.[activeChartCurrency] ?? 0;
    const cards = [
        { label: "Total products", value: stats?.totalProducts, icon: Boxes, tone: "bg-blue-50 text-blue-700" },
        { label: "Total orders", value: stats?.totalOrders, icon: PackageCheck, tone: "bg-violet-50 text-violet-700" },
        { label: "Total revenue", value: stats ? revenueByCurrency.length ? revenueByCurrency.map((entry) => formatCurrency(entry.revenue, entry.currency)).join(" · ") : formatCurrency(0, "ETB") : undefined, icon: CircleDollarSign, tone: "bg-emerald-50 text-emerald-700" },
        { label: "Units sold", value: stats?.totalSales, icon: ShoppingBag, tone: "bg-amber-50 text-amber-700" },
    ];
    const maxRevenue = Math.max(1, ...(dashboard?.salesOverview.map(chartRevenue) ?? []));

    return (
        <div className="space-y-6">
            <section className="flex flex-col justify-between gap-5 rounded-2xl bg-[#162b61] p-5 text-white sm:flex-row sm:items-center sm:p-7">
                <div><p className="text-xs font-bold uppercase tracking-[.15em] text-blue-200">Your business at a glance</p><h2 className="mt-2 font-[Manrope] text-2xl font-extrabold tracking-tight sm:text-3xl">Welcome back{user?.name ? `, ${user.name.split(" ")[0]}` : ""}.</h2><p className="mt-2 max-w-xl text-sm leading-6 text-blue-100/80">A live view of your catalog and seller-attributed sales.</p></div>
                <Link to="/seller/products?new=1" className="inline-flex w-fit shrink-0 items-center gap-2 rounded-xl bg-white px-4 py-3 text-sm font-extrabold text-[#162b61] transition hover:bg-blue-50"><Plus size={17} /> Add a product</Link>
            </section>

            {error && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-rose-50 p-4 text-sm text-rose-800"><span>{error}</span><button type="button" onClick={() => { setLoading(true); setReload((value) => value + 1); }} className="font-bold underline">Try again</button></div>}

            <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {cards.map(({ label, value, icon: Icon, tone }) => <article key={label} className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5"><div className="flex items-center justify-between gap-2"><span className="text-xs font-semibold text-slate-500">{label}</span><span className={`grid h-9 w-9 place-items-center rounded-xl ${tone}`}><Icon size={18} /></span></div><div className="mt-3 font-[Manrope] text-2xl font-extrabold text-slate-950">{loading ? "—" : value ?? 0}</div></article>)}
            </section>

            <div className="grid gap-6 xl:grid-cols-[1.4fr_.9fr]">
                <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
                    <div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="font-extrabold">Sales overview</h3><p className="mt-1 text-xs text-slate-500">Seller-attributed completed revenue over the last six months</p></div><label className="text-xs font-semibold text-slate-500">Currency<select value={activeChartCurrency} onChange={(event) => setChartCurrency(event.target.value)} className="ml-2 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs text-slate-800">{chartCurrencyOptions.map((currency) => <option key={currency}>{currency}</option>)}</select></label><BarChart3 size={19} className="text-blue-700" /></div>
                    {loading ? <p className="mt-8 text-sm text-slate-500">Loading sales overview…</p> : dashboard?.salesOverview.length ? <div className="mt-6">
                        <div className="flex h-44 items-end gap-3 border-b border-slate-100 px-1 sm:gap-5">
                            {dashboard.salesOverview.map((month) => <div key={month.month} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2" title={`${month.month}: ${formatCurrency(chartRevenue(month), activeChartCurrency)}, ${month.orders} orders`}>
                                <span className="text-[10px] font-semibold text-slate-500">{new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(chartRevenue(month))}</span>
                                <div className="flex h-[72%] w-full items-end rounded-t-lg bg-blue-50"><div aria-label={`${month.month}: ${month.orders} orders`} className="w-full rounded-t-lg bg-gradient-to-t from-blue-700 to-blue-500 transition-all" style={{ height: `${Math.max(4, (chartRevenue(month) / maxRevenue) * 100)}%` }} /></div>
                                <span className="text-[10px] font-semibold text-slate-500">{month.month}</span>
                            </div>)}
                        </div>
                        <p className="mt-3 text-xs text-slate-400">Order totals include only items from your shop, even when a customer order contains products from other sellers.</p>
                    </div> : <div className="mt-5 grid min-h-40 place-items-center rounded-xl bg-slate-50 p-6 text-center text-sm text-slate-500">Sales performance will appear here when customers order your products.</div>}
                </section>
                <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
                    <div className="flex items-center justify-between"><div><h3 className="font-extrabold">Quick actions</h3><p className="mt-1 text-xs text-slate-500">Common shop tasks</p></div></div>
                    <div className="mt-4 grid gap-2">
                        <Link to="/seller/products?new=1" className="flex items-center justify-between rounded-xl bg-blue-50/70 p-3.5 text-sm font-bold text-blue-900 transition hover:bg-blue-50"><span className="flex items-center gap-3"><span className="grid h-9 w-9 place-items-center rounded-lg bg-white text-blue-700"><Plus size={17} /></span>Add a product</span><ArrowRight size={16} /></Link>
                        <Link to="/seller/products" className="flex items-center justify-between rounded-xl bg-slate-50 p-3.5 text-sm font-bold text-slate-800 transition hover:bg-slate-100"><span className="flex items-center gap-3"><span className="grid h-9 w-9 place-items-center rounded-lg bg-white text-slate-600"><Boxes size={17} /></span>Manage products</span><ArrowRight size={16} /></Link>
                        <Link to="/seller/orders" className="flex items-center justify-between rounded-xl bg-slate-50 p-3.5 text-sm font-bold text-slate-800 transition hover:bg-slate-100"><span className="flex items-center gap-3"><span className="grid h-9 w-9 place-items-center rounded-lg bg-white text-slate-600"><PackageCheck size={17} /></span>View orders</span><ArrowRight size={16} /></Link>
                    </div>
                </section>
            </div>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="font-extrabold">Recent orders</h3><p className="mt-1 text-xs text-slate-500">Latest orders containing your products</p></div><Link to="/seller/orders" className="text-sm font-bold text-blue-700">All orders <ArrowRight size={15} className="ml-1 inline" /></Link></div>
                {loading ? <p className="mt-5 text-sm text-slate-500">Loading recent orders…</p> : dashboard?.recentOrders.length ? <div className="mt-4 divide-y divide-slate-100">{dashboard.recentOrders.map((order) => <div key={order.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div className="min-w-0"><strong className="block text-sm">{order.orderNumber}</strong><span className="mt-1 block truncate text-xs text-slate-500">{order.items.map((item) => `${item.name} × ${item.quantity}`).join(", ")}</span></div><div className="text-right"><strong className="block text-sm">{formatCurrency(order.total, "ETB")}</strong><span className="mt-1 inline-block rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold capitalize text-slate-600">{order.status}</span></div></div>)}</div> : <p className="mt-5 rounded-xl bg-slate-50 p-6 text-center text-sm text-slate-500">Your products haven't received an order yet.</p>}
            </section>

            <div className="grid gap-6 xl:grid-cols-2">
                <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
                    <div className="flex items-center justify-between gap-3"><div><h3 className="font-extrabold">Top selling products</h3><p className="mt-1 text-xs text-slate-500">Ranked by units sold</p></div><Star size={18} className="text-amber-500" /></div>
                    {loading ? <p className="mt-5 text-sm text-slate-500">Loading product performance…</p> : dashboard?.topProducts.length ? <div className="mt-4 divide-y divide-slate-100">{dashboard.topProducts.map(({ product, unitsSold, revenue }) => <div key={product.id} className="flex items-center gap-3 py-3"><img src={product.images[0]?.url} alt="" className="h-12 w-12 shrink-0 rounded-xl bg-slate-100 object-cover" /><div className="min-w-0 flex-1"><Link to={`/products/${product.slug}`} className="block truncate text-sm font-bold hover:text-blue-700">{product.name}</Link><span className="mt-1 block text-xs text-slate-500">{unitsSold} sold</span></div>                    <strong className="shrink-0 text-sm">{formatCurrency(revenue, product.currency)}</strong></div>)}</div> : <p className="mt-5 rounded-xl bg-slate-50 p-6 text-center text-sm text-slate-500">Top sellers will show up after your first sale.</p>}
                </section>
                <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
                    <div className="flex items-center justify-between gap-3"><div><h3 className="font-extrabold">Latest listings</h3><p className="mt-1 text-xs text-slate-500">Recently added to your shop</p></div><Link to="/seller/products" className="text-sm font-bold text-blue-700">Manage <ArrowRight size={14} className="ml-1 inline" /></Link></div>
                    {loading ? <p className="mt-5 text-sm text-slate-500">Loading your listings…</p> : dashboard?.latestProducts.length ? <div className="mt-4 divide-y divide-slate-100">{dashboard.latestProducts.map((product) => <div key={product.id} className="flex items-center gap-3 py-3"><img src={product.images[0]?.url} alt="" className="h-12 w-12 shrink-0 rounded-xl bg-slate-100 object-cover" /><div className="min-w-0 flex-1"><Link to={`/products/${product.slug}`} className="block truncate text-sm font-bold hover:text-blue-700">{product.name}</Link><span className="mt-1 block text-xs text-slate-500">{product.stock} in stock</span></div><strong className="shrink-0 text-sm">{formatCurrency(product.price, product.currency)}</strong></div>)}</div> : <div className="mt-5 rounded-xl bg-slate-50 p-6 text-center text-sm text-slate-500">Publish your first product to see it here.<Link to="/seller/products?new=1" className="ml-1 font-bold text-blue-700">Add listing</Link></div>}
                </section>
            </div>
        </div>
    );
}
