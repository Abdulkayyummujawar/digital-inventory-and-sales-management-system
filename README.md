# Digital Inventory and Sales Management System

A web-based inventory, billing and sales analytics system for small businesses,
with dashboard reports and low-stock alerts. College project — Innovation Design
Thinking, Department of Artificial Intelligence and Data Science, SGBIT Belagavi.

## Demo logins

| Role  | Username | Password |
|-------|----------|----------|
| Owner | `owner`  | `shop123` |
| Staff | `staff`  | `staff123` |

The frontend also has one-tap **Owner Demo / Staff Demo** buttons beside the
normal login, and a **Switch User** button inside the app to check both roles.

## Project structure

```
digital-inventory-sales-system/
  frontend/
    index.html        Single-file premium animated app (works offline standalone)
  backend/
    server.js         Node.js + Express REST API
    package.json
    data/db.json      Seed data + file-based persistence (no DB install needed)
    database/schema.sql  Equivalent MySQL schema (project reference)
    .env.example
  README.md
```

## How to run — frontend only (easiest demo)

1. Open the `frontend` folder.
2. Double-click `index.html`. It works offline; data is saved in the browser
   (localStorage), with sample shop data loaded for instant demo.

## How to run — backend + frontend

Requirements: Node.js 18+ installed.

```bash
cd backend
npm install
npm start
```

Then open http://localhost:5000 — the backend serves the frontend and the API.
API health check: http://localhost:5000/api/health

For development with auto-restart: `npm run dev`

## API list

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/health` | API status |
| POST | `/api/auth/login` | Demo login `{username, password}` → token |
| GET | `/api/products?search=&category=` | List / search products |
| POST | `/api/products` | Add product (login required) |
| PUT | `/api/products/:id` | Edit product (login required) |
| DELETE | `/api/products/:id` | Delete product (login required) |
| GET | `/api/low-stock` | Products at/below low-stock limit |
| GET | `/api/stock-ins` | Stock-in history |
| POST | `/api/stock-ins` | Record supplier stock-in (login required) |
| GET | `/api/sales` | Sales / billing history |
| POST | `/api/sales` | Create bill — deducts stock, blocks over-stock (login required) |
| GET | `/api/dashboard` | Today/week/month sales, 7-day chart data, top sellers, low-stock alerts |

Example bill request:

```json
POST /api/sales
Authorization: Bearer <token from login>
{
  "customer": "Priya Sharma",
  "paymentMethod": "UPI",
  "discountPercent": 10,
  "gstPercent": 5,
  "items": [{ "productId": "p2", "qty": 2 }]
}
```

## Features

- Owner/staff login with one-tap demo login and Switch User
- Product management: add, edit, delete, search, category filter, SKU, low-stock limit
- Floating animated product cards, moving product ticker, premium animated UI
- Stock-in from suppliers
- Billing counter: automatic totals, discount %, GST %, Cash/UPI/Card,
  printable/downloadable receipt, stock auto-deducted, over-stock blocked
- Dashboard: daily/weekly/monthly sales, 7-day chart, top sellers, low-stock alerts
- Sales history with search and CSV export (frontend)

## Tech stack

- Frontend: HTML, CSS, JavaScript (single file, no CDN, works offline)
- Backend: Node.js, Express, CORS, JSON file persistence
- Database design reference: MySQL (`backend/database/schema.sql`)

## Viva points

- **Problem:** small shops keep stock/sales in notebooks — errors, no low-stock warning.
- **Solution:** one web system for products, stock, billing and sales reports.
- **Stock deduction:** when a bill is created, sold quantity is subtracted from
  product quantity automatically; selling more than available is blocked.
- **Low-stock alert:** shown when `quantity <= lowStockLimit`.
- **Dashboard:** sales are summed by day/week/month from bill records.
- **Future scope:** barcode scanning, supplier management, customer records,
  GST invoice support, mobile app and cloud backup.
- **Note:** demo login is for presentation only, not real security.
