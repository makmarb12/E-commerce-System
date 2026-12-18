import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import axios from "axios";
import { Link, useSearchParams } from "react-router-dom";
import { AlertCircle, Boxes, ImagePlus, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { fetchCategories } from "../../services/productService";
import type { Product, ProductCategory, ProductType } from "../../types/product";
import apiClient from "../../types/api/client";
import { formatCurrency } from "../../utils/formatCurrency";

interface ProductPageResponse {
    data: Product[];
    meta?: { total: number; current_page: number; last_page: number };
}

interface ProductForm {
    name: string;
    description: string;
    category_id: string;
    type: ProductType;
    price: string;
    old_price: string;
    stock: string;
    image: string;
}

const emptyForm = (): ProductForm => ({ name: "", description: "", category_id: "", type: "physical", price: "", old_price: "", stock: "1", image: "" });

export default function SellerProductsPage() {
    const [searchParams, setSearchParams] = useSearchParams();
    const [products, setProducts] = useState<Product[]>([]);
    const [categories, setCategories] = useState<ProductCategory[]>([]);
    const [total, setTotal] = useState(0);
    const [page, setPage] = useState(1);
    const [lastPage, setLastPage] = useState(1);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [formError, setFormError] = useState("");
    const [query, setQuery] = useState("");
    const [typeFilter, setTypeFilter] = useState("all");
    const [editing, setEditing] = useState<Product | null>(null);
    const [form, setForm] = useState<ProductForm>(emptyForm);
    const [saving, setSaving] = useState(false);
    const showForm = searchParams.get("new") === "1" || editing !== null;

    const loadProducts = useCallback(async (requestedPage: number) => {
        try {
            const response = await apiClient.get<ProductPageResponse>("/seller/products", { params: { page: requestedPage } });
            setError("");
            setProducts(response.data.data);
            setTotal(response.data.meta?.total ?? response.data.data.length);
            setPage(response.data.meta?.current_page ?? requestedPage);
            setLastPage(response.data.meta?.last_page ?? 1);
        } catch (requestError: unknown) {
            console.error("Could not load seller products.", requestError);
            setError("Your products couldn't be loaded. Please try again.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        let active = true;
        apiClient.get<ProductPageResponse>("/seller/products", { params: { page } })
            .then((response) => {
                if (!active) return;
                setError("");
                setProducts(response.data.data);
                setTotal(response.data.meta?.total ?? response.data.data.length);
                setPage(response.data.meta?.current_page ?? page);
                setLastPage(response.data.meta?.last_page ?? 1);
            })
            .catch((requestError: unknown) => {
                console.error("Could not load seller products.", requestError);
                if (active) setError("Your products couldn't be loaded. Please try again.");
            })
            .finally(() => { if (active) setLoading(false); });
        return () => { active = false; };
    }, [page]);
    useEffect(() => {
        let active = true;
        fetchCategories().then((items) => {
            if (!active) return;
            setCategories(items);
            setForm((current) => current.category_id ? current : { ...current, category_id: String(items[0]?.id ?? "") });
        }).catch((requestError: unknown) => {
            console.error("Could not load product categories for the seller form.", requestError);
            if (active) setFormError("Product categories couldn't be loaded. Please try again.");
        });
        return () => { active = false; };
    }, []);

    const filteredProducts = useMemo(() => products.filter((product) =>
        product.name.toLowerCase().includes(query.trim().toLowerCase()) &&
        (typeFilter === "all" || product.type === typeFilter)
    ), [products, query, typeFilter]);

    const closeForm = () => {
        setEditing(null);
        setForm(emptyForm());
        setFormError("");
        if (searchParams.has("new")) {
            const next = new URLSearchParams(searchParams);
            next.delete("new");
            setSearchParams(next, { replace: true });
        }
    };

    const startEdit = (product: Product) => {
        setEditing(product);
        setForm({
            name: product.name,
            description: product.description,
            category_id: String(product.categoryId),
            type: product.type,
            price: String(product.price),
            old_price: product.oldPrice ? String(product.oldPrice) : "",
            stock: String(product.stock),
            image: product.images[0]?.url ?? "",
        });
        setFormError("");
    };

    const submitProduct = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setFormError("");
        setSaving(true);
        const payload = {
            name: form.name.trim(),
            description: form.description.trim(),
            category_id: Number(form.category_id),
            type: form.type,
            price: Number(form.price),
            old_price: form.old_price ? Number(form.old_price) : null,
            stock: Number(form.stock),
            images: form.image.trim() ? [form.image.trim()] : [],
        };
        try {
            if (editing) {
                await apiClient.put(`/seller/products/${editing.id}`, payload);
            } else {
                await apiClient.post("/seller/products", payload);
            }
            closeForm();
            setLoading(true);
            await loadProducts(1);
            setPage(1);
        } catch (requestError: unknown) {
            console.error("Could not save seller product.", requestError);
            if (axios.isAxiosError<{ message?: string; errors?: Record<string, string[]> }>(requestError)) {
                setFormError(Object.values(requestError.response?.data.errors ?? {})[0]?.[0] ?? requestError.response?.data.message ?? "Product could not be saved.");
            } else {
                setFormError("Product could not be saved. Please try again.");
            }
        } finally {
            setSaving(false);
        }
    };

    const removeProduct = async (product: Product) => {
        if (!window.confirm(`Remove "${product.name}" from your active listings?`)) return;
        try {
            await apiClient.delete(`/seller/products/${product.id}`);
            if (products.length === 1 && page > 1) {
                setLoading(true);
                setPage((current) => current - 1);
            }
            else await loadProducts(page);
        } catch (requestError: unknown) {
            console.error("Could not remove seller product.", requestError);
            setError("Product couldn't be removed. Please try again.");
        }
    };

    const updateForm = (key: keyof ProductForm, value: string) => setForm((current) => ({ ...current, [key]: value }));

    return (
        <div className="space-y-5">
            <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                <div><p className="eyebrow">Catalog</p><h2 className="mt-1 font-[Manrope] text-2xl font-extrabold tracking-tight text-slate-950">Product management</h2><p className="mt-1 text-sm text-slate-500">{total} {total === 1 ? "active product" : "active products"} in your store</p></div>
                <button type="button" onClick={() => { setEditing(null); setForm({ ...emptyForm(), category_id: String(categories[0]?.id ?? "") }); setFormError(""); setSearchParams({ new: "1" }); }} className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-3 text-sm font-bold text-white transition hover:bg-blue-800"><Plus size={17} /> Add product</button>
            </section>

            {error && <div role="alert" className="flex items-center justify-between gap-3 rounded-xl bg-rose-50 p-4 text-sm text-rose-800"><span>{error}</span><button type="button" onClick={() => { setError(""); setLoading(true); void loadProducts(page); }} className="font-bold underline">Retry</button></div>}

            {showForm && <section className="rounded-2xl border border-blue-100 bg-white p-5 shadow-lg shadow-blue-900/5 sm:p-6">
                <div className="flex items-start justify-between gap-4"><div><p className="eyebrow">{editing ? "Update listing" : "New listing"}</p><h3 className="mt-1 text-lg font-extrabold">{editing ? "Edit product" : "Add a product"}</h3></div><button type="button" aria-label="Close product form" onClick={closeForm} className="grid h-9 w-9 place-items-center rounded-lg text-slate-500 hover:bg-slate-100"><X size={18} /></button></div>
                <form onSubmit={submitProduct} className="mt-5 grid gap-4 md:grid-cols-2">
                    <label className="text-sm font-bold text-slate-700">Product name<input required maxLength={180} value={form.name} onChange={(event) => updateForm("name", event.target.value)} className="field-control mt-1.5 font-normal" /></label>
                    <label className="text-sm font-bold text-slate-700">Category<select required value={form.category_id} onChange={(event) => updateForm("category_id", event.target.value)} className="field-control mt-1.5 font-normal">{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
                    <label className="text-sm font-bold text-slate-700 md:col-span-2">Description<textarea required rows={4} maxLength={10000} value={form.description} onChange={(event) => updateForm("description", event.target.value)} className="field-control mt-1.5 resize-y font-normal" /></label>
                    <label className="text-sm font-bold text-slate-700">Product type<select value={form.type} onChange={(event) => updateForm("type", event.target.value)} className="field-control mt-1.5 font-normal"><option value="physical">Physical product</option><option value="digital">Digital product</option></select></label>
                    <label className="text-sm font-bold text-slate-700">Stock<input required type="number" min="0" max="1000000" value={form.stock} onChange={(event) => updateForm("stock", event.target.value)} className="field-control mt-1.5 font-normal" /></label>
                    <label className="text-sm font-bold text-slate-700">Price (ETB)<input required type="number" min="0.01" step="0.01" value={form.price} onChange={(event) => updateForm("price", event.target.value)} className="field-control mt-1.5 font-normal" /></label>
                    <label className="text-sm font-bold text-slate-700">Previous price <span className="font-normal text-slate-400">(optional)</span><input type="number" min="0.01" step="0.01" value={form.old_price} onChange={(event) => updateForm("old_price", event.target.value)} className="field-control mt-1.5 font-normal" /></label>
                    <div className="md:col-span-2">
                        <label className="text-sm font-bold text-slate-700">Product image URL <span className="font-normal text-slate-400">(up to 1 image here)</span><input type="url" maxLength={2048} value={form.image} onChange={(event) => updateForm("image", event.target.value)} placeholder="https://example.com/product-image.jpg" className="field-control mt-1.5 font-normal" /></label>
                        <div className="mt-2 flex items-center gap-3 text-xs leading-5 text-slate-500"><ImagePlus size={15} className="shrink-0 text-blue-700" />Add an image URL to preview it. Direct image uploads aren't supported by the current API.</div>
                        {form.image && <img src={form.image} alt="Product image preview" onError={() => setFormError("The image preview couldn't be loaded. Check that the URL is publicly accessible.")} className="mt-3 h-28 w-28 rounded-xl border border-slate-200 bg-slate-50 object-cover" />}
                    </div>
                    {formError && <p role="alert" className="flex items-start gap-2 rounded-lg bg-rose-50 p-3 text-sm text-rose-800 md:col-span-2"><AlertCircle size={17} className="mt-0.5 shrink-0" />{formError}</p>}
                    <div className="flex flex-wrap gap-2 md:col-span-2"><button disabled={saving || !categories.length} type="submit" className="rounded-xl bg-blue-700 px-5 py-3 text-sm font-bold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60">{saving ? "Saving…" : editing ? "Save changes" : "Publish product"}</button><button type="button" onClick={closeForm} className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50">Cancel</button></div>
                </form>
            </section>}

            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
                    <div><h3 className="font-extrabold">Your listings</h3><p className="mt-1 text-xs text-slate-500">Search and manage products in your store.</p></div>
                    <div className="flex gap-2">
                        <label className="flex min-w-0 items-center gap-2 rounded-lg border border-slate-200 px-3 py-2"><Search size={16} className="shrink-0 text-slate-400" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search this page" aria-label="Search products on this page" className="w-full min-w-0 text-sm outline-none sm:w-40" /></label>
                        <select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)} aria-label="Filter by product type" className="rounded-lg border border-slate-200 bg-white px-2.5 text-sm"><option value="all">All types</option><option value="physical">Physical</option><option value="digital">Digital</option></select>
                    </div>
                </div>
                {loading ? <p className="p-8 text-center text-sm text-slate-500">Loading your product listings…</p> : filteredProducts.length ? <div className="overflow-x-auto">
                    <table className="w-full min-w-[700px] text-left text-sm">
                        <thead className="bg-slate-50 text-xs font-bold uppercase tracking-wide text-slate-500"><tr><th className="px-5 py-3">Product</th><th className="px-4 py-3">Category</th><th className="px-4 py-3">Price</th><th className="px-4 py-3">Stock</th><th className="px-4 py-3">Status</th><th className="px-5 py-3 text-right">Actions</th></tr></thead>
                        <tbody className="divide-y divide-slate-100">{filteredProducts.map((product) => <tr key={product.id} className="transition hover:bg-slate-50/70">
                            <td className="px-5 py-3"><div className="flex items-center gap-3"><img src={product.images[0]?.url} alt="" className="h-11 w-11 rounded-lg bg-slate-100 object-cover" /><div className="min-w-0"><Link to={`/products/${product.slug}`} className="block max-w-56 truncate font-bold text-slate-900 hover:text-blue-700">{product.name}</Link><span className="mt-0.5 block text-xs text-slate-400">{product.type}</span></div></div></td>
                            <td className="px-4 py-3 text-slate-600">{product.category?.name ?? "—"}</td><td className="px-4 py-3 font-semibold">{formatCurrency(product.price, product.currency)}</td><td className="px-4 py-3 text-slate-600">{product.stock}</td><td className="px-4 py-3"><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${product.stock > 0 ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>{product.stock > 0 ? "In stock" : "Out of stock"}</span></td>
                            <td className="px-5 py-3"><div className="flex justify-end gap-1"><button type="button" onClick={() => startEdit(product)} aria-label={`Edit ${product.name}`} className="grid h-9 w-9 place-items-center rounded-lg text-slate-500 hover:bg-blue-50 hover:text-blue-700"><Pencil size={16} /></button><button type="button" onClick={() => void removeProduct(product)} aria-label={`Delete ${product.name}`} className="grid h-9 w-9 place-items-center rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-700"><Trash2 size={16} /></button></div></td>
                        </tr>)}</tbody>
                    </table>
                </div> : <div className="px-5 py-12 text-center"><span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-slate-50 text-slate-400"><Boxes size={22} /></span><h4 className="mt-3 font-bold">{products.length ? "No matching products" : "Your catalog is ready for its first product"}</h4><p className="mt-1 text-sm text-slate-500">{products.length ? "Try a different search or product type." : "Create a listing and it will appear here."}</p>{!products.length && <button type="button" onClick={() => setSearchParams({ new: "1" })} className="mt-4 inline-flex items-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-bold text-white"><Plus size={16} /> Add your first product</button>}</div>}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 text-xs text-slate-500 sm:px-5"><span>Showing {filteredProducts.length} of {total} listings · Search applies to this page</span><div className="flex items-center gap-2"><button type="button" disabled={page <= 1 || loading} onClick={() => { setLoading(true); setPage((current) => current - 1); }} className="rounded-lg border border-slate-200 px-3 py-1.5 font-bold disabled:opacity-40">Previous</button><span>Page {page} of {lastPage}</span><button type="button" disabled={page >= lastPage || loading} onClick={() => { setLoading(true); setPage((current) => current + 1); }} className="rounded-lg border border-slate-200 px-3 py-1.5 font-bold disabled:opacity-40">Next</button></div></div>
            </section>
        </div>
    );
}
