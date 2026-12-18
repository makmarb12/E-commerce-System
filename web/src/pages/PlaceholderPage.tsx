
import { Link } from "react-router-dom";
import { ArrowLeft, Construction } from "lucide-react";

interface PlaceholderPageProps {
    title: string;
    description: string;
}

export default function PlaceholderPage({
    title,
    description,
}: PlaceholderPageProps) {
    return (
        <section className="flex min-h-[60vh] items-center justify-center px-5 py-16">
            <div className="max-w-lg text-center">
                <Construction
                    size={52}
                    className="mx-auto text-[#3156d9]"
                />

                <h1 className="mt-6 text-3xl font-extrabold">
                    {title}
                </h1>

                <p className="mt-4 leading-7 text-gray-500">
                    {description}
                </p>

                <Link
                    to="/"
                    className="mt-7 inline-flex items-center gap-2 rounded-xl bg-[#3156d9] px-6 py-3 font-semibold text-white"
                >
                    <ArrowLeft size={18} />
                    Back to Home
                </Link>
            </div>
        </section>
    );
}
