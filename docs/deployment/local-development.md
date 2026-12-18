# Local development

ShopLink is a React/Vite storefront backed by a Laravel 12 JSON API.

## Requirements

- Node.js 20.19+ or 22.12+
- PHP 8.2+
- Composer 2
- PHP PDO/MySQL and OpenSSL extensions enabled
- MySQL running in XAMPP (or another compatible MySQL server)

## Start the API

From `backend`, run:

```powershell
composer run setup
php artisan serve
```

The setup command installs PHP dependencies, generates the application key,
runs migrations, and loads sample categories and products. Configure `DB_*` in
`backend/.env` and create that MySQL database first. The API is available at
`http://localhost:8000/api`.

## Start the storefront

In another terminal:

```powershell
cd web
Copy-Item .env.example .env
npm install
npm run dev
```

The storefront runs at `http://localhost:5173`. Its API base URL can be changed
with `VITE_API_BASE_URL`.

## MVP behavior

- Browse, search, filter, and sort products loaded from the API.
- Add products to a browser-persisted cart; checkout requires an authenticated customer.
- Checkout requires a signed-in customer. The API re-quotes current product prices,
  stock, currency, and configured shipping before creating an order transactionally.
- Saved addresses can be selected at checkout; delivery data is snapshotted with
  the order, and customers can view details or cancel eligible unpaid orders.
- Customers can register, sign in, view account orders, and submit seller applications.
- Sellers can manage products and advance their own orders through processing and
  shipped. Administrators can manage order/payment statuses, shipping settings,
  and commissions.
- Checkout currently supports cash on delivery only. No Chapa, Telebirr, PayPal,
  or Stripe provider or webhook is configured. Shipping fees and commission start
  at zero until configured through the admin dashboard or environment variables.
- Commission is accrued only after an administrator confirms both delivery and
  payment; full refunds reverse the recorded earning.

Run `php artisan migrate` after pulling changes. Optional environment defaults
are listed in `backend/.env.example`; admin dashboard settings override them
after being saved.

Run API tests with `composer test`; run storefront checks with `npm run build` and
`npm run lint` from `web`.
