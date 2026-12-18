import { useEffect, useState } from "react";
import { ArrowRight, Shapes } from "lucide-react";
import { Link } from "react-router-dom";
import { fetchCategories } from "../services/productService";
import type { ProductCategory } from "../types/product";

export default function CategoriesPage() {
    const [categories, setCategories] = useState<ProductCategory[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        let active = true;
        fetchCategories()
            .then((items) => { if (active) setCategories(items); })
            .catch((requestError: unknown) => {
                console.error("Could not load ShopLink categories.", requestError);
                if (active) setError("Categories couldn't be loaded right now. Please try again.");
            })
            .finally(() => { if (active) setLoading(false); });
        return () => { active = false; };
    }, []);

    return (
        <main className="page-shell py-10 sm:py-14">
            <section className="rounded-3xl bg-[#f2f5ff] p-6 sm:p-9">
                <p className="eyebrow">Explore ShopLink</p>
                <h1 className="mt-2 font-[Manrope] text-3xl font-extrabold tracking-[-.05em] text-slate-950 sm:text-4xl">Find your kind of good.</h1>
                <p className="mt-3 max-w-xl text-sm leading-6 text-slate-600">Browse the marketplace by category and discover products from independent sellers.</p>
            </section>
            {error ? <p role="alert" className="mt-7 rounded-xl bg-rose-50 p-4 text-sm text-rose-800">{error}</p>
                : loading ? <p className="py-12 text-center text-sm text-slate-500">Loading categories…</p>
                    : categories.length ? <section className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {categories.map((category) => <Link key={category.id} to={`/products?category=${encodeURIComponent(category.slug)}`} className="group flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 transition hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-lg sm:p-5">
                            {category.image ? <img src={category.image} alt="" className="h-20 w-24 rounded-xl bg-slate-100 object-cover" loading="lazy" /> : <span className="grid h-20 w-24 place-items-center rounded-xl bg-blue-50 text-blue-700"><Shapes size={25} /></span>}
                            <span className="min-w-0 flex-1"><strong className="block text-base text-slate-900">{category.name}</strong><span className="mt-1 block text-sm text-slate-500">Explore products</span></span>
                            <ArrowRight size={18} className="shrink-0 text-blue-700 transition group-hover:translate-x-1" />
                        </Link>)}
                    </section>
                    : <div className="mt-8 rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-10 text-center text-sm text-slate-500">No categories are available yet. Check back soon.</div>}
        </main>
    );
}
