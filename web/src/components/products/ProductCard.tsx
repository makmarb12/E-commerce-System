import { useState } from "react";
import { Link } from "react-router-dom";
import { Heart, ShoppingCart, Star } from "lucide-react";
import { useCart } from "../../context/useCart";
import { useFavorites } from "../../context/useFavorites";
import type { Product } from "../../types/product";
import { formatCurrency } from "../../utils/formatCurrency";

export default function ProductCard({ product }: { product: Product }) {
    const { addItem, lines } = useCart();
    const { toggleFavorite, isFavorite } = useFavorites();
    const [cartNotice, setCartNotice] = useState("");
    const currencyConflict = lines.some((line) => line.product.currency !== product.currency);
    const categoryName = product.category?.name ?? "Marketplace";

    return (
        <article className="group relative overflow-hidden rounded-2xl border border-slate-200 bg-white transition duration-200 hover:-translate-y-1 hover:border-slate-300 hover:shadow-xl hover:shadow-slate-900/[.07]">
            <Link to={`/products/${product.slug}`} className="block">
                <div className="relative aspect-[4/4.2] overflow-hidden bg-slate-100">
                    {product.images[0]?.url ? <img src={product.images[0].url} alt={product.images[0].alt || product.name} className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]" loading="lazy" />
                        : <div className="grid h-full place-items-center text-sm text-slate-400">Image coming soon</div>}
                    {product.oldPrice && product.oldPrice > product.price && <span className="absolute left-3 top-3 rounded-full bg-rose-600 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide text-white">Special price</span>}
                    {product.type === "digital" && <span className="absolute right-3 top-14 rounded-full bg-white/95 px-2.5 py-1 text-[10px] font-bold text-violet-700 shadow-sm">Digital</span>}
                </div>
            </Link>
            <button type="button" onClick={() => toggleFavorite(product)} aria-label={isFavorite(product.id) ? `Remove ${product.name} from saved products` : `Save ${product.name}`} aria-pressed={isFavorite(product.id)} className={`absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-white/95 shadow-sm transition hover:scale-105 ${isFavorite(product.id) ? "text-rose-600" : "text-slate-500 hover:text-rose-600"}`}>
                <Heart size={17} fill={isFavorite(product.id) ? "currentColor" : "none"} />
            </button>
            <div className="p-3.5 sm:p-4">
                <p className="truncate text-[11px] font-bold uppercase tracking-[.08em] text-blue-700">{categoryName}</p>
                <Link to={`/products/${product.slug}`} className="mt-1.5 block min-h-11 text-sm font-bold leading-5 text-slate-900 transition hover:text-blue-700 sm:text-[.95rem]">{product.name}</Link>
                {product.sellerName && <p className="mt-1 truncate text-xs text-slate-500">Sold by {product.sellerName}</p>}
                <div className="mt-2 flex items-center gap-1.5 text-amber-500">
                    <Star size={14} fill="currentColor" />
                    <span className="text-xs font-bold text-slate-800">{product.rating.toFixed(1)}</span>
                    <span className="text-xs text-slate-400">({product.reviewsCount})</span>
                </div>
                <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-slate-100 pt-3.5">
                    <div className="min-w-0">
                        <p className="truncate text-sm font-extrabold text-slate-950 sm:text-base">{formatCurrency(product.price, product.currency)}</p>
                        {product.oldPrice && product.oldPrice > product.price && <del className="text-xs text-slate-400">{formatCurrency(product.oldPrice, product.currency)}</del>}
                    </div>
                    <button type="button" onClick={() => setCartNotice(addItem(product) ? "Added to cart." : `Your cart contains a different currency. Finish or clear that cart before adding ${product.currency} items.`)} disabled={product.stock < 1 || currencyConflict} aria-label={`Add ${product.name} to cart`} title={currencyConflict ? "Cart items must use one currency." : undefined} className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-blue-700 text-white transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50">
                        <ShoppingCart size={17} />
                    </button>
                </div>
                {currencyConflict ? <p role="status" className="mt-2 text-[10px] text-rose-700">Cart currency differs; remove those items first.</p>
                    : cartNotice && <p role="status" className={`mt-2 text-[10px] ${cartNotice.startsWith("Added") ? "text-emerald-700" : "text-rose-700"}`}>{cartNotice}</p>}
            </div>
        </article>
    );
}
