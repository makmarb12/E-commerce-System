import { useEffect, useState } from "react";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import ProductCard from "../components/products/ProductCard";
import { fetchCategories, fetchProductPage } from "../services/productService";
import { useDebounce } from "../hooks/useDebounce";
import type { Product, ProductCategory } from "../types/product";

const sortOptions = [
    { value: "featured", label: "Featured" },
    { value: "newest", label: "Newest" },
    { value: "price_low", label: "Price: low to high" },
    { value: "price_high", label: "Price: high to low" },
];
export default function ProductsPage() {
    const [params, setParams] = useSearchParams();
    const search = params.get("search") ?? "";
    const debouncedSearch = useDebounce(search.trim(), 350);
    const activeCategory = params.get("category") ?? "";
    const sort = params.get("sort_by") ?? "featured";
    const page = Math.max(1, Number(params.get("page")) || 1);
    const [minimum, setMinimum] = useState("");
    const [maximum, setMaximum] = useState("");
    const [categories, setCategories] = useState<ProductCategory[]>([]);
    const [categoryError, setCategoryError] = useState("");
    const [result, setResult] = useState<{ key: string; products: Product[]; error: string; currentPage: number; lastPage: number; total: number } | null>(null);
    const [reload, setReload] = useState(0);
    const categorySlug = categories.find((category) => category.slug === activeCategory || category.name === activeCategory)?.slug;
    const minimumPrice = minimum ? Number(minimum) : undefined;
    const maximumPrice = maximum ? Number(maximum) : undefined;
    const invalidPriceRange = minimumPrice !== undefined && maximumPrice !== undefined && minimumPrice > maximumPrice;
    const requestKey = JSON.stringify([debouncedSearch, categorySlug, sort, minimumPrice, maximumPrice, page, reload]);

    useEffect(() => {
        let active = true;
        fetchCategories().then((items) => { if (active) setCategories(items); }).catch((requestError: unknown) => {
            console.error("Could not load product categories.", requestError);
            if (active) setCategoryError("Categories are temporarily unavailable.");
        });
        return () => { active = false; };
    }, []);

    useEffect(() => {
        let active = true;
        fetchProductPage({ search: debouncedSearch, category: categorySlug, sortBy: sort, minPrice: minimumPrice, maxPrice: maximumPrice, page }).then((pageResult) => {
            if (active) setResult({ key: requestKey, products: pageResult.products, currentPage: pageResult.currentPage, lastPage: pageResult.lastPage, total: pageResult.total, error: "" });
        }).catch((requestError: unknown) => {
            console.error("Could not load products from the ShopLink API.", requestError);
            if (active) setResult({ key: requestKey, products: [], currentPage: page, lastPage: 1, total: 0, error: "We couldn't load products. Make sure the ShopLink API is running, then try again." });
        });
        return () => { active = false; };
    }, [categorySlug, debouncedSearch, maximumPrice, minimumPrice, page, reload, requestKey, sort]);

    const currentResult = result?.key === requestKey ? result : null;
    const loading = currentResult === null;
    const products = currentResult?.products ?? [];
    const error = invalidPriceRange ? "Minimum price must be lower than maximum." : currentResult?.error ?? "";

    const chooseCategory = (category: string) => {
        const next = new URLSearchParams(params);
        if (!category) next.delete("category");
        else next.set("category", category);
        next.delete("page");
        setParams(next, { preventScrollReset: true });
    };

    const changeSort = (value: string) => {
        const next = new URLSearchParams(params);
        next.set("sort_by", value);
        next.delete("page");
        setParams(next, { preventScrollReset: true });
    };

    const changeSearch = (value: string) => {
        const next = new URLSearchParams(params);
        if (value) next.set("search", value);
        else next.delete("search");
        next.delete("page");
        setParams(next, { replace: true, preventScrollReset: true });
    };

    const changePage = (nextPage: number) => {
        const next = new URLSearchParams(params);
        next.set("page", String(nextPage));
        setParams(next, { preventScrollReset: true });
    };

    const changePriceRange = (field: "minimum" | "maximum", value: string) => {
        if (field === "minimum") setMinimum(value);
        else setMaximum(value);
        const next = new URLSearchParams(params);
        next.delete("page");
        setParams(next, { replace: true, preventScrollReset: true });
    };

    const clearFilters = () => {
        setMinimum("");
        setMaximum("");
        setParams({});
    };

    return (
        <main className="page-shell py-9 sm:py-12">
            <div className="rounded-3xl bg-[#f2f5ff] px-5 py-8 sm:px-8 sm:py-10">
                <p className="eyebrow">The ShopLink marketplace</p>
                <div className="mt-2 flex flex-col justify-between gap-5 md:flex-row md:items-end">
                    <div><h1 className="font-[Manrope] text-3xl font-extrabold tracking-[-.05em] text-slate-950 sm:text-4xl">Find your next favorite.</h1><p className="mt-2 max-w-xl text-sm leading-6 text-slate-600">Good things from independent sellers, all in one place.</p></div>
                    <label className="flex w-full items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm md:max-w-md">
                        <Search size={18} className="shrink-0 text-slate-400" />
                        <input type="search" value={search} onChange={(event) => changeSearch(event.target.value)} placeholder="Search products..." aria-label="Search products" className="w-full bg-transparent text-sm outline-none placeholder:text-slate-400" />
                        {search && <button type="button" onClick={() => changeSearch("")} aria-label="Clear search"><X size={16} className="text-slate-400" /></button>}
                    </label>
                </div>
            </div>

            <div className="mt-8 grid gap-8 lg:grid-cols-[220px_minmax(0,1fr)]">
                <aside className="h-fit rounded-2xl border border-slate-200 bg-white p-5">
                    <div className="flex items-center gap-2 font-bold"><SlidersHorizontal size={17} className="text-blue-700" /> Filters</div>
                    <div className="mt-6">
                        <h2 className="text-sm font-bold text-slate-900">Categories</h2>
                        <div className="mt-3 grid gap-1">
                            <button type="button" onClick={() => chooseCategory("")} aria-pressed={!activeCategory} className={`flex justify-between rounded-lg px-3 py-2 text-left text-sm transition ${!activeCategory ? "bg-blue-50 font-bold text-blue-800" : "text-slate-600 hover:bg-slate-50"}`}>All categories</button>
                            {categories.map((category) => <button key={category.id} type="button" onClick={() => chooseCategory(category.slug)} aria-pressed={activeCategory === category.slug || activeCategory === category.name} className={`rounded-lg px-3 py-2 text-left text-sm transition ${(activeCategory === category.slug || activeCategory === category.name) ? "bg-blue-50 font-bold text-blue-800" : "text-slate-600 hover:bg-slate-50"}`}>{category.name}</button>)}
                        </div>
                        {categoryError && <p className="mt-2 text-xs text-amber-700">{categoryError}</p>}
                    </div>
                    <div className="mt-6 border-t border-slate-100 pt-5">
                        <h2 className="text-sm font-bold text-slate-900">Price range</h2>
                        <div className="mt-3 grid grid-cols-2 gap-2">
                            <label className="text-xs text-slate-500">Min<input type="number" min="0" value={minimum} onChange={(event) => changePriceRange("minimum", event.target.value)} placeholder="0" className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-2 text-sm text-slate-900 outline-none focus:border-blue-400" /></label>
                            <label className="text-xs text-slate-500">Max<input type="number" min="0" value={maximum} onChange={(event) => changePriceRange("maximum", event.target.value)} placeholder="Any" className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-2 text-sm text-slate-900 outline-none focus:border-blue-400" /></label>
                        </div>
                        {minimum && maximum && Number(minimum) > Number(maximum) && <p className="mt-2 text-xs text-rose-700">Minimum price must be lower than maximum.</p>}
                    </div>
                    <button type="button" onClick={clearFilters} className="mt-5 text-sm font-bold text-blue-700 hover:text-blue-900">Clear all filters</button>
                </aside>

                <section id="catalog" className="scroll-mt-28">
                    <div className="flex flex-col justify-between gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-center">
                        <div><h2 className="text-lg font-extrabold">All products</h2><p className="mt-1 text-sm text-slate-500">{loading ? "Finding products…" : `${currentResult?.total ?? 0} ${currentResult?.total === 1 ? "product" : "products"} to explore`}</p></div>
                        <label className="flex items-center gap-2 text-sm text-slate-500">Sort by<select value={sort} onChange={(event) => changeSort(event.target.value)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 font-semibold text-slate-800 outline-none focus:border-blue-400">{sortOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
                    </div>
                    {loading ? <div className="grid gap-4 py-7 sm:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 6 }, (_, index) => <div key={index} className="aspect-[.8] animate-pulse rounded-2xl bg-slate-100" />)}</div>
                        : error ? <div role="alert" className="mt-8 rounded-2xl bg-rose-50 px-6 py-10 text-center text-sm text-rose-800"><p>{error}</p><button type="button" onClick={() => setReload((count) => count + 1)} className="mt-3 font-bold underline">Try again</button></div>
                            : products.length ? <div className="grid gap-4 py-6 sm:grid-cols-2 xl:grid-cols-3">{products.map((product) => <ProductCard key={product.id} product={product} />)}</div>
                                : <div className="mt-8 rounded-2xl bg-slate-50 px-6 py-14 text-center"><div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-white text-slate-400 shadow-sm"><Search size={23} /></div><h2 className="mt-4 text-xl font-extrabold text-slate-900">No products found</h2><p className="mt-2 text-sm text-slate-500">Try another search or broaden your filters.</p><button type="button" onClick={clearFilters} className="mt-5 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-blue-800">Clear filters</button></div>}
                    {!loading && !error && currentResult && currentResult.lastPage > 1 && <div className="flex items-center justify-between border-t border-slate-200 py-5"><button type="button" disabled={currentResult.currentPage <= 1} onClick={() => changePage(currentResult.currentPage - 1)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40">Previous</button><span className="text-sm text-slate-500">Page {currentResult.currentPage} of {currentResult.lastPage}</span><button type="button" disabled={currentResult.currentPage >= currentResult.lastPage} onClick={() => changePage(currentResult.currentPage + 1)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40">Next</button></div>}
                </section>
            </div>
        </main>
    );
}
