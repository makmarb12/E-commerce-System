import { useState } from "react";
import { LogOut } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/useAuth";
import apiClient from "../../types/api/client";

export default function LogoutButton() {
    const { setUser } = useAuth();
    const navigate = useNavigate();
    const [submitting, setSubmitting] = useState(false);

    const logout = async () => {
        if (!window.confirm("Sign out of your ShopLink account?")) return;
        setSubmitting(true);
        let warning: string | null = null;
        try {
            await apiClient.post("/auth/logout");
        } catch (requestError: unknown) {
            console.error("Could not revoke the ShopLink session.", requestError);
            warning = "The server could not revoke this token. This device has signed out; contact support if the issue persists.";
        } finally {
            localStorage.removeItem("shoplink_access_token");
            setUser(null);
            navigate("/", { replace: true, state: warning ? { logoutWarning: warning } : null });
            setSubmitting(false);
        }
    };

    return <div className="rounded-2xl border border-rose-100 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4"><div><h2 className="font-extrabold text-slate-950">Sign out</h2><p className="mt-1 text-sm text-slate-500">End your ShopLink session on this device.</p></div><button type="button" disabled={submitting} onClick={() => void logout()} className="inline-flex items-center gap-2 rounded-xl border border-rose-200 px-4 py-2.5 text-sm font-bold text-rose-700 transition hover:bg-rose-50 disabled:opacity-60"><LogOut size={16} />Sign out</button></div>
    </div>;
}
