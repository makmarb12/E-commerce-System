import { NavLink, Navigate, Outlet, useLocation } from "react-router-dom";
import { BarChart3, Boxes, CircleUserRound, LayoutDashboard, PackageSearch, Settings2, Store } from "lucide-react";
import { useAuth } from "../context/useAuth";

const navigation = [
    { to: "/seller/dashboard", label: "Overview", icon: LayoutDashboard, end: true },
    { to: "/seller/products", label: "Products", icon: Boxes },
    { to: "/seller/orders", label: "Orders", icon: PackageSearch },
    { to: "/seller/analytics", label: "Analytics", icon: BarChart3 },
    { to: "/seller/profile", label: "Profile", icon: CircleUserRound },
    { to: "/seller/settings", label: "Settings", icon: Settings2 },
];

export default function SellerLayout() {
    const { user, loading } = useAuth();
    const location = useLocation();

    if (loading) return <main className="page-shell py-24 text-center text-slate-500">Loading seller account…</main>;
    if (!user) return <Navigate to={`/login?redirect=${encodeURIComponent(`${location.pathname}${location.search}`)}`} replace />;
    if (user.role !== "seller") return <Navigate to="/seller/register" replace />;

    return (
        <main className="min-h-[75vh] bg-[#f7f8fb]">
            <div className="page-shell py-6 sm:py-9">
                <div className="mb-6 flex items-center justify-between gap-4">
                    <div><p className="eyebrow">Seller studio</p><h1 className="mt-1 font-[Manrope] text-2xl font-extrabold tracking-tight text-slate-950 sm:text-3xl">{user.storeName || "Your shop"}</h1></div>
                    <span className="hidden items-center gap-2 rounded-full border border-emerald-100 bg-white px-3 py-2 text-xs font-bold text-emerald-700 sm:inline-flex"><span className="h-2 w-2 rounded-full bg-emerald-500" /> Shop active</span>
                </div>
                <div className="grid items-start gap-6 lg:grid-cols-[230px_minmax(0,1fr)]">
                    <aside className="rounded-2xl border border-slate-200 bg-white p-3 lg:sticky lg:top-28">
                        <div className="mb-3 hidden items-center gap-3 border-b border-slate-100 px-2 pb-4 lg:flex">
                            <span className="grid h-10 w-10 place-items-center rounded-xl bg-blue-50 text-blue-700"><Store size={19} /></span>
                            <div className="min-w-0"><strong className="block truncate text-sm">{user.storeName || "Your shop"}</strong><span className="block truncate text-xs text-slate-500">{user.name}</span></div>
                        </div>
                        <nav aria-label="Seller dashboard" className="flex gap-1 overflow-x-auto lg:grid">
                            {navigation.map(({ to, label, icon: Icon, end }) => <NavLink key={to} to={to} end={end} className={({ isActive }) => `flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold transition lg:w-full ${isActive ? "bg-blue-700 text-white shadow-md shadow-blue-700/15" : "text-slate-600 hover:bg-slate-50 hover:text-slate-950"}`}><Icon size={17} />{label}</NavLink>)}
                        </nav>
                        <div className="mt-4 hidden rounded-xl bg-[#f5f7ff] p-3 lg:block"><p className="text-xs font-bold text-slate-800">Need a hand?</p><p className="mt-1 text-xs leading-5 text-slate-500">Your shop and product listings are managed here.</p></div>
                    </aside>
                    <section className="min-w-0"><Outlet /></section>
                </div>
            </div>
        </main>
    );
}
