
export function formatCurrency(
    amount: number,
    currency = "ETB",
    locale = "en-ET"
): string {
    return new Intl.NumberFormat(locale, {
        style: "currency",
        currency,
        maximumFractionDigits: 2,
    }).format(amount);
}
