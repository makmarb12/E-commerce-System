export interface AccountPreferences {
    email_notifications: boolean;
    order_notifications: boolean;
    marketing_notifications: boolean;
    store_visible: boolean;
    show_contact_information: boolean;
}

export interface SavedAddress {
    id: number;
    recipient_name: string;
    phone: string;
    city: string;
    region: string;
    country: string;
    street: string;
    postal_code: string | null;
    additional_details: string | null;
    is_default: boolean;
}
