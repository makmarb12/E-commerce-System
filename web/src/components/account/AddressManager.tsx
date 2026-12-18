import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import axios from "axios";
import { Check, MapPin, Pencil, Plus, Star, Trash2, X } from "lucide-react";
import type { SavedAddress } from "../../types/account";
import apiClient from "../../types/api/client";

interface AddressesResponse {
    data: SavedAddress[];
}

const blankAddress = {
    recipient_name: "",
    phone: "",
    city: "",
    region: "",
    country: "Ethiopia",
    street: "",
    postal_code: "",
    additional_details: "",
    is_default: false,
};

type AddressFormValues = typeof blankAddress;
type AddressTextField = Exclude<keyof AddressFormValues, "is_default">;

export default function AddressManager() {
    const [addresses, setAddresses] = useState<SavedAddress[]>([]);
    const [form, setForm] = useState<AddressFormValues>(blankAddress);
    const [editingId, setEditingId] = useState<number | null>(null);
    const [showForm, setShowForm] = useState(false);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    useEffect(() => {
        let active = true;
        apiClient.get<AddressesResponse>("/addresses")
            .then((response) => { if (active) setAddresses(response.data.data); })
            .catch((requestError: unknown) => {
                console.error("Could not load ShopLink addresses.", requestError);
                if (active) setError("Saved addresses couldn't be loaded.");
            })
            .finally(() => { if (active) setLoading(false); });
        return () => { active = false; };
    }, []);

    const startCreate = () => {
        setEditingId(null);
        setForm({ ...blankAddress, is_default: addresses.length === 0 });
        setShowForm(true);
        setError("");
        setSuccess("");
    };

    const startEdit = (address: SavedAddress) => {
        setEditingId(address.id);
        setForm({
            recipient_name: address.recipient_name,
            phone: address.phone,
            city: address.city,
            region: address.region,
            country: address.country,
            street: address.street,
            postal_code: address.postal_code ?? "",
            additional_details: address.additional_details ?? "",
            is_default: address.is_default,
        });
        setShowForm(true);
        setError("");
        setSuccess("");
    };

    const closeForm = () => {
        setShowForm(false);
        setEditingId(null);
        setForm(blankAddress);
        setError("");
    };

    const submit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setSubmitting(true);
        setError("");
        setSuccess("");
        const payload = {
            ...form,
            recipient_name: form.recipient_name.trim(),
            phone: form.phone.trim(),
            city: form.city.trim(),
            region: form.region.trim(),
            country: form.country.trim(),
            street: form.street.trim(),
            postal_code: form.postal_code.trim() || null,
            additional_details: form.additional_details.trim() || null,
        };
        try {
            const response = editingId
                ? await apiClient.put<{ data: SavedAddress }>(`/addresses/${editingId}`, payload)
                : await apiClient.post<{ data: SavedAddress }>("/addresses", payload);
            setAddresses((current) => {
                const next = editingId
                    ? current.map((address) => address.id === editingId ? response.data.data : address)
                    : [response.data.data, ...current];
                return response.data.data.is_default
                    ? next.map((address) => ({ ...address, is_default: address.id === response.data.data.id }))
                    : next;
            });
            closeForm();
            setSuccess(editingId ? "Address updated." : "Address added.");
        } catch (requestError: unknown) {
            console.error("Could not save the ShopLink address.", requestError);
            if (axios.isAxiosError<{ message?: string; errors?: Record<string, string[]> }>(requestError)) {
                setError(Object.values(requestError.response?.data.errors ?? {})[0]?.[0] ?? requestError.response?.data.message ?? "Address couldn't be saved.");
            } else {
                setError("Address couldn't be saved. Please try again.");
            }
        } finally {
            setSubmitting(false);
        }
    };

    const removeAddress = async (address: SavedAddress) => {
        if (!window.confirm(`Delete the delivery address for ${address.recipient_name}?`)) return;
        setError("");
        setSuccess("");
        try {
            await apiClient.delete(`/addresses/${address.id}`);
            const remaining = addresses.filter((item) => item.id !== address.id);
            setAddresses(address.is_default && remaining.length
                ? remaining.map((item, index) => ({ ...item, is_default: index === 0 }))
                : remaining);
            setSuccess("Address deleted.");
        } catch (requestError: unknown) {
            console.error("Could not delete the ShopLink address.", requestError);
            setError("Address couldn't be deleted. Please try again.");
        }
    };

    const makeDefault = async (address: SavedAddress) => {
        try {
            await apiClient.put<{ data: SavedAddress }>(`/addresses/${address.id}`, {
                ...address,
                is_default: true,
            });
            setAddresses((current) => current.map((item) => ({ ...item, is_default: item.id === address.id })));
            setSuccess("Default address updated.");
            setError("");
        } catch (requestError: unknown) {
            console.error("Could not set the default ShopLink address.", requestError);
            setError("Default address couldn't be updated. Please try again.");
        }
    };

    const field = (key: AddressTextField, label: string, type = "text", required = true) => (
        <label key={key} className={`text-sm font-semibold text-slate-700 ${key === "street" || key === "additional_details" ? "sm:col-span-2" : ""}`}>
            {label}
            {key === "additional_details" ? <textarea value={form[key]} onChange={(event) => setForm((current) => ({ ...current, [key]: event.target.value }))} maxLength={2000} rows={3} className="field-control mt-2 resize-y font-normal" />
                : <input required={required} type={type} value={form[key]} onChange={(event) => setForm((current) => ({ ...current, [key]: event.target.value }))} maxLength={key === "phone" || key === "postal_code" ? 30 : key === "country" ? 100 : 255} className="field-control mt-2 font-normal" />}
        </label>
    );

    return (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-4"><div className="flex items-start gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-700"><MapPin size={19} /></span><div><h2 className="font-extrabold text-slate-950">My addresses</h2><p className="mt-1 text-sm text-slate-500">Manage where your ShopLink orders are delivered.</p></div></div><button type="button" onClick={startCreate} className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 px-3 py-2 text-sm font-bold text-blue-700 transition hover:bg-blue-50"><Plus size={16} /> Add address</button></div>
            {error && !showForm && <p role="alert" className="mt-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
            {success && <p role="status" className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{success}</p>}
            {showForm && <form onSubmit={submit} className="mt-5 grid gap-4 rounded-xl border border-blue-100 bg-blue-50/40 p-4 sm:grid-cols-2 sm:p-5">
                <h3 className="font-bold text-slate-900 sm:col-span-2">{editingId ? "Edit delivery address" : "Add delivery address"}</h3>
                {field("recipient_name", "Recipient name")}
                {field("phone", "Phone number", "tel")}
                {field("city", "City")}
                {field("region", "Region")}
                {field("country", "Country")}
                {field("postal_code", "Postal code", "text", false)}
                {field("street", "Street address")}
                {field("additional_details", "Additional details", "text", false)}
                <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 sm:col-span-2"><input type="checkbox" checked={form.is_default} onChange={(event) => setForm((current) => ({ ...current, is_default: event.target.checked }))} className="h-4 w-4 accent-blue-700" /> Set as my default address</label>
                {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800 sm:col-span-2">{error}</p>}
                <div className="flex flex-wrap gap-2 sm:col-span-2"><button disabled={submitting} className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60"><Check size={16} />{submitting ? "Saving…" : "Save address"}</button><button type="button" onClick={closeForm} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700"><X size={16} /> Cancel</button></div>
            </form>}
            {loading ? <p className="py-8 text-center text-sm text-slate-500">Loading saved addresses…</p>
                : error && !showForm ? null
                : addresses.length ? <div className="mt-5 grid gap-3 md:grid-cols-2">{addresses.map((address) => <article key={address.id} className={`rounded-xl border p-4 ${address.is_default ? "border-blue-200 bg-blue-50/40" : "border-slate-200"}`}>
                    <div className="flex items-start justify-between gap-3"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><strong className="text-sm text-slate-900">{address.recipient_name}</strong>{address.is_default && <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-bold text-blue-800">Default</span>}</div>                    <p className="mt-2 text-xs leading-5 text-slate-600">{address.street}<br />{address.city}, {address.region}<br />{address.country}{address.postal_code ? ` ${address.postal_code}` : ""}<br />{address.phone}{address.additional_details ? <><br />{address.additional_details}</> : null}</p></div><MapPin size={17} className="shrink-0 text-slate-400" /></div>
                    <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-slate-100 pt-3">{!address.is_default && <button type="button" onClick={() => void makeDefault(address)} className="inline-flex items-center gap-1 text-xs font-bold text-blue-700"><Star size={13} /> Set default</button>}<button type="button" onClick={() => startEdit(address)} className="inline-flex items-center gap-1 text-xs font-bold text-slate-600 hover:text-blue-700"><Pencil size={13} /> Edit</button><button type="button" onClick={() => void removeAddress(address)} className="inline-flex items-center gap-1 text-xs font-bold text-rose-600 hover:text-rose-800"><Trash2 size={13} /> Delete</button></div>
                </article>)}</div>
                    : <div className="mt-5 rounded-xl bg-slate-50 p-7 text-center"><MapPin size={22} className="mx-auto text-slate-400" /><h3 className="mt-2 text-sm font-bold text-slate-800">No saved addresses</h3><p className="mt-1 text-xs text-slate-500">Add a delivery address to make future orders easier.</p></div>}
        </section>
    );
}
