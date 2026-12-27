# Anshu Medical Store — Credit Ledger & Customer Management

A desktop-first, mobile-responsive web application built for **Anshu Medical Store** to manage customer records, credit sales (with itemized medicine bills), partial/full repayments, advanced filtering, and one-click statement sharing via **WhatsApp, SMS, Email, and printable PDF**.

## Tech Stack

- **Framework:** Next.js 16 (App Router, TypeScript)
- **Database:** NeonDB (PostgreSQL) via `@neondatabase/serverless`
- **ORM:** Drizzle ORM (`drizzle-orm` + `drizzle-kit`)
- **State / Server Cache:** TanStack Query v5 (`@tanstack/react-query`)
- **Styling:** Tailwind CSS v4
- **Validation:** Zod
- **Auth:** Owner email & password sign-in with Node `crypto.scrypt` password hashing and database-backed HTTP-only session cookies
- **Charts & UI:** Recharts, Lucide React, Sonner

## Getting Started

### 1. Install dependencies
```bash
npm install
```

### 2. Configure NeonDB
Copy `.env.example` to `.env.local` and paste your Neon PostgreSQL connection string:

```bash
cp .env.example .env.local
```

```env
DATABASE_URL="postgresql://USER:PASSWORD@HOST/DATABASE?sslmode=require"
```

### 3. Push the database schema
```bash
npm run db:push
```

### 4. Create your owner account (choose one)
- **Option A (Recommended):** Start the app (`npm run dev`), visit `/setup`, and register your owner account through the UI. The setup page automatically locks once the first owner account exists.
- **Option B (Optional sample data):** Run `npm run db:seed` to create the owner account configured in `.env.local` (`SEED_OWNER_EMAIL` / `SEED_OWNER_PASSWORD`) along with 5 sample customers and ledger entries.

### 5. Run the app
```bash
npm run dev
```
Open `http://localhost:3000`.

## Key Features

- **Customer Management (`/customers`):** Register, edit, and delete customers with **name (mandatory)**, contact number, email, address, optional credit limit, and notes.
- **Credit Sales & Payments (`/ledger` & `/customers/[id]`):** Record itemized medicine credit bills (auto-calculated totals) or quick lump-sum credit sales, plus partial/full payments (`Cash`, `UPI`, `Card`, `Bank Transfer`, `Other`). Running balances are computed accurately from SQL aggregates.
- **Statement Sharing (`/statements` & Share Modal):** One-click share via **WhatsApp**, **SMS**, and **Email** (`wa.me`, `sms:`, `mailto:`), clipboard copy, and an **A4 Printable / Save as PDF** view (`/customers/[id]/statement`).
- **Filtering & Export:** Filter customers by search term, balance status, due range, and sort order. Filter ledger entries by date presets, custom date range, customer, transaction type, and payment mode. Export filtered customers or ledger rows to CSV.
- **Store Settings (`/settings`):** Update shop name, tagline, contact details, Drug License No., GSTIN, UPI ID (automatically included in shared reminders/statements), and owner password.
