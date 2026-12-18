import { useLocation } from "react-router-dom";
import SettingsForm from "../../components/account/SettingsForm";
import ProfileForm from "../../components/account/ProfileForm";
import PasswordChangeForm from "../../components/account/PasswordChangeForm";
import LogoutButton from "../../components/account/LogoutButton";

export default function SellerAccountPage() {
    const isSettings = useLocation().pathname.endsWith("/settings");

    return (
        <div className="space-y-5">
            <section><p className="eyebrow">{isSettings ? "Preferences & security" : "Your shop identity"}</p><h2 className="mt-1 font-[Manrope] text-2xl font-extrabold tracking-tight text-slate-950">{isSettings ? "Store settings" : "Seller profile"}</h2><p className="mt-1 text-sm text-slate-500">{isSettings ? "Control account notifications and secure access." : "Manage your personal and public store information."}</p></section>
            {isSettings
                ? <><SettingsForm isSeller /><PasswordChangeForm /><LogoutButton /></>
                : <ProfileForm isSeller />}
        </div>
    );
}
