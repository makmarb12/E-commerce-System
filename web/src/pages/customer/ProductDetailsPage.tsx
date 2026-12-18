import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Check, ShieldCheck, ShoppingCart, Star, Truck } from "lucide-react";
import { useCart } from "../../context/useCart";
import { fetchProduct } from "../../services/productService";
import type { Product } from "../../types/product";
import { formatCurrency } from "../../utils/formatCurrency";

export default function ProductDetailsPage() {
    const { slug } = useParams();
    const { addItem, lines } = useCart();
    const navigate = useNavigate();
    const [result, setResult] = useState<{ slug: string; product: Product | null; error: string } | null>(null);
    const [selectedImage, setSelectedImage] = useState(0);
    const [cartNotice, setCartNotice] = useState("");

    useEffect(() => {
        let active = true;
        if (!slug) return;
        fetchProduct(slug).then((product) => {
            if (active) setResult({ slug, product, error: "" });
        }).catch((requestError: unknown) => {
            console.error("Could not load the requested ShopLink product.", requestError);
            if (active) setResult({ slug, product: null, error: "We couldn't load this product. Please try again." });
        });
        return () => { active = false; };
    }, [slug]);

    const currentResult = result?.slug === slug ? result : null;
    if (slug && !currentResult) return <main className="page-shell py-28 text-center text-slate-500" role="status">Loading product…</main>;
    const product = currentResult?.product ?? null;
    if (!product) {
        return <main className="page-shell py-24 text-center"><h1 className="text-3xl font-extrabold">{currentResult?.error ? "Unable to load product" : "Product not found"}</h1><p className="mt-3 text-slate-500">{currentResult?.error || "This product may no longer be available."}</p><Link to="/products" className="mt-6 inline-flex rounded-xl bg-blue-700 px-5 py-3 font-bold text-white">Back to marketplace</Link></main>;
    }

    const images = product.images.length ? product.images : [{ id: 0, url: "", alt: product.name }];
    const activeImageIndex = Math.min(selectedImage, images.length - 1);
    const currencyConflict = lines.some((line) => line.product.currency !== product.currency);
    const addAndOpenCart = () => {
        if (addItem(product)) navigate("/cart");
        else setCartNotice(`Your cart contains a different currency. Finish or clear that cart before adding ${product.currency} items.`);
    };

    return (
        <main className="page-shell py-8 sm:py-12">
            <Link to="/products" className="inline-flex items-center gap-2 text-sm font-bold text-slate-500 transition hover:text-blue-700"><ArrowLeft size={16} /> Back to marketplace</Link>
            <div className="mt-6 grid gap-8 lg:grid-cols-[1.05fr_.95fr] lg:gap-14">
                <section aria-label="Product images">
                    <div className="overflow-hidden rounded-[26px] bg-slate-100">
                        {images[activeImageIndex]?.url ? <img src={images[activeImageIndex].url} alt={images[activeImageIndex].alt || product.name} className="aspect-square w-full object-cover" /> : <div className="grid aspect-square place-items-center text-slate-400">Product image unavailable</div>}
                    </div>
                    {images.length > 1 && <div className="mt-3 flex gap-3 overflow-x-auto pb-2">{images.map((image, index) => <button key={image.id} type="button" onClick={() => setSelectedImage(index)} aria-label={`View product image ${index + 1}`} aria-pressed={activeImageIndex === index} className={`h-20 w-20 shrink-0 overflow-hidden rounded-xl border-2 ${activeImageIndex === index ? "border-blue-700" : "border-transparent"}`}><img src={image.url} alt="" className="h-full w-full object-cover" /></button>)}</div>}
                </section>
                <section className="py-1 sm:py-3">
                    <p className="eyebrow">{product.category?.name ?? (product.type === "digital" ? "Digital product" : "ShopLink marketplace")}</p>
                    <h1 className="mt-2 font-[Manrope] text-3xl font-extrabold leading-tight tracking-[-.045em] text-slate-950 sm:text-4xl">{product.name}</h1>
                    <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="inline-flex items-center gap-1.5 text-amber-500"><Star size={16} fill="currentColor" /><strong className="text-sm text-slate-900">{product.rating.toFixed(1)}</strong></span>
                        <span className="text-sm text-slate-400">·</span><span className="text-sm text-slate-500">{product.reviewsCount} reviews</span>
                        {product.sellerName && <><span className="text-sm text-slate-400">·</span><span className="text-sm text-slate-500">Sold by <strong className="text-slate-700">{product.sellerName}</strong></span></>}
                    </div>
                    <div className="mt-6 flex flex-wrap items-end gap-3"><p className="text-3xl font-extrabold tracking-tight text-slate-950">{formatCurrency(product.price, product.currency)}</p>{product.oldPrice && product.oldPrice > product.price && <><del className="pb-1 text-slate-400">{formatCurrency(product.oldPrice, product.currency)}</del><span className="mb-1 rounded-full bg-rose-50 px-2.5 py-1 text-xs font-bold text-rose-700">Special price</span></>}</div>
                    <p className="mt-6 whitespace-pre-line text-sm leading-7 text-slate-600 sm:text-base">{product.description}</p>
                    <div className="mt-5 flex items-center gap-2 text-sm">
                        <span className={`h-2 w-2 rounded-full ${product.stock > 0 ? "bg-emerald-500" : "bg-rose-500"}`} />
                        {product.type === "digital" ? <span className="font-semibold text-emerald-700">Available digitally</span> : product.stock > 0 ? <span className="font-semibold text-emerald-700">{product.stock} in stock</span> : <span className="font-semibold text-rose-700">Currently out of stock</span>}
                    </div>
                    <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                        <button type="button" onClick={() => setCartNotice(addItem(product) ? "Added to cart." : `Your cart contains a different currency. Finish or clear that cart before adding ${product.currency} items.`)} disabled={product.stock < 1 || currencyConflict} className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-3 text-sm font-bold text-white transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50"><ShoppingCart size={18} /> Add to cart</button>
                        <button type="button" onClick={addAndOpenCart} disabled={product.stock < 1 || currencyConflict} className="inline-flex min-h-12 flex-1 items-center justify-center rounded-xl border border-slate-200 px-5 py-3 text-sm font-bold text-slate-800 transition hover:border-blue-200 hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-50">Buy now</button>
                    </div>
                    {(currencyConflict || cartNotice) && <p role="status" className="mt-3 text-sm text-rose-700">{currencyConflict ? "Your cart currently contains a different currency. Remove those items before adding this product." : cartNotice}</p>}
                    <div className="mt-7 grid gap-3 sm:grid-cols-2">
                        <div className="flex items-start gap-3 rounded-xl bg-slate-50 p-4"><span className="text-blue-700"><ShieldCheck size={18} /></span><div><strong className="block text-xs">Secure checkout</strong><span className="mt-1 block text-xs leading-5 text-slate-500">Your order is placed over a protected connection.</span></div></div>
                        <div className="flex items-start gap-3 rounded-xl bg-slate-50 p-4"><span className="text-emerald-700"><Truck size={18} /></span><div><strong className="block text-xs">Delivery details</strong><span className="mt-1 block text-xs leading-5 text-slate-500">Confirm your delivery address at checkout.</span></div></div>
                    </div>
                    <div className="mt-6 flex items-center gap-2 border-t border-slate-100 pt-5 text-xs text-slate-500"><Check size={15} className="text-emerald-600" /> Only available items can be added to your cart.</div>
                </section>
            </div>
        </main>
    );
}
