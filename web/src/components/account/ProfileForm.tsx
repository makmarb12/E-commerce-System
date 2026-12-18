import { useEffect, useMemo, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import axios from "axios";
import { Camera, CircleUserRound, Store } from "lucide-react";
import { useAuth } from "../../context/useAuth";
import type { ShopLinkUser } from "../../context/AuthState";
import apiClient from "../../types/api/client";

interface ProfileResponse {
    data: ShopLinkUser;
    emailVerificationRequired?: boolean;
}

export default function ProfileForm({ isSeller }: { isSeller: boolean }) {
    const { user, setUser } = useAuth();
    const [name, setName] = useState(user?.name ?? "");
    const [email, setEmail] = useState(user?.email ?? "");
    const [phone, setPhone] = useState(user?.phone ?? "");
    const [storeName, setStoreName] = useState(user?.storeName ?? "");
    const [storeDescription, setStoreDescription] = useState(user?.storeDescription ?? "");
    const [storeLocation, setStoreLocation] = useState(user?.storeLocation ?? "");
    const [avatar, setAvatar] = useState<File | null>(null);
    const [storeLogo, setStoreLogo] = useState<File | null>(null);
    const avatarPreview = useMemo(() => avatar ? URL.createObjectURL(avatar) : null, [avatar]);
    const logoPreview = useMemo(() => storeLogo ? URL.createObjectURL(storeLogo) : null, [storeLogo]);
    const [submitting, setSubmitting] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    useEffect(() => () => {
        if (avatarPreview) URL.revokeObjectURL(avatarPreview);
        if (logoPreview) URL.revokeObjectURL(logoPreview);
    }, [avatarPreview, logoPreview]);

    const imageChanged = (event: ChangeEvent<HTMLInputElement>, kind: "avatar" | "logo") => {
        const file = event.target.files?.[0] ?? null;
        if (file && (!file.type.startsWith("image/") || file.size > 5 * 1024 * 1024)) {
            setError("Choose an image under 5 MB.");
            event.target.value = "";
            return;
        }
        setError("");
        if (kind === "avatar") setAvatar(file);
        else setStoreLogo(file);
    };

    const submit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setSubmitting(true);
        setError("");
        setSuccess("");
        try {
            const response = await apiClient.put<ProfileResponse>("/profile", {
                name: name.trim(),
                email: email.trim(),
                phone: phone.trim() || null,
                ...(isSeller ? {
                    store_name: storeName.trim(),
                    store_description: storeDescription.trim() || null,
                    store_location: storeLocation.trim() || null,
                } : {}),
            });
            setUser(response.data.data);
            setSuccess(response.data.emailVerificationRequired
                ? "Profile saved. Your new email address is not verified yet."
                : "Your profile changes have been saved.");
        } catch (requestError: unknown) {
            console.error("Could not save the ShopLink profile.", requestError);
            if (axios.isAxiosError<{ message?: string; errors?: Record<string, string[]> }>(requestError)) {
                setError(Object.values(requestError.response?.data.errors ?? {})[0]?.[0] ?? requestError.response?.data.message ?? "Profile changes couldn't be saved.");
            } else {
                setError("Profile changes couldn't be saved. Please try again.");
            }
        } finally {
            setSubmitting(false);
        }
    };

    const uploadImages = async () => {
        if (!avatar && !storeLogo) {
            setError("Choose an image before uploading.");
            return;
        }
        const formData = new FormData();
        if (avatar) formData.append("avatar", avatar);
        if (storeLogo) formData.append("store_logo", storeLogo);
        setUploading(true);
        setError("");
        setSuccess("");
        try {
            const response = await apiClient.post<ProfileResponse>("/profile/avatar", formData, {
                headers: { "Content-Type": "multipart/form-data" },
            });
            setUser(response.data.data);
            setAvatar(null);
            setStoreLogo(null);
            setSuccess("Your image has been uploaded.");
        } catch (requestError: unknown) {
            console.error("Could not upload the ShopLink profile image.", requestError);
            if (axios.isAxiosError<{ message?: string; errors?: Record<string, string[]> }>(requestError)) {
                setError(Object.values(requestError.response?.data.errors ?? {})[0]?.[0] ?? requestError.response?.data.message ?? "Image upload failed.");
            } else {
                setError("Image upload failed. Please try again.");
            }
        } finally {
            setUploading(false);
        }
    };

    if (!user) return null;

    return (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
            <div className="flex items-start gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-700"><CircleUserRound size={19} /></span><div><h2 className="font-extrabold text-slate-950">{isSeller ? "Profile & store details" : "Profile information"}</h2><p className="mt-1 text-sm text-slate-500">Keep your account and contact information up to date.</p></div></div>
            {(error || success) && <p role={error ? "alert" : "status"} className={`mt-4 rounded-lg p-3 text-sm ${error ? "bg-rose-50 text-rose-800" : "bg-emerald-50 text-emerald-800"}`}>{error || success}</p>}

            <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_250px]">
                <form onSubmit={submit} className="grid content-start gap-4 sm:grid-cols-2">
                    <label className="text-sm font-semibold text-slate-700">Full name<input required value={name} onChange={(event) => setName(event.target.value)} maxLength={120} autoComplete="name" className="field-control mt-2 font-normal" /></label>
                    <label className="text-sm font-semibold text-slate-700">Email address<input required type="email" value={email} onChange={(event) => setEmail(event.target.value)} maxLength={255} autoComplete="email" className="field-control mt-2 font-normal" /><span className="mt-1 block text-[11px] font-normal text-slate-500">{user.emailVerified ? "Verified email" : "Email not verified"}</span></label>
                    <label className="text-sm font-semibold text-slate-700">Phone number<input type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} maxLength={30} autoComplete="tel" className="field-control mt-2 font-normal" /></label>
                    {isSeller && <label className="text-sm font-semibold text-slate-700">Store name<input required value={storeName} onChange={(event) => setStoreName(event.target.value)} maxLength={120} className="field-control mt-2 font-normal" /></label>}
                    {isSeller && <>
                        <label className="text-sm font-semibold text-slate-700 sm:col-span-2">Store description<textarea value={storeDescription} onChange={(event) => setStoreDescription(event.target.value)} maxLength={5000} rows={4} className="field-control mt-2 resize-y font-normal" /></label>
                        <label className="text-sm font-semibold text-slate-700 sm:col-span-2">Store location / address<input value={storeLocation} onChange={(event) => setStoreLocation(event.target.value)} maxLength={255} autoComplete="street-address" className="field-control mt-2 font-normal" /></label>
                    </>}
                    <div className="flex flex-wrap gap-2 sm:col-span-2"><button disabled={submitting} className="rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-blue-800 disabled:opacity-60">{submitting ? "Saving…" : "Save changes"}</button><button type="button" onClick={() => { setName(user.name); setEmail(user.email); setPhone(user.phone ?? ""); setStoreName(user.storeName ?? ""); setStoreDescription(user.storeDescription ?? ""); setStoreLocation(user.storeLocation ?? ""); setAvatar(null); setStoreLogo(null); setError(""); setSuccess(""); }} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-700 transition hover:bg-slate-50">Cancel</button></div>
                </form>

                <div className="space-y-4">
                    <div className="rounded-xl border border-slate-200 p-4">
                        <div className="flex items-center gap-3">
                            {avatarPreview || user.profileImageUrl ? <img src={avatarPreview ?? user.profileImageUrl ?? undefined} alt="Profile" className="h-14 w-14 rounded-full object-cover" /> : <span className="grid h-14 w-14 place-items-center rounded-full bg-blue-50 text-blue-700"><CircleUserRound size={25} /></span>}
                            <div><strong className="block text-sm">Profile photo</strong><span className="text-xs text-slate-500">JPG, PNG or WebP · up to 5 MB</span></div>
                        </div>
                        <label className="mt-4 flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"><Camera size={15} /> Choose photo<input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(event) => imageChanged(event, "avatar")} /></label>
                    </div>
                    {isSeller && <div className="rounded-xl border border-slate-200 p-4">
                        <div className="flex items-center gap-3">
                            {logoPreview || user.storeLogoUrl ? <img src={logoPreview ?? user.storeLogoUrl ?? undefined} alt="Store logo" className="h-14 w-14 rounded-xl object-cover" /> : <span className="grid h-14 w-14 place-items-center rounded-xl bg-violet-50 text-violet-700"><Store size={23} /></span>}
                            <div><strong className="block text-sm">Store logo</strong><span className="text-xs text-slate-500">JPG, PNG or WebP · up to 5 MB</span></div>
                        </div>
                        <label className="mt-4 flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"><Camera size={15} /> Choose logo<input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(event) => imageChanged(event, "logo")} /></label>
                    </div>}
                    {(avatar || storeLogo) && <button type="button" onClick={() => void uploadImages()} disabled={uploading} className="w-full rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-sm font-bold text-blue-800 transition hover:bg-blue-100 disabled:opacity-60">{uploading ? "Uploading…" : "Upload selected image"}</button>}
                </div>
            </div>
        </section>
    );
}
