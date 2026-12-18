# ShopLink API

The Laravel API is served under `/api`. JSON validation failures use HTTP 422;
authenticated routes use Laravel Sanctum bearer tokens.

## Local setup with XAMPP

Start Apache and MySQL in the XAMPP Control Panel, then create a MySQL database
named `shoplink` in phpMyAdmin. From the `backend` directory, run
`composer setup` to install dependencies, create the environment file, generate
the application key, and run migrations. The default XAMPP MySQL credentials
are `root` with an empty password; update `backend/.env` if yours differ.

## Public endpoints

| Method | Path | Purpose |
|---|---|---|
| GET | `/categories` | List active categories |
| GET | `/products` | Search/filter/sort active in-stock products |
| GET | `/products/{slug}` | Read a product |
| POST | `/auth/register` | Create a customer account |
| POST | `/auth/login` | Sign in and issue a token |

Product listing accepts `search`, `category` (slug), `sort_by` (`featured`,
`newest`, `price_low`, `price_high`, `rating`, or `popular`), `min_price`, `max_price`,
`page`, and `per_page` (1–48). Responses use Laravel's paginated `data`
collection and include pagination metadata.

## Authenticated endpoints

| Method | Path | Purpose |
|---|---|---|
| GET | `/auth/me` | Read the current user |
| POST | `/auth/logout` | Revoke the current token |
| POST | `/auth/seller` | Convert a customer account to a seller profile |
| GET/PUT | `/profile` | Read/update the signed-in user's profile |
| POST | `/profile/avatar` | Upload a profile image and (for sellers) store logo |
| PUT | `/auth/change-password` | Change the password after confirming the current password |
| GET/PUT | `/settings` | Read/update notification and account preferences |
| GET/POST | `/addresses` | List/create owned delivery addresses |
| PUT/DELETE | `/addresses/{id}` | Update/delete an owned delivery address |
| GET | `/saved-products` | List the signed-in user's saved products |
| POST/DELETE | `/saved-products/{productId}` | Save/remove a marketplace product |
| GET | `/checkout` | Read current customer details, owned addresses, and available payment methods |
| POST | `/checkout/quote` | Recalculate current product prices, stock, shipping, and total on the server |
| POST | `/orders` | Place an authenticated cash-on-delivery order |
| GET | `/orders` | List the signed-in user's orders |
| GET | `/orders/{id}` | Read an owned order, payment state, shipping snapshot, and line items |
| POST | `/orders/{id}/cancel` | Cancel a pending, unpaid order and restore its reserved stock |
| GET | `/payments/{id}` | Read an owned payment's safe transaction fields |
| POST | `/payments/{id}/verify` | Request server-side provider verification; unavailable providers remain pending |
| GET | `/seller/dashboard` | Read seller-scoped statistics, monthly sales, recent orders, and product performance |
| GET | `/seller/orders` | List owned order items and delivery details needed for fulfillment |
| PUT | `/seller/orders/{id}/status` | Advance only the seller's items from pending to processing to shipped |
| GET/POST | `/seller/products` | List/create the current seller's listings |
| PUT/DELETE | `/seller/products/{id}` | Update/deactivate an owned listing |
| GET | `/admin/orders` | List platform orders and payment references (admin role required) |
| PUT | `/admin/orders/{id}` | Manage platform order/payment status (admin role required) |
| GET | `/admin/settings/checkout` | Read shipping rates and commission settings |
| PUT | `/admin/settings/checkout` | Configure shipping rates, delivery wording, and commission |
| GET | `/admin/reports/commissions` | Review accrued/reversed seller earnings and marketplace commission |

Checkout accepts either an owned `address_id` or validated `shipping_details`
with recipient, country, region, city, and street, plus `items` containing
`product_id` and `quantity`. A saved address can be extended with country and
postal code. Pass a UUID `idempotency_key` on order creation to prevent retries
from creating duplicate orders. `shipping_method` currently supports `standard`.
The quote and order APIs derive product prices, currency, shipping fee, discount,
and final total from server data; client-supplied totals are ignored. Orders with
ETB and USD products must be checked out separately. Prices and stock are locked
and rechecked inside the order transaction.

The only currently enabled payment method is cash on delivery. The backend has a
payment-gateway contract and stores pending payment records, but no Chapa,
Telebirr, PayPal, or Stripe provider, checkout redirect, webhook, or webhook
signature validation is configured. Provider verification therefore cannot
mark an order paid; COD payments require explicit administrator confirmation.
Do not expose an online payment option until a provider implementation verifies
the exact transaction reference, amount, and currency server-side and validates
its webhook/authentication mechanism.

Shipping rates and delivery wording can be configured by an administrator at
`/admin/settings/checkout`. Initial defaults come from `SHOPLINK_SHIPPING_ETB_DOMESTIC`,
`SHOPLINK_SHIPPING_ETB_INTERNATIONAL`, `SHOPLINK_SHIPPING_USD_DOMESTIC`,
`SHOPLINK_SHIPPING_USD_INTERNATIONAL`, and `SHOPLINK_ESTIMATED_DELIVERY`;
fees default to zero and the delivery estimate is unconfigured. Commission
defaults to zero (`SHOPLINK_COMMISSION_PERCENT`) and accrues once per seller
item only when an administrator confirms both delivery and payment. Refunds
reverse the recorded earning; partial refunds are not implemented. No coupon or
discount rules exist yet, so checkout reports zero discount.

Seller fulfillment is isolated by the seller ID snapshotted on each order item.
Sellers may advance their own items to processing and shipped; only an
administrator can mark an order delivered or confirm/refund payment. Customer
delivery details are returned only to the customer, administrators, and sellers
whose products are part of that order.

Profile email changes clear `email_verified_at` so a previously verified
address is never treated as verified after it changes. This MVP does not
currently send email verification messages. Uploaded profile images and seller
logos use Laravel's public storage disk; run `php artisan storage:link` once
when the public storage symlink is not present.
