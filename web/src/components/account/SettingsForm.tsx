import { useEffect, useState } from "react";
import axios from "axios";
import { Bell, Eye, Mail } from "lucide-react";
import type { AccountPreferences } from "../../types/account";
import apiClient from "../../types/api/client";

interface SettingsResponse {
    data: { preferences: AccountPreferences };
}

const defaultPreferences: AccountPreferences = {
    email_notifications: true,
    order_notifications: true,
    marketing_notifications: false,
    store_visible: true,
    show_contact_information: true,
};

export default function SettingsForm({ isSeller }: { isSeller: boolean }) {
    const [preferences, setPreferences] = useState(defaultPreferences);
    const [loading, setLoading] = useState(true);
    const [settingsLoaded, setSettingsLoaded] = useState(false);
    const [loadError, setLoadError] = useState("");
    const [reload, setReload] = useState(0);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    useEffect(() => {
        let active = true;
        apiClient.get<SettingsResponse>("/settings")
            .then((response) => {
                if (!active) return;
                setPreferences(response.data.data.preferences);
                setSettingsLoaded(true);
                setLoadError("");
            })
            .catch((requestError: unknown) => {
                console.error("Could not load ShopLink account preferences.", requestError);
                if (active) setLoadError("Preferences couldn't be loaded. Please try again.");
            })
            .finally(() => { if (active) setLoading(false); });
        return () => { active = false; };
    }, [reload]);

    const save = async () => {
        setSubmitting(true);
        setError("");
        setSuccess("");
        try {
            const response = await apiClient.put<SettingsResponse>("/settings", { preferences });
            setPreferences(response.data.data.preferences);
            setSuccess("Your preferences have been saved.");
        } catch (requestError: unknown) {
            console.error("Could not save ShopLink account preferences.", requestError);
            if (axios.isAxiosError<{ message?: string; errors?: Record<string, string[]> }>(requestError)) {
                setError(Object.values(requestError.response?.data.errors ?? {})[0]?.[0] ?? requestError.response?.data.message ?? "Preferences couldn't be saved.");
            } else {
                setError("Preferences couldn't be saved. Please try again.");
            }
        } finally {
            setSubmitting(false);
        }
    };

    const preference = (key: keyof AccountPreferences, title: string, description: string, icon: typeof Bell) => {
        const Icon = icon;
        return <label key={key} className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-4 transition hover:border-blue-200">
            <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-slate-50 text-slate-600"><Icon size={17} /></span>
            <span className="min-w-0 flex-1"><strong className="block text-sm text-slate-800">{title}</strong><span className="mt-1 block text-xs leading-5 text-slate-500">{description}</span></span>
            <input type="checkbox" checked={preferences[key]} onChange={(event) => {
                setPreferences((current) => ({ ...current, [key]: event.target.checked }));
                setSuccess("");
            }} className="mt-1 h-4 w-4 accent-blue-700" />
        </label>;
    };

    return (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
            <div className="flex items-start gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-700"><Bell size={19} /></span><div><h2 className="font-extrabold text-slate-950">Account preferences</h2><p className="mt-1 text-sm text-slate-500">Choose the updates and account options you want.</p></div></div>
            {error && <p role="alert" className="mt-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
            {loading ? <p className="py-8 text-center text-sm text-slate-500">Loading preferences…</p> : <div className="mt-5 grid gap-3 sm:grid-cols-2">
                {preference("email_notifications", "Email notifications", "Receive account updates by email.", Mail)}
                {preference("order_notifications", "Order updates", "Get notified when order details change.", Bell)}
                {preference("marketing_notifications", "Product news", "Occasional ShopLink news and new discoveries.", Mail)}
                {isSeller && preference("store_visible", "Store visibility", "Allow shoppers to discover your seller profile.", Eye)}
                {isSeller && preference("show_contact_information", "Show store contact", "Display your public store contact details.", Eye)}
            </div>}
            <div className="mt-5 flex flex-wrap items-center gap-3">
                    <button type="button" onClick={() => void save()} disabled={loading || !settingsLoaded || submitting} className="rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-blue-800 disabled:opacity-60">{submitting ? "Saving…" : "Save preferences"}</button>
                {success && <p role="status" className="text-sm font-medium text-emerald-700">{success}</p>}
            </div>
                {loadError && <p role="alert" className="mt-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{loadError} <button type="button" onClick={() => { setLoading(true); setReload((current) => current + 1); }} className="ml-1 font-bold underline">Try again</button></p>}
        </section>
    );
}
