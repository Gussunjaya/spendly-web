# PRD: Spendly Web App (Unified Personal Finance Ecosystem)

## 1. Product Vision & Architecture
Spendly Web is a fast, minimalist ("Caveman" philosophy) multi-user personal finance web application built on Vue 3 and Firebase. It connects seamlessly to an existing Firebase Firestore backend, a private whitelisted Node.js Discord bot ("Markas Blacksun"), and Google Spreadsheets sync—without paid third-party banking APIs.

## 2. Tech Stack
- **Frontend:** Vue 3 (`<script setup>` Composition API), Pinia (Setup Stores), Vue Router 4, Tailwind CSS v3, `lucide-vue-next`.
- **Backend & Auth:** Firebase Modular SDK v10+ (`auth` with Google Sign-In & Email/Password, `db` Firestore). No Analytics.
- **CSV Engine:** `papaparse` for client-side bank/e-wallet mutation imports and RFC-4180 CSV exports compatible with Google Sheets.
- **Deployment Target:** Multi-stage Docker container on Google Cloud Run.

## 3. Role-Based Access Control (Public vs. Owner Whitelist)
- **Public Multi-User Access:** Any user can sign in via Google or Email/Password. All data (`wallets`, `transactions`, `budgets`) is strictly isolated per `uid`. Public users can import/export CSVs for their own spreadsheets.
- **Owner Whitelist (`isOwner`):** Determined by matching `auth.currentUser.email === import.meta.env.VITE_OWNER_EMAIL` (or `users/{uid}.isOwner === true`). Only the Owner renders the Discord Bot status card in `/account` and the `"Kirim Notifikasi Discord"` toggle in `TransactionModal`.

## 4. Firestore Data Schema (Strict Compatibility Contract)
All Firestore queries MUST filter by `where('uid', '==', currentUser.uid)`.

1. **`users` (Document ID: `uid`)**
   - `uid`: string
   - `email`: string
   - `displayName`: string
   - `isOwner`: boolean
   - `discordId`: string | null
   - `createdAt`: timestamp

2. **`wallets` (Auto-ID)**
   - `uid`: string
   - `name`: string (e.g., `"BCA Utama"`, `"GoPay"`, `"Tunai"`)
   - `type`: `"Bank"` | `"E-Wallet"` | `"Tunai"`
   - `balance`: number (updated atomically via Firestore `increment` on transactions/transfers)
   - `color`: string (hex accent dot, e.g., `"#34D399"`)
   - `createdAt`: timestamp

3. **`transactions` (Auto-ID — Preserves Discord Bot & Sheets Sync Fields)**
   - `uid`: string
   - `walletId`: string (source wallet ID)
   - `toWalletId`: string | null (populated ONLY when `type === "transfer"`)
   - `type`: `"income"` | `"expense"` | `"transfer"`
   - `amount`: number
   - `category`: string (e.g., `"Makan & Minum"`, `"Transfer Internal"`)
   - `description`: string
   - `method`: string (wallet name or payment method)
   - `source`: `"web"` | `"csv"` | `"discord"`
   - `timestamp`: timestamp
   - `syncedToDiscord`: boolean (`false` if Owner enables Discord notification on create; `true` otherwise so bot ignores non-notified/public entries)
   - `needsSheetUpdate`: boolean (`true` for Owner entries so Sheets worker syncs; `false` for public users)
   - `oldTimestamp`: null
   - `isDeleted`: boolean (default `false`; soft-delete support)

4. **`budgets` (Auto-ID)**
   - `uid`: string
   - `category`: string
   - `icon`: string
   - `limitAmount`: number
   - `currentSpend`: number (updated atomically via Firestore `increment` ONLY on `type === "expense"`, NEVER on `"transfer"`)
   - `period`: string (e.g., `"2026-11"`)

## 5. Core Business Logic Rules
- **Income (`type === "income"`):** Increases `wallets/{walletId}.balance` by `+amount`.
- **Expense (`type === "expense"`):** Decreases `wallets/{walletId}.balance` by `-amount` AND increases matching `budgets.currentSpend` (for current `period` & `category`) by `+amount`.
- **Internal Transfer (`type === "transfer"`):** Decreases `wallets/{walletId}.balance` by `-amount` and increases `wallets/{toWalletId}.balance` by `+amount` using a Firestore `writeBatch`. NEVER affects `budgets.currentSpend` or monthly income/expense totals.