# ShopLink

ShopLink is an e-commerce marketplace for customers and sellers. It includes a
React storefront and a Laravel JSON API backed by MySQL.

## Features

- Browse, search, filter, and sort products by category, price, popularity, and
  other supported criteria.
- Register and sign in as a customer, manage account details and delivery
  addresses, and save products.
- Add products to a browser-persisted cart and place orders through checkout.
  The API recalculates product prices, stock, shipping, and totals before an
  order is created.
- View orders and cancel eligible pending, unpaid orders.
- Apply to become a seller, manage product listings, and fulfill seller orders.
- Give administrators tools for order and payment status, shipping settings,
  commissions, and commission reports.

## Technology

- **Storefront:** React 19, TypeScript, Vite, Tailwind CSS, React Router, Axios
- **API:** PHP 8.2+, Laravel 12, Laravel Sanctum
- **Database:** MySQL

## Repository layout

```text
backend/    Laravel API, migrations, seeders, and tests
web/        React and TypeScript storefront
docs/       API and local development documentation
```

## Requirements

- Node.js 20.19+ or 22.12+
- PHP 8.2+
- Composer 2
- MySQL with PHP PDO/MySQL and OpenSSL extensions enabled

XAMPP can be used to run Apache and MySQL locally; Apache is not required by the
Laravel development server.

## Run locally

### 1. Configure and start the API

Start MySQL and create a database named `shoplink_db` (or choose another name
and set `DB_DATABASE` accordingly). From the repository root, open a terminal:

```powershell
cd backend
Copy-Item .env.example .env
```

Update the `DB_*` settings in `.env` to match your MySQL configuration. Then
install dependencies, generate the application key, run migrations, and load
sample categories and products:

```powershell
composer run setup
php artisan serve
```

The API is available at `http://localhost:8000/api`.

### 2. Configure and start the storefront

In a second terminal, from the repository root:

```powershell
cd web
Copy-Item .env.example .env
npm install
npm run dev
```

The storefront is available at `http://localhost:5173`. Set
`VITE_API_BASE_URL` in `web/.env` if the API runs at a different address.

## Checks

Run API tests from `backend/`:

```powershell
composer test
```

Run the storefront build and linter from `web/`:

```powershell
npm run build
npm run lint
```

## Current limitations

- Cash on delivery is the only enabled payment method. No Chapa, Telebirr,
  PayPal, or Stripe provider or payment webhook is configured.
- Shipping fees and commission start at zero and need to be configured.
- Coupon and discount rules are not implemented.
- Email verification messages are not currently sent.

For endpoint details, see [the API documentation](docs/api/README.md). For
additional local setup notes, see
[the local development guide](docs/deployment/local-development.md).
