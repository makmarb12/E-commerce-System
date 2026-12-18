import { Link } from "react-router-dom";
import { ArrowRight, LockKeyhole, Minus, Plus, ShoppingBag, Trash2, Truck } from "lucide-react";
import { useCart } from "../context/useCart";
import { formatCurrency } from "../utils/formatCurrency";

export default function CartPage() {
    const { lines, subtotals, setQuantity, removeItem } = useCart();
    const currencyTotals = Object.entries(subtotals);
    if (!lines.length) return (
        <main className="page-shell flex min-h-[58vh] flex-col items-center justify-center py-16 text-center">
            <span className="grid h-20 w-20 place-items-center rounded-[26px] bg-blue-50 text-blue-700"><ShoppingBag size={34} /></span>
            <p className="eyebrow mt-6">Your shopping bag</p><h1 className="mt-2 font-[Manrope] text-3xl font-extrabold tracking-tight text-slate-950">Your cart is waiting for a good find.</h1>
            <p className="mt-2 max-w-md text-sm leading-6 text-slate-500">Discover products from independent shops and add something you love.</p>
            <Link to="/products" className="mt-6 inline-flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-3 text-sm font-bold text-white hover:bg-blue-800">Explore the marketplace <ArrowRight size={17} /></Link>
        </main>
    );

    return (
        <main className="page-shell py-9 sm:py-12">
            <p className="eyebrow">Almost yours</p><h1 className="mt-1 font-[Manrope] text-3xl font-extrabold tracking-[-.05em] text-slate-950 sm:text-4xl">Your shopping bag</h1><p className="mt-2 text-sm text-slate-500">{lines.reduce((count, line) => count + line.quantity, 0)} items · Ready when you are</p>
            <div className="mt-7 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_350px]">
                <section aria-label="Cart items" className="space-y-3">
                    {lines.map(({ product, quantity }) => <article key={product.id} className="flex gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 sm:gap-5 sm:p-5">
                        <Link to={`/products/${product.slug}`} className="h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-slate-100 sm:h-32 sm:w-32">{product.images[0]?.url ? <img src={product.images[0].url} alt={product.images[0].alt || product.name} className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center text-xs text-slate-400">No image</div>}</Link>
                        <div className="flex min-w-0 flex-1 flex-col justify-between gap-3 sm:flex-row sm:items-center">
                            <div className="min-w-0"><p className="text-[10px] font-bold uppercase tracking-wider text-blue-700">{product.category?.name ?? "ShopLink"}</p><Link to={`/products/${product.slug}`} className="mt-1 block line-clamp-2 font-bold leading-5 text-slate-900 hover:text-blue-700">{product.name}</Link><p className="mt-1 text-xs text-slate-500">{formatCurrency(product.price, product.currency)} each</p>
                                <div className="mt-3 inline-flex items-center rounded-lg border border-slate-200"><button type="button" aria-label={`Decrease ${product.name} quantity`} disabled={quantity <= 1} onClick={() => setQuantity(product.id, quantity - 1)} className="grid h-8 w-8 place-items-center text-slate-600 disabled:opacity-40"><Minus size={13} /></button><span className="min-w-8 text-center text-xs font-bold">{quantity}</span><button type="button" aria-label={`Increase ${product.name} quantity`} disabled={quantity >= product.stock} onClick={() => setQuantity(product.id, quantity + 1)} className="grid h-8 w-8 place-items-center text-slate-600 disabled:opacity-40"><Plus size={13} /></button></div>
                            </div>
                            <div className="flex items-center justify-between gap-3 sm:flex-col sm:items-end"><strong className="text-sm">{formatCurrency(product.price * quantity, product.currency)}</strong><button type="button" onClick={() => removeItem(product.id)} aria-label={`Remove ${product.name}`} className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 transition hover:text-rose-700"><Trash2 size={14} /><span className="sm:hidden">Remove</span></button></div>
                        </div>
                    </article>)}
                    <Link to="/products" className="inline-flex items-center gap-1.5 px-1 pt-2 text-sm font-bold text-blue-700 hover:text-blue-900"><ArrowRight size={15} className="rotate-180" /> Continue shopping</Link>
                </section>
                <aside className="sticky top-28 h-fit rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
                    <h2 className="text-lg font-extrabold">Order summary</h2>
                    <div className="mt-5 space-y-2 text-sm text-slate-500"><div className="flex justify-between"><span>Subtotal</span>{currencyTotals.length === 1 && <span className="font-semibold text-slate-800">{formatCurrency(currencyTotals[0][1], currencyTotals[0][0])}</span>}</div>{currencyTotals.length > 1 && currencyTotals.map(([currency, amount]) => <div key={currency} className="flex justify-between"><span>{currency}</span><span className="font-semibold text-slate-800">{formatCurrency(amount, currency)}</span></div>)}</div>
                    <div className="mt-3 flex justify-between gap-3 text-sm text-slate-500"><span>Delivery</span><span className="text-right">Calculated at checkout</span></div>
                    <div className="mt-5 border-t border-slate-200 pt-5"><div className="flex justify-between font-extrabold"><span>Items total</span>{currencyTotals.length === 1 && <span>{formatCurrency(currencyTotals[0][1], currencyTotals[0][0])}</span>}</div>{currencyTotals.length > 1 && currencyTotals.map(([currency, amount]) => <p key={currency} className="mt-2 flex justify-between text-sm font-bold"><span>{currency}</span><span>{formatCurrency(amount, currency)}</span></p>)}<p className="mt-2 text-xs leading-5 text-slate-500">Delivery charges are shown after you select an address at checkout.</p>{currencyTotals.length > 1 && <p className="mt-3 rounded-lg bg-amber-50 p-3 text-xs leading-5 text-amber-900">Orders must use one currency. Remove items in other currencies before checkout.</p>}</div>
                    <Link to="/checkout" className="mt-6 flex min-h-12 items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-3 text-sm font-bold text-white transition hover:bg-blue-800">Continue to checkout <ArrowRight size={17} /></Link>
                    <div className="mt-4 grid grid-cols-2 gap-2 text-[10px] font-semibold text-slate-500"><span className="flex items-center justify-center gap-1 rounded-lg bg-slate-50 p-2"><LockKeyhole size={13} className="text-blue-700" /> Secure checkout</span><span className="flex items-center justify-center gap-1 rounded-lg bg-slate-50 p-2"><Truck size={14} className="text-emerald-700" /> Delivery details</span></div>
                </aside>
            </div>
        </main>
    );
}
