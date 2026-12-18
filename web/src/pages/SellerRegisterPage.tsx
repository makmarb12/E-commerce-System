import { useState } from "react";
import type { FormEvent } from "react";
import axios from "axios";
import { ArrowRight, BadgeCheck, Store, UsersRound } from "lucide-react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import apiClient from "../types/api/client";

export default function SellerRegisterPage() {
    const { user, loading, setUser } = useAuth();
    const navigate = useNavigate();
    const [error, setError] = useState("");
    const [submitting, setSubmitting] = useState(false);

    if (loading) return <main className="page-shell py-24 text-center text-slate-500">Loading account…</main>;
    if (!user) {
        return <main className="page-shell grid min-h-[65vh] items-center gap-8 py-12 md:grid-cols-2 md:gap-14">
            <section><p className="eyebrow">Sell on ShopLink</p><h1 className="mt-2 font-[Manrope] text-4xl font-extrabold tracking-[-.05em] text-slate-950">Turn your good thing into someone’s new favorite.</h1><p className="mt-4 max-w-lg text-sm leading-7 text-slate-600">Open a seller account, create your shop profile, and start listing products in the ShopLink marketplace.</p><div className="mt-7 grid gap-3 sm:grid-cols-2"><div className="rounded-2xl border border-slate-200 p-4"><Store size={20} className="text-blue-700" /><p className="mt-3 font-bold">Your own storefront</p><p className="mt-1 text-xs leading-5 text-slate-500">Give your products a home in the marketplace.</p></div><div className="rounded-2xl border border-slate-200 p-4"><UsersRound size={20} className="text-violet-700" /><p className="mt-3 font-bold">Real customers</p><p className="mt-1 text-xs leading-5 text-slate-500">Help shoppers discover your independent shop.</p></div></div></section>
            <div className="rounded-[26px] bg-[#f2f5ff] p-6 text-center sm:p-10"><span className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-white text-blue-700 shadow-sm"><Store size={28} /></span><h2 className="mt-5 text-2xl font-extrabold">Start with an account</h2><p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-slate-600">Sign in or create a customer account first. We’ll bring you back here to finish setting up your shop.</p><div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row"><Link to="/login?redirect=%2Fseller%2Fregister" className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-3 text-sm font-bold text-white hover:bg-blue-800">Sign in <ArrowRight size={16} /></Link><Link to="/register?redirect=%2Fseller%2Fregister" className="rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-800 hover:border-blue-200">Create account</Link></div></div>
        </main>;
    }
    if (user.role === "seller") return <Navigate to="/seller/dashboard" replace />;

    const submit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setError("");
        setSubmitting(true);
        const formData = new FormData(event.currentTarget);
        try {
            const response = await apiClient.post<{ data: typeof user }>("/auth/seller", { store_name: String(formData.get("store_name")).trim(), phone: String(formData.get("phone")).trim() });
            setUser(response.data.data);
            navigate("/seller/dashboard", { replace: true });
        } catch (requestError: unknown) {
            console.error("Could not register the ShopLink seller account.", requestError);
            if (axios.isAxiosError<{ message?: string; errors?: Record<string, string[]> }>(requestError)) {
                setError(Object.values(requestError.response?.data.errors ?? {})[0]?.[0] ?? requestError.response?.data.message ?? "Seller registration failed.");
            } else {
                setError("Seller registration failed. Please try again.");
            }
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <main className="page-shell grid min-h-[70vh] items-center gap-8 py-10 md:grid-cols-[.9fr_1.1fr] md:gap-14 md:py-14">
            <section><p className="eyebrow">Seller onboarding</p><h1 className="mt-2 font-[Manrope] text-4xl font-extrabold tracking-[-.05em] text-slate-950">Set up your ShopLink store.</h1><p className="mt-4 max-w-lg text-sm leading-7 text-slate-600">Add your shop name and a contact number. You can start creating your product listings right after registration.</p><div className="mt-7 flex items-center gap-3 rounded-2xl bg-emerald-50 p-4"><span className="grid h-10 w-10 place-items-center rounded-xl bg-white text-emerald-700"><BadgeCheck size={20} /></span><div><strong className="block text-sm">You’re signed in as {user.name}</strong><span className="mt-1 block text-xs text-slate-600">{user.email}</span></div></div></section>
            <form onSubmit={submit} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_12px_42px_rgba(23,32,51,.06)] sm:p-7">
                <h2 className="text-xl font-extrabold">Create your seller profile</h2><p className="mt-1 text-sm text-slate-500">A couple of details to get your shop ready.</p>
                <label className="mt-6 block text-sm font-bold text-slate-700">Store name<input required name="store_name" maxLength={120} className="field-control mt-2 font-normal" placeholder="How customers will find you" /></label>
                <label className="mt-5 block text-sm font-bold text-slate-700">Contact phone<input required name="phone" type="tel" maxLength={30} autoComplete="tel" className="field-control mt-2 font-normal" placeholder="Your business contact number" /></label>
                {error && <p role="alert" className="mt-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
                <button disabled={submitting} className="mt-6 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-3 text-sm font-extrabold text-white hover:bg-blue-800 disabled:opacity-60">{submitting ? "Registering…" : "Create seller account"} <ArrowRight size={17} /></button>
                <p className="mt-4 text-center text-xs text-slate-400">Your existing customer account will become a seller account.</p>
            </form>
        </main>
    );
}
