import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import type { LucideIcon } from "lucide-react";
import {
    ArrowRight, BadgePercent, BookOpen, ChevronRight, Headphones,
    HeartHandshake, Search, ShieldCheck, Shirt, Sparkles, Store, Truck, Watch,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import ProductCard from "../components/products/ProductCard";
import { fetchCategories, fetchProducts } from "../services/productService";
import type { Product, ProductCategory } from "../types/product";
import { formatCurrency } from "../utils/formatCurrency";

const categoryIcons: LucideIcon[] = [Headphones, Shirt, Watch, BookOpen, Sparkles];

export default function HomePage() {
    const [featuredProducts, setFeaturedProducts] = useState<Product[]>([]);
    const [trending, setTrending] = useState<Product[]>([]);
    const [newest, setNewest] = useState<Product[]>([]);
    const [popular, setPopular] = useState<Product[]>([]);
    const [categories, setCategories] = useState<ProductCategory[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [categoryError, setCategoryError] = useState("");
    const [search, setSearch] = useState("");
    const navigate = useNavigate();

    useEffect(() => {
        let active = true;
        Promise.all([
            fetchProducts({ sortBy: "featured", perPage: 48 }).then((items) => {
                if (active) setFeaturedProducts(items);
            }).catch((requestError: unknown) => {
                console.error("Could not load ShopLink featured products.", requestError);
                if (active) setError("Some marketplace picks are temporarily unavailable.");
            }),
            fetchProducts({ sortBy: "rating", perPage: 4 }).then((items) => {
                if (active) setTrending(items);
            }).catch((requestError: unknown) => {
                console.error("Could not load ShopLink trending products.", requestError);
                if (active) setError("Some marketplace picks are temporarily unavailable.");
            }),
            fetchProducts({ sortBy: "newest", perPage: 4 }).then((items) => {
                if (active) setNewest(items);
            }).catch((requestError: unknown) => {
                console.error("Could not load ShopLink latest products.", requestError);
                if (active) setError("Some marketplace picks are temporarily unavailable.");
            }),
            fetchProducts({ sortBy: "popular", perPage: 4 }).then((items) => {
                if (active) setPopular(items);
            }).catch((requestError: unknown) => {
                console.error("Could not load ShopLink popular products.", requestError);
                if (active) setError("Some marketplace picks are temporarily unavailable.");
            }),
            fetchCategories().then((items) => {
                if (active) setCategories(items);
            }).catch((requestError: unknown) => {
                console.error("Could not load ShopLink home page categories.", requestError);
                if (active) setCategoryError("Categories are temporarily unavailable.");
            }),
        ]).finally(() => { if (active) setLoading(false); });
        return () => { active = false; };
    }, []);

    const featured = featuredProducts.filter((product) => product.isFeatured).slice(0, 4);
    const heroProduct = featured[0] ?? newest[0] ?? popular[0];
    const offers = featuredProducts.filter((product) => product.oldPrice && product.oldPrice > product.price).slice(0, 4);
    const categoryProducts = useMemo(() => {
        const byCategory = new Map<string, Product>();
        [...featuredProducts, ...newest, ...popular].forEach((product) => {
            if (product.category?.slug && product.images[0]?.url && !byCategory.has(product.category.slug)) {
                byCategory.set(product.category.slug, product);
            }
        });
        return byCategory;
    }, [featuredProducts, newest, popular]);
    const popularSellers = useMemo(() => {
        const sellers = new Map<string, Product[]>();
        [...featuredProducts, ...newest, ...popular].forEach((product) => {
            if (!product.sellerName) return;
            const sellerProducts = sellers.get(product.sellerName) ?? [];
            if (!sellerProducts.some((sellerProduct) => sellerProduct.id === product.id)) {
                sellers.set(product.sellerName, [...sellerProducts, product]);
            }
        });
        return [...sellers.entries()].sort((a, b) => b[1].length - a[1].length).slice(0, 3);
    }, [featuredProducts, newest, popular]);

    const submitSearch = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const query = search.trim();
        navigate(query ? `/products?search=${encodeURIComponent(query)}` : "/products");
    };

    const productSection = (title: string, kicker: string, items: Product[], linkLabel = "Shop all") => (
        <section className="page-shell py-12 sm:py-16">
            <div className="mb-6 flex items-end justify-between gap-4 sm:mb-8">
                <div><p className="eyebrow">{kicker}</p><h2 className="section-title mt-2">{title}</h2></div>
                <Link to="/products" className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg px-2 py-2 text-sm font-bold text-blue-700 transition hover:bg-blue-50 hover:text-blue-900">{linkLabel}<ArrowRight size={16} /></Link>
            </div>
            {items.length ? <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">{items.map((product) => <ProductCard key={product.id} product={product} />)}</div>
                : <div className="rounded-2xl border border-slate-200 bg-white px-6 py-10 text-center">
                    <p className="text-sm font-bold text-slate-800">{loading ? "Finding your next favorite…" : "Nothing to show just yet"}</p>
                    <p className="mt-1 text-sm text-slate-500">{loading ? "We’re looking through the marketplace." : error || "Explore the full marketplace to see what’s available."}</p>
                    {!loading && <Link to="/products" className="mt-4 inline-flex items-center gap-1 text-sm font-bold text-blue-700">Browse products <ArrowRight size={15} /></Link>}
                </div>}
        </section>
    );

    return (
        <main className="overflow-hidden">
            <section className="relative isolate bg-[#f7f8fb]">
                <div className="pointer-events-none absolute -right-36 -top-20 -z-10 h-[520px] w-[520px] rounded-full bg-blue-200/40 blur-3xl" />
                <div className="page-shell grid items-center gap-9 py-10 sm:py-14 lg:min-h-[590px] lg:grid-cols-[1fr_.92fr] lg:gap-14 lg:py-16">
                    <div className="max-w-2xl">
                        <div className="inline-flex items-center gap-2 rounded-full border border-blue-100 bg-white px-3.5 py-2 text-xs font-bold text-blue-800 shadow-sm"><Sparkles size={14} /> Thoughtful finds, from independent shops</div>
                        <h1 className="mt-5 font-[Manrope] text-[2.65rem] font-extrabold leading-[1.04] tracking-[-.065em] text-slate-950 sm:mt-6 sm:text-6xl lg:text-[4.25rem]">Good things are <span className="text-blue-700">closer</span> than you think.</h1>
                        <p className="mt-5 max-w-lg text-base leading-7 text-slate-600 sm:text-lg sm:leading-8">Find everyday favorites and one-of-a-kind discoveries from sellers worth knowing.</p>
                        <form onSubmit={submitSearch} role="search" className="mt-7 flex max-w-xl items-center gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-[0_12px_36px_rgba(15,23,42,.08)] focus-within:border-blue-300 focus-within:ring-4 focus-within:ring-blue-100/70">
                            <Search size={19} className="ml-2 shrink-0 text-slate-400" />
                            <input value={search} onChange={(event) => setSearch(event.target.value)} aria-label="Search products" placeholder="What are you looking for?" className="min-w-0 flex-1 bg-transparent px-1 py-2 text-sm outline-none placeholder:text-slate-400 sm:text-base" />
                            <button type="submit" className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl bg-blue-700 px-4 text-sm font-bold text-white transition hover:bg-blue-800 sm:px-5">Search <ArrowRight size={16} /></button>
                        </form>
                        <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-slate-500">
                            <span className="font-semibold text-slate-700">Popular:</span>
                            {categories.slice(0, 3).map((category, index) => <span key={category.id} className="inline-flex items-center gap-3">
                                {index > 0 && <span aria-hidden="true" className="text-slate-300">·</span>}
                                <Link to={`/products?category=${encodeURIComponent(category.slug)}`} className="transition hover:text-blue-700">{category.name}</Link>
                            </span>)}
                        </div>
                        <div className="mt-7 flex flex-wrap gap-3">
                            <Link to="/products" className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-slate-950 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-slate-900/10 transition hover:-translate-y-0.5 hover:bg-blue-800">Explore the marketplace <ArrowRight size={17} /></Link>
                            <Link to="/seller/register" className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-800 transition hover:border-blue-200 hover:text-blue-700"><Store size={17} /> Sell on ShopLink</Link>
                        </div>
                    </div>

                    <div className="relative mx-auto w-full max-w-[570px] pt-1 sm:pt-3">
                        <div className="absolute -left-4 top-8 h-24 w-24 rounded-[30px] bg-amber-200/70 blur-sm sm:-left-7" />
                        {heroProduct ? <div className="relative overflow-hidden rounded-[26px] bg-white p-2.5 shadow-[0_30px_90px_rgba(15,23,42,.17)] sm:p-3">
                            <Link to={`/products/${heroProduct.slug}`} className="group relative block overflow-hidden rounded-[20px] bg-slate-100">
                                {heroProduct.images[0]?.url ? <img src={heroProduct.images[0].url} alt={heroProduct.images[0].alt || heroProduct.name} className="aspect-[1.16] w-full object-cover transition duration-700 group-hover:scale-[1.035] sm:aspect-[1.28]" /> : <div className="grid aspect-[1.16] place-items-center text-sm text-slate-400 sm:aspect-[1.28]">Product image coming soon</div>}
                                <span className="absolute left-4 top-4 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1.5 text-[11px] font-bold text-slate-800 shadow-sm"><Sparkles size={13} className="text-amber-500" /> Staff pick</span>
                            </Link>
                            <div className="flex items-center justify-between gap-3 px-2 pb-1 pt-4 sm:px-3 sm:pb-2">
                                <div className="min-w-0"><span className="text-[10px] font-bold uppercase tracking-[.13em] text-blue-700">{heroProduct.category?.name ?? "Featured find"}</span><Link to={`/products/${heroProduct.slug}`} className="mt-1 block truncate text-sm font-extrabold text-slate-950 hover:text-blue-700 sm:text-base">{heroProduct.name}</Link>{heroProduct.sellerName && <span className="mt-1 block truncate text-xs text-slate-500">From {heroProduct.sellerName}</span>}</div>
                                <div className="shrink-0 text-right"><span className="block text-sm font-extrabold text-slate-950 sm:text-base">{formatCurrency(heroProduct.price, heroProduct.currency)}</span><Link to={`/products/${heroProduct.slug}`} className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-blue-700">Discover <ChevronRight size={14} /></Link></div>
                            </div>
                        </div> : <div className="relative overflow-hidden rounded-[26px] bg-slate-200 shadow-[0_30px_90px_rgba(15,23,42,.17)]">
                            <img src="https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=1200&auto=format&fit=crop&q=85" alt="Independent boutique filled with carefully selected goods" className="aspect-[1.16] w-full object-cover sm:aspect-[1.28]" />
                            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/75 to-transparent p-6 pt-16 text-white"><span className="text-xs font-bold uppercase tracking-[.14em] text-blue-100">Made for discovery</span><p className="mt-1 text-lg font-extrabold">Meet your new favorite shop.</p></div>
                        </div>}
                        <div className="absolute -bottom-4 left-4 flex items-center gap-3 rounded-2xl border border-white/80 bg-white/95 px-4 py-3 shadow-xl backdrop-blur sm:-left-8 sm:bottom-7 sm:px-5 sm:py-4">
                            <span className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-50 text-emerald-700"><HeartHandshake size={20} /></span>
                            <div><strong className="block text-xs text-slate-900 sm:text-sm">Independent sellers</strong><span className="mt-0.5 block text-[10px] text-slate-500 sm:text-xs">A more personal way to shop</span></div>
                        </div>
                    </div>
                </div>
            </section>

            <section className="border-y border-slate-100 bg-white">
                <div className="page-shell grid gap-4 py-5 sm:grid-cols-3 sm:gap-6 sm:py-6">
                    <div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-blue-50 text-blue-700"><ShieldCheck size={20} /></span><div><strong className="block text-xs font-bold text-slate-900 sm:text-sm">Shop with confidence</strong><span className="text-[11px] text-slate-500 sm:text-xs">Secure checkout, every time</span></div></div>
                    <div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-50 text-emerald-700"><Truck size={20} /></span><div><strong className="block text-xs font-bold text-slate-900 sm:text-sm">Delivery you can count on</strong><span className="text-[11px] text-slate-500 sm:text-xs">Updates from order to doorstep</span></div></div>
                    <div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-violet-50 text-violet-700"><HeartHandshake size={20} /></span><div><strong className="block text-xs font-bold text-slate-900 sm:text-sm">Real people, real support</strong><span className="text-[11px] text-slate-500 sm:text-xs">Independent shops with a human touch</span></div></div>
                </div>
            </section>

            <section className="page-shell py-12 sm:py-16">
                <div className="mb-6 flex items-end justify-between gap-4 sm:mb-8"><div><p className="eyebrow">A good place to start</p><h2 className="section-title mt-2">Shop by category</h2></div><Link to="/categories" className="inline-flex items-center gap-1 rounded-lg px-2 py-2 text-sm font-bold text-blue-700 transition hover:bg-blue-50">All categories <ArrowRight size={15} /></Link></div>
                {categories.length ? <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
                    {categories.map((category, index) => {
                        const Icon = categoryIcons[index % categoryIcons.length];
                        const categoryProduct = categoryProducts.get(category.slug);
                        const image = category.image || categoryProduct?.images[0]?.url;
                        return <Link key={category.id} to={`/products?category=${encodeURIComponent(category.slug)}`} className="group relative isolate flex min-h-36 overflow-hidden rounded-2xl border border-slate-200 bg-[#f6f7fa] p-4 transition duration-200 hover:-translate-y-1 hover:border-blue-200 hover:shadow-lg hover:shadow-blue-900/10 sm:min-h-44 sm:p-5">
                            {image && <><img src={image} alt="" className="absolute inset-0 -z-10 h-full w-full object-cover opacity-[.19] transition duration-500 group-hover:scale-105 group-hover:opacity-25" loading="lazy" /><div className="absolute inset-0 -z-10 bg-gradient-to-br from-white/95 via-white/80 to-white/40" /></>}
                            <div className="flex w-full flex-col items-start">
                                <span className="grid h-10 w-10 place-items-center rounded-xl bg-white text-blue-700 shadow-sm transition group-hover:bg-blue-700 group-hover:text-white"><Icon size={20} /></span>
                                <span className="mt-auto flex w-full items-center justify-between gap-2 pt-5 text-sm font-extrabold text-slate-900 sm:text-base">{category.name}<ArrowRight size={16} className="shrink-0 text-blue-700 transition group-hover:translate-x-1" /></span>
                                <span className="mt-1 text-[11px] font-medium text-slate-500">Explore collection</span>
                            </div>
                        </Link>;
                    })}
                </div> : <p className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">{loading ? "Loading categories…" : categoryError || "Categories will appear here when the marketplace is available."}</p>}
            </section>

            {productSection("Handpicked for you", "Good finds, all in one place", featured)}

            {offers.length > 0 && <section className="page-shell pb-3 sm:pb-5">
                <div className="relative isolate overflow-hidden rounded-[26px] bg-[#162b61] px-6 py-8 text-white sm:px-10 sm:py-10 lg:px-14">
                    <div className="pointer-events-none absolute -right-16 -top-28 -z-10 h-80 w-80 rounded-full border-[42px] border-white/[.06]" />
                    <div className="relative flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
                        <div className="max-w-xl"><span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[.15em] text-blue-200"><BadgePercent size={16} /> Worth a closer look</span><h2 className="mt-3 font-[Manrope] text-2xl font-extrabold tracking-tight sm:text-3xl">A little something for a little less.</h2><p className="mt-2 text-sm leading-6 text-blue-100/80">Discover current offers from across the ShopLink marketplace.</p></div>
                        <Link to="/products" className="inline-flex w-fit shrink-0 items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-[#162b61] transition hover:-translate-y-0.5 hover:bg-blue-50">Shop current offers <ArrowRight size={17} /></Link>
                    </div>
                </div>
            </section>}

            {productSection("Trending right now", "Shopper-loved finds", trending)}
            {productSection("Just arrived", "Fresh from our sellers", newest)}
            {productSection("Popular products", "The community favorites", popular)}
            {offers.length > 0 && productSection("Current offers", "Good finds, better prices", offers, "See all products")}

            {popularSellers.length > 0 && <section className="bg-[#f7f8fb] py-12 sm:py-16"><div className="page-shell">
                <div className="mb-6 flex items-end justify-between gap-4 sm:mb-8"><div><p className="eyebrow">Independent by nature</p><h2 className="section-title mt-2">Meet the sellers</h2></div><Link to="/seller/register" className="inline-flex items-center gap-1 rounded-lg px-2 py-2 text-sm font-bold text-blue-700 transition hover:bg-blue-50">Open a shop <ArrowRight size={15} /></Link></div>
                <div className="grid gap-3 sm:grid-cols-3 sm:gap-4">{popularSellers.map(([name, sellerProducts], index) => <article key={name} className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 transition hover:-translate-y-0.5 hover:shadow-md sm:p-5">
                    <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl text-lg font-extrabold ${["bg-blue-50 text-blue-700", "bg-amber-50 text-amber-700", "bg-emerald-50 text-emerald-700"][index]}`}>{name.slice(0, 1).toUpperCase()}</span>
                    <div className="min-w-0 flex-1"><strong className="block truncate text-sm text-slate-900">{name}</strong><span className="mt-1 block text-xs text-slate-500">{sellerProducts.length} {sellerProducts.length === 1 ? "product" : "products"} to discover</span></div><Store size={17} className="text-slate-400" />
                </article>)}</div>
            </div></section>}

            <section className="page-shell py-12 sm:py-16">
                <div className="flex flex-col justify-between gap-5 rounded-[26px] border border-blue-100 bg-gradient-to-br from-blue-50 to-white p-6 sm:flex-row sm:items-center sm:p-9">
                    <div className="max-w-xl"><p className="eyebrow">For makers and merchants</p><h2 className="mt-2 font-[Manrope] text-2xl font-extrabold tracking-tight text-slate-950 sm:text-3xl">Your next customer is out there.</h2><p className="mt-2 text-sm leading-6 text-slate-600">Bring your products to a marketplace built around discovery and independent shops.</p></div>
                    <Link to="/seller/register" className="inline-flex w-fit shrink-0 items-center gap-2 rounded-xl bg-blue-700 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-blue-700/15 transition hover:-translate-y-0.5 hover:bg-blue-800">Start selling <ArrowRight size={17} /></Link>
                </div>
            </section>

            {error && <div role="alert" className="page-shell mb-8 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</div>}
        </main>
    );
}
