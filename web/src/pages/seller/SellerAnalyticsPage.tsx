import { useEffect, useMemo, useState } from "react";
import { BarChart3, CircleDollarSign, PackageCheck, ShoppingBag, TrendingUp } from "lucide-react";
import apiClient from "../../types/api/client";
import type { SellerDashboardData, SellerDashboardResponse } from "../../types/seller";
import { formatCurrency } from "../../utils/formatCurrency";

export default function SellerAnalyticsPage() {
    const [dashboard, setDashboard] = useState<SellerDashboardData | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [chartCurrency, setChartCurrency] = useState("ETB");

    useEffect(() => {
        let active = true;
        apiClient.get<SellerDashboardResponse>("/seller/dashboard")
            .then((response) => {
                if (active) setDashboard(response.data.data);
            })
            .catch((requestError: unknown) => {
                console.error("Could not load seller analytics.", requestError);
                if (active) setError("Sales analytics couldn't be loaded.");
            })
            .finally(() => { if (active) setLoading(false); });
        return () => { active = false; };
    }, []);

    const months = dashboard?.salesOverview ?? [];
    const revenueByCurrency = dashboard?.stats.revenueByCurrency ?? [];
    const currencyOptions = useMemo(() => [...new Set([
        ...(dashboard?.stats.revenueByCurrency?.map((entry) => entry.currency) ?? []),
        ...(dashboard?.latestProducts.map((product) => product.currency) ?? []),
    ])], [dashboard]);
    const availableCurrencies = currencyOptions.length ? currencyOptions : ["ETB"];
    const activeCurrency = availableCurrencies.includes(chartCurrency) ? chartCurrency : availableCurrencies[0] ?? "ETB";
    const monthlyRevenue = (month: typeof months[number]) => month.revenueByCurrency?.[activeCurrency] ?? 0;
    const maxRevenue = Math.max(1, ...months.map(monthlyRevenue));
    const maxOrders = Math.max(1, ...months.map((month) => month.orders));
    const stats = dashboard?.stats;

    return (
        <div className="space-y-5">
            <section><p className="eyebrow">Insights</p><h2 className="mt-1 font-[Manrope] text-2xl font-extrabold tracking-tight text-slate-950">Sales analytics</h2><p className="mt-1 text-sm text-slate-500">Seller-attributed order, revenue, and product performance from your real sales.</p></section>
            {error && <p role="alert" className="rounded-xl bg-rose-50 p-4 text-sm text-rose-800">{error}</p>}

            <div className="grid gap-3 sm:grid-cols-3">
                <article className="rounded-2xl border border-slate-200 bg-white p-5"><div className="flex items-center justify-between"><span className="text-sm font-semibold text-slate-500">Revenue</span><CircleDollarSign size={18} className="text-emerald-700" /></div><p className="mt-3 text-2xl font-extrabold">{loading ? "—" : revenueByCurrency.length ? revenueByCurrency.map((entry) => formatCurrency(entry.revenue, entry.currency)).join(" · ") : formatCurrency(0, "ETB")}</p><p className="mt-1 text-xs text-slate-400">Completed, paid product line items</p></article>
                <article className="rounded-2xl border border-slate-200 bg-white p-5"><div className="flex items-center justify-between"><span className="text-sm font-semibold text-slate-500">Orders</span><PackageCheck size={18} className="text-violet-700" /></div><p className="mt-3 text-2xl font-extrabold">{loading ? "—" : stats?.totalOrders ?? 0}</p><p className="mt-1 text-xs text-slate-400">Orders containing your products</p></article>
                <article className="rounded-2xl border border-slate-200 bg-white p-5"><div className="flex items-center justify-between"><span className="text-sm font-semibold text-slate-500">Units sold</span><ShoppingBag size={18} className="text-blue-700" /></div><p className="mt-3 text-2xl font-extrabold">{loading ? "—" : stats?.totalSales ?? 0}</p><p className="mt-1 text-xs text-slate-400">Quantity across your order items</p></article>
            </div>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="font-extrabold">Monthly sales performance</h3><p className="mt-1 text-xs text-slate-500">Revenue for your products over the last six months</p></div><label className="text-xs font-semibold text-slate-500">Currency<select value={activeCurrency} onChange={(event) => setChartCurrency(event.target.value)} className="ml-2 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs text-slate-800">{availableCurrencies.map((currency) => <option key={currency}>{currency}</option>)}</select></label><TrendingUp size={18} className="text-blue-700" /></div>
                {loading ? <p className="mt-6 text-sm text-slate-500">Loading monthly sales…</p> : months.length ? <div className="mt-6">
                    <div className="flex h-52 items-end gap-3 border-b border-slate-100 px-1 sm:gap-5">
                        {months.map((month) => <div key={month.month} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2" title={`${month.month}: ${formatCurrency(monthlyRevenue(month), activeCurrency)} · ${month.orders} orders · ${month.sales} units`}>
                            <span className="text-[10px] font-semibold text-slate-500">{new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(monthlyRevenue(month))}</span>
                            <div className="flex h-[72%] w-full items-end rounded-t-lg bg-blue-50"><div className="w-full rounded-t-lg bg-gradient-to-t from-blue-700 to-blue-500" style={{ height: `${Math.max(4, monthlyRevenue(month) / maxRevenue * 100)}%` }} /></div>
                            <span className="text-[10px] font-semibold text-slate-500">{month.month}</span>
                        </div>)}
                    </div>
                    <div className="mt-5 grid gap-2 sm:grid-cols-6">{months.map((month) => <div key={month.month} className="rounded-xl bg-slate-50 p-3 text-center"><p className="text-xs font-bold text-slate-700">{month.month}</p><p className="mt-1 text-xs text-slate-500">{month.orders} orders</p><p className="mt-1 text-[11px] font-semibold text-slate-700">{formatCurrency(monthlyRevenue(month), activeCurrency)}</p></div>)}</div>
                </div> : <div className="mt-6 rounded-xl bg-slate-50 p-8 text-center text-sm text-slate-500">Monthly activity will appear when customers order your products.</div>}
            </section>

            <div className="grid gap-5 lg:grid-cols-2">
                <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
                    <div className="flex items-center justify-between"><div><h3 className="font-extrabold">Monthly order volume</h3><p className="mt-1 text-xs text-slate-500">Distinct orders containing your products</p></div><BarChart3 size={18} className="text-violet-700" /></div>
                    {loading ? <p className="mt-5 text-sm text-slate-500">Loading order data…</p> : months.length ? <div className="mt-5 space-y-4">{months.map((month) => <div key={month.month} className="grid grid-cols-[36px_1fr_32px] items-center gap-3"><span className="text-xs font-semibold text-slate-500">{month.month}</span><div className="h-2.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-violet-600" style={{ width: `${month.orders ? Math.max(4, month.orders / maxOrders * 100) : 0}%` }} /></div><span className="text-right text-xs font-bold tabular-nums">{month.orders}</span></div>)}</div> : <p className="mt-5 text-sm text-slate-500">Order activity will appear here when available.</p>}
                </section>
                <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
                    <div className="flex items-center justify-between"><div><h3 className="font-extrabold">Product performance</h3><p className="mt-1 text-xs text-slate-500">Top products by units sold and attributed revenue</p></div><ShoppingBag size={18} className="text-blue-700" /></div>
                    {loading ? <p className="mt-5 text-sm text-slate-500">Loading product metrics…</p> : dashboard?.topProducts.length ? <div className="mt-4 divide-y divide-slate-100">{dashboard.topProducts.map(({ product, unitsSold, revenue }) => <div key={product.id} className="flex items-center justify-between gap-3 py-3"><div className="min-w-0"><strong className="block truncate text-sm">{product.name}</strong><span className="mt-1 block text-xs text-slate-500">{unitsSold} units sold</span></div><strong className="shrink-0 text-sm">{formatCurrency(revenue, product.currency)}</strong></div>)}</div> : <p className="mt-5 rounded-xl bg-slate-50 p-6 text-center text-sm text-slate-500">Product sales performance will appear after your first sale.</p>}
                </section>
            </div>
        </div>
    );
}
