import { useState } from "react";
import type { FormEvent } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { Menu, Search, ShoppingBag, Store, UserRound, X } from "lucide-react";
import { useAuth } from "../context/useAuth";
import { useCart } from "../context/useCart";
import { useFavorites } from "../context/useFavorites";
import apiClient from "../types/api/client";

export default function MainLayout() {
    const { itemCount } = useCart();
    const { error: favoritesError, clearError: clearFavoritesError } = useFavorites();
    const { user, setUser } = useAuth();
    const [menuOpen, setMenuOpen] = useState(false);
    const [search, setSearch] = useState("");
    const navigate = useNavigate();
    const location = useLocation();
    const logoutWarning = typeof location.state === "object" && location.state !== null && "logoutWarning" in location.state
        ? String(location.state.logoutWarning)
        : "";

    const signOut = async () => {
        try {
            await apiClient.post("/auth/logout");
        } catch (error) {
            console.error("Could not sign out from the ShopLink API.", error);
        } finally {
            localStorage.removeItem("shoplink_access_token");
            setUser(null);
            navigate("/");
        }
    };

    const submitSearch = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const query = search.trim();
        navigate(query ? `/products?search=${encodeURIComponent(query)}` : "/products");
        setMenuOpen(false);
    };

    const closeMenu = () => setMenuOpen(false);

    return (
        <div className="flex min-h-screen flex-col bg-white">
            <div className="bg-[#14234b] px-4 py-2 text-center text-xs font-medium tracking-wide text-white">
                Thoughtful finds from independent sellers · Secure checkout on every order
            </div>
            <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-xl">
                <div className="page-shell flex min-h-[76px] items-center gap-5">
                    <button type="button" aria-label={menuOpen ? "Close menu" : "Open menu"} aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)} className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-slate-700 hover:bg-slate-100 lg:hidden">
                        {menuOpen ? <X size={21} /> : <Menu size={21} />}
                    </button>
                    <Link to="/" onClick={closeMenu} className="flex shrink-0 items-center gap-2.5 font-[Manrope] text-xl font-extrabold tracking-tight text-slate-950">
                        <span className="grid h-10 w-10 place-items-center rounded-[14px] bg-blue-700 text-white shadow-lg shadow-blue-700/20"><ShoppingBag size={20} strokeWidth={2.2} /></span>
                        Shop<span className="-ml-2 text-blue-700">Link</span>
                    </Link>
                    <form onSubmit={submitSearch} role="search" className="hidden min-w-48 flex-1 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 transition focus-within:border-blue-300 focus-within:bg-white focus-within:ring-4 focus-within:ring-blue-50 md:flex">
                        <Search size={18} className="shrink-0 text-slate-400" />
                        <input value={search} onChange={(event) => setSearch(event.target.value)} aria-label="Search products" placeholder="Search products, brands, and more" className="w-full bg-transparent text-sm outline-none placeholder:text-slate-400" />
                        <button type="submit" className="rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-blue-800">Search</button>
                    </form>
                    <nav className="hidden items-center gap-5 text-sm font-semibold text-slate-600 lg:flex">
                        <Link to="/" className="transition hover:text-blue-700">Home</Link>
                        <Link to="/products" className="transition hover:text-blue-700">Marketplace</Link>
                        <Link to="/categories" className="transition hover:text-blue-700">Categories</Link>
                        <Link to="/products#catalog" className="transition hover:text-blue-700">Products</Link>
                        <Link to="/seller/register" className="inline-flex items-center gap-1.5 whitespace-nowrap transition hover:text-blue-700"><Store size={16} /> Sell on ShopLink</Link>
                    </nav>
                    <div className="ml-auto flex shrink-0 items-center gap-2">
                        {user ? (
                            <>
                                {user.role === "seller" && <Link to="/seller/dashboard" className="hidden rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 xl:block">Seller studio</Link>}
                                <Link to="/account" aria-label="My account" className="grid h-10 w-10 place-items-center rounded-xl text-slate-600 transition hover:bg-slate-100 hover:text-blue-700"><UserRound size={19} /></Link>
                                <button type="button" onClick={signOut} className="hidden rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-500 transition hover:bg-slate-100 hover:text-red-700 sm:block">Sign out</button>
                            </>
                        ) : (
                            <div className="hidden items-center gap-1 sm:flex">
                                <Link to="/login" className="rounded-xl px-3 py-2.5 text-sm font-bold text-slate-700 transition hover:bg-slate-100">Login</Link>
                                <Link to="/register" className="rounded-xl bg-blue-700 px-3.5 py-2.5 text-sm font-bold text-white transition hover:bg-blue-800">Register</Link>
                            </div>
                        )}
                        <Link to="/cart" aria-label={`Shopping cart, ${itemCount} items`} className="relative grid h-10 w-10 place-items-center rounded-xl bg-blue-700 text-white shadow-md shadow-blue-700/15 transition hover:bg-blue-800 sm:w-auto sm:grid-flow-col sm:gap-2 sm:px-3.5">
                            <ShoppingBag size={18} /><span className="hidden text-sm font-bold sm:inline">Cart</span>
                            {itemCount > 0 && <span className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full border-2 border-white bg-rose-500 px-1 text-[10px] font-extrabold text-white sm:static sm:border-0 sm:bg-white sm:text-blue-700">{itemCount}</span>}
                        </Link>
                    </div>
                </div>
                {menuOpen && <div className="border-t border-slate-100 bg-white px-4 py-4 shadow-xl lg:hidden">
                    <form onSubmit={submitSearch} role="search" className="mb-4 flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                        <Search size={17} className="text-slate-400" />
                        <input value={search} onChange={(event) => setSearch(event.target.value)} aria-label="Search products" placeholder="Search the marketplace" className="min-w-0 flex-1 bg-transparent py-1 text-sm outline-none" />
                        <button type="submit" className="text-sm font-bold text-blue-700">Go</button>
                    </form>
                    <nav className="grid gap-1 text-sm font-semibold text-slate-700">
                        <Link onClick={closeMenu} to="/" className="rounded-lg px-3 py-2.5 hover:bg-slate-50">Home</Link>
                        <Link onClick={closeMenu} to="/products" className="rounded-lg px-3 py-2.5 hover:bg-slate-50">Marketplace</Link>
                        <Link onClick={closeMenu} to="/categories" className="rounded-lg px-3 py-2.5 hover:bg-slate-50">Categories</Link>
                        <Link onClick={closeMenu} to="/products#catalog" className="rounded-lg px-3 py-2.5 hover:bg-slate-50">Products</Link>
                        <Link onClick={closeMenu} to="/seller/register" className="rounded-lg px-3 py-2.5 hover:bg-slate-50">Sell on ShopLink</Link>
                        {user ? <><Link onClick={closeMenu} to={user.role === "seller" ? "/seller/dashboard" : user.role === "admin" ? "/admin" : "/account"} className="rounded-lg px-3 py-2.5 hover:bg-slate-50">{user.role === "seller" ? "Seller Dashboard" : user.role === "admin" ? "Admin Dashboard" : "My Account"}</Link><button type="button" onClick={() => { closeMenu(); void signOut(); }} className="rounded-lg px-3 py-2.5 text-left text-rose-700 hover:bg-rose-50">Sign out</button></> : <div className="grid grid-cols-2 gap-2 px-2 pt-2"><Link onClick={closeMenu} to="/login" className="rounded-lg border border-slate-200 px-3 py-2.5 text-center font-bold">Login</Link><Link onClick={closeMenu} to="/register" className="rounded-lg bg-blue-700 px-3 py-2.5 text-center font-bold text-white">Register</Link></div>}
                    </nav>
                </div>}
            </header>
            {logoutWarning && <div role="alert" className="page-shell mt-3 flex items-center justify-between gap-3 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900"><span>{logoutWarning}</span><button type="button" onClick={() => navigate(location.pathname, { replace: true, state: null })} aria-label="Dismiss sign out warning" className="rounded-lg p-1 font-bold hover:bg-amber-100">×</button></div>}
            {favoritesError && <div role="alert" className="page-shell mt-3 flex items-center justify-between gap-3 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-800"><span>{favoritesError}</span><button type="button" onClick={clearFavoritesError} aria-label="Dismiss saved products error" className="rounded-lg p-1 font-bold hover:bg-rose-100">×</button></div>}
            <div className="flex-1"><Outlet /></div>
            <footer className="mt-16 border-t border-slate-200 bg-slate-50">
                <div className="page-shell grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
                    <div>
                        <Link to="/" className="inline-flex items-center gap-2 font-[Manrope] text-lg font-extrabold">Shop<span className="-ml-2 text-blue-700">Link</span></Link>
                        <p className="mt-3 max-w-xs text-sm leading-6 text-slate-500">A considered marketplace for independent sellers, distinctive products, and everyday discoveries.</p>
                    </div>
                    <div className="grid content-start gap-3 text-sm text-slate-500">
                        <strong className="mb-1 text-slate-900">Discover</strong><Link to="/products" className="hover:text-blue-700">Marketplace</Link><Link to="/categories" className="hover:text-blue-700">Categories</Link><Link to="/products#catalog" className="hover:text-blue-700">All products</Link><Link to="/cart" className="hover:text-blue-700">Your cart</Link>
                    </div>
                    <div className="grid content-start gap-3 text-sm text-slate-500">
                        <strong className="mb-1 text-slate-900">Your account</strong><Link to="/account" className="hover:text-blue-700">My account</Link><Link to="/account#orders" className="hover:text-blue-700">Order history</Link><Link to="/login" className="hover:text-blue-700">Login</Link><Link to="/register" className="hover:text-blue-700">Register</Link>
                    </div>
                    <div className="grid content-start gap-3 text-sm text-slate-500">
                        <strong className="mb-1 text-slate-900">For sellers</strong><Link to="/seller/register" className="hover:text-blue-700">Start selling</Link>{user?.role === "seller" && <Link to="/seller/dashboard" className="hover:text-blue-700">Seller studio</Link>}
                    </div>
                </div>
                <div className="border-t border-slate-200"><div className="page-shell flex flex-col gap-2 py-4 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between"><span>© {new Date().getFullYear()} ShopLink. Discover something different.</span><span className="inline-flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Secure shopping, built around you</span></div></div>
            </footer>
        </div>
    );
}
