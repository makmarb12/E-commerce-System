import { useState } from "react";
import type { FormEvent } from "react";
import axios from "axios";
import { KeyRound } from "lucide-react";
import apiClient from "../../types/api/client";

export default function PasswordChangeForm() {
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [submitting, setSubmitting] = useState(false);

    const submit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setError("");
        setSuccess("");
        const form = event.currentTarget;
        const values = new FormData(form);
        const password = String(values.get("password"));
        if (password !== String(values.get("password_confirmation"))) {
            setError("The new password and confirmation do not match.");
            return;
        }

        setSubmitting(true);
        try {
            await apiClient.put("/auth/change-password", {
                current_password: String(values.get("current_password")),
                password,
                password_confirmation: String(values.get("password_confirmation")),
            });
            form.reset();
            setSuccess("Your password has been updated. Other active sessions were signed out.");
        } catch (requestError: unknown) {
            console.error("Could not change the ShopLink account password.", requestError);
            if (axios.isAxiosError<{ message?: string; errors?: Record<string, string[]> }>(requestError)) {
                setError(Object.values(requestError.response?.data.errors ?? {})[0]?.[0] ?? requestError.response?.data.message ?? "Password could not be changed.");
            } else {
                setError("Password could not be changed. Please try again.");
            }
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
            <div className="flex items-start gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-violet-50 text-violet-700"><KeyRound size={19} /></span><div><h2 className="font-extrabold text-slate-950">Change password</h2><p className="mt-1 text-sm text-slate-500">Choose a strong password you don't use elsewhere.</p></div></div>
            <form onSubmit={submit} className="mt-5 grid gap-4 sm:grid-cols-2">
                <label className="text-sm font-semibold text-slate-700 sm:col-span-2">Current password<input required name="current_password" type="password" autoComplete="current-password" className="field-control mt-2 font-normal" /></label>
                <label className="text-sm font-semibold text-slate-700">New password<input required name="password" type="password" minLength={8} autoComplete="new-password" className="field-control mt-2 font-normal" /></label>
                <label className="text-sm font-semibold text-slate-700">Confirm new password<input required name="password_confirmation" type="password" minLength={8} autoComplete="new-password" className="field-control mt-2 font-normal" /></label>
                {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800 sm:col-span-2">{error}</p>}
                {success && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800 sm:col-span-2">{success}</p>}
                <div className="sm:col-span-2"><button disabled={submitting} className="rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-blue-800 disabled:opacity-60">{submitting ? "Updating…" : "Update password"}</button></div>
            </form>
        </section>
    );
}
