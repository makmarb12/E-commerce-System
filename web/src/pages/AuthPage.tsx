import { useState } from "react";
import type { FormEvent } from "react";
import axios from "axios";
import { Eye, EyeOff, LockKeyhole, ShoppingBag, Sparkles } from "lucide-react";
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import type { ShopLinkUser } from "../context/AuthState";
import apiClient from "../types/api/client";

const TOKEN_KEY = "shoplink_access_token";

export default function AuthPage() {
    const isRegister = useLocation().pathname === "/register";
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const { user, setUser, loading } = useAuth();
    const [error, setError] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const requestedPath = searchParams.get("redirect");
    const redirectPath = requestedPath?.startsWith("/") && !requestedPath.startsWith("//") ? requestedPath : null;
    const defaultPath = user?.role === "seller" ? "/seller/dashboard" : user?.role === "admin" ? "/admin" : "/account";

    if (loading) return <main className="page-shell py-24 text-center text-slate-500">Checking your account…</main>;
    if (user) return <Navigate to={redirectPath ?? defaultPath} replace />;

    const submit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setError("");
        const formData = new FormData(event.currentTarget);
        const password = String(formData.get("password"));
        if (isRegister && password !== String(formData.get("password_confirmation"))) {
            setError("Your passwords don't match. Please check and try again.");
            return;
        }
        setSubmitting(true);
        const payload: Record<string, string> = { email: String(formData.get("email")).trim(), password };
        if (isRegister) {
            payload.name = String(formData.get("name")).trim();
            payload.password_confirmation = String(formData.get("password_confirmation"));
        }

        try {
            const response = await apiClient.post<{ data: ShopLinkUser; token: string }>(isRegister ? "/auth/register" : "/auth/login", payload);
            localStorage.setItem(TOKEN_KEY, response.data.token);
            setUser(response.data.data);
            const rolePath = response.data.data.role === "seller" ? "/seller/dashboard" : response.data.data.role === "admin" ? "/admin" : "/account";
            navigate(redirectPath ?? rolePath, { replace: true });
        } catch (requestError: unknown) {
            console.error("ShopLink authentication failed.", requestError);
            if (axios.isAxiosError<{ message?: string; errors?: Record<string, string[]> }>(requestError)) {
                const validationMessage = Object.values(requestError.response?.data.errors ?? {})[0]?.[0];
                setError(validationMessage ?? requestError.response?.data.message ?? "We couldn't sign you in. Please try again.");
            } else {
                setError("We couldn't sign you in. Please try again.");
            }
        } finally {
            setSubmitting(false);
        }
    };

    const passwordInput = (name: "password" | "password_confirmation", label: string, autoComplete: string) => (
        <label className="mt-5 block text-sm font-bold text-slate-700">
            {label}
            <span className="relative mt-2 block">
                <LockKeyhole size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input required name={name} type={showPassword ? "text" : "password"} autoComplete={autoComplete} minLength={8} className="field-control pl-10 pr-12 font-normal" />
                <button type="button" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? "Hide password" : "Show password"} className="absolute right-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700">{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button>
            </span>
        </label>
    );

    return (
        <main className="page-shell grid min-h-[72vh] items-center gap-8 py-10 md:grid-cols-2 md:gap-14 md:py-16">
            <section className="relative hidden min-h-[540px] overflow-hidden rounded-[28px] bg-[#162b61] p-10 text-white md:flex md:flex-col md:justify-between lg:p-12">
                <div className="absolute -right-32 -top-32 h-96 w-96 rounded-full border-[48px] border-white/[.06]" />
                <div className="absolute -bottom-28 -left-24 h-80 w-80 rounded-full bg-blue-500/20 blur-2xl" />
                <Link to="/" className="relative flex w-fit items-center gap-2 font-[Manrope] text-xl font-extrabold"><span className="grid h-10 w-10 place-items-center rounded-xl bg-white text-blue-800"><ShoppingBag size={20} /></span>ShopLink</Link>
                <div className="relative max-w-md">
                    <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-xs font-bold text-blue-100"><Sparkles size={14} /> Your next favorite is waiting</span>
                    <h1 className="mt-5 font-[Manrope] text-4xl font-extrabold leading-tight tracking-[-.05em] lg:text-5xl">{isRegister ? "A marketplace worth coming back to." : "Welcome back to the good finds."}</h1>
                    <p className="mt-4 max-w-sm text-sm leading-7 text-blue-100/80">{isRegister ? "Create an account to follow your orders and discover thoughtful products from independent shops." : "Sign in to pick up where you left off and keep every order close at hand."}</p>
                </div>
                <p className="relative text-xs text-blue-100/70">A little more personal. A lot more ShopLink.</p>
            </section>
            <section className="mx-auto w-full max-w-md">
                <div className="mb-7 md:hidden"><Link to="/" className="inline-flex items-center gap-2 font-[Manrope] text-lg font-extrabold"><span className="grid h-9 w-9 place-items-center rounded-xl bg-blue-700 text-white"><ShoppingBag size={18} /></span>ShopLink</Link></div>
                <p className="eyebrow">{isRegister ? "Join ShopLink" : "Your ShopLink account"}</p>
                <h2 className="mt-2 font-[Manrope] text-3xl font-extrabold tracking-[-.05em] text-slate-950">{isRegister ? "Create your account" : "Sign in to ShopLink"}</h2>
                <p className="mt-2 text-sm leading-6 text-slate-500">{isRegister ? "It only takes a moment to get started." : "Your orders and favorite finds are right where you left them."}</p>
                <form onSubmit={submit} className="mt-7 rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_12px_42px_rgba(23,32,51,.06)] sm:p-7">
                    {isRegister && <label className="block text-sm font-bold text-slate-700">Full name<input required name="name" autoComplete="name" maxLength={120} className="field-control mt-2 font-normal" /></label>}
                    <label className="mt-5 block text-sm font-bold text-slate-700">Email address<input required name="email" type="email" autoComplete="email" maxLength={255} className="field-control mt-2 font-normal" /></label>
                    {passwordInput("password", "Password", isRegister ? "new-password" : "current-password")}
                    {isRegister && passwordInput("password_confirmation", "Confirm password", "new-password")}
                    {error && <p role="alert" className="mt-4 rounded-lg bg-rose-50 px-3 py-2.5 text-sm font-medium text-rose-800">{error}</p>}
                    <button disabled={submitting} type="submit" className="mt-6 min-h-12 w-full rounded-xl bg-blue-700 px-5 py-3 text-sm font-extrabold text-white shadow-lg shadow-blue-700/15 transition hover:bg-blue-800 disabled:cursor-wait disabled:opacity-60">{submitting ? "Please wait…" : isRegister ? "Create account" : "Sign in"}</button>
                    <p className="mt-5 text-center text-sm text-slate-500">{isRegister ? "Already have an account?" : "New to ShopLink?"}{" "}<Link to={`${isRegister ? "/login" : "/register"}${requestedPath ? `?redirect=${encodeURIComponent(requestedPath)}` : ""}`} className="font-bold text-blue-700 hover:text-blue-900">{isRegister ? "Sign in" : "Create an account"}</Link></p>
                </form>
                <p className="mt-5 text-center text-xs text-slate-400">Your account is protected with secure token-based authentication.</p>
            </section>
        </main>
    );
}
