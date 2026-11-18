# DESIGN.md — Spendly Production UI/UX & Component Contract

## 1. Design Philosophy & Strict Coding Guardrails
- **Visual Direction:** Obsidian Monochrome fintech interface inspired by Linear, Mercury, and Raycast. High contrast, razor-sharp 1px hairline borders, generous whitespace, and zero visual clutter.
- **Cleanup Rules (Strip Mockup Fluff):**
  - **NO `PRO` Badges or Marketing Claims:** Omit `PRO` user badges, fake `AES-256` security banners, or fake `8821 / 0812` bank account numbers shown in design mockups. Display only real user data and wallet types (`Bank`, `E-Wallet`, `Tunai`).
  - **NO Global `Cmd + K` Search Bar:** Omit top header search bars on Dashboard, Wallets, Budgets, and Account views. Keep search/filtering strictly inside `/transactions`.
  - **NO Neon Green CTA Buttons:** All primary action buttons MUST be crisp pure white (`bg-[#FAFAFA] text-[#09090B] hover:bg-zinc-200`).
  - **Centered Blurred Modals Only:** Every form (Add Wallet, Transfer Wallet, Add Transaction, Import CSV, Add/Edit Budget) MUST render inside a reusable `<BaseModal>` centered overlay with a dimmed, blurred backdrop (`fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4`). Never use slide-over drawers or native browser `alert()`/`prompt()`.

## 2. Color Tokens & Tailwind CSS v3 Classes
- **Canvas Background:** `#09090B` -> `bg-[#09090B]`
- **Cards, Sidebar & Modal Surfaces:** `#111113` -> `bg-[#111113]`
- **Primary Hairline Border:** `#222226` -> `border border-[#222226]`
- **Modal & Elevated Border:** `#27272A` -> `border border-[#27272A]`
- **Inputs, Pills & Secondary Buttons:** `#18181B` -> `bg-[#18181B] border border-[#2E2E32] hover:bg-zinc-800/80`
- **Primary CTA Button:** `bg-[#FAFAFA] text-[#09090B] font-semibold hover:bg-zinc-200 transition`
- **Typography Hierarchy:**
  - Primary Headings & Values: `text-[#FAFAFA]`
  - Body & Subtitles: `text-[#A1A1AA]`
  - Micro Labels & Table Headers: `text-[#71717A] text-[11px] uppercase tracking-wider font-medium`
- **Semantic Data Accents (Strictly for numbers, dots, badges, and 6px bars):**
  - Income / Safe Budget (`< 80%`): `text-emerald-400` / `bg-emerald-400` (`#34D399`)
  - Near-Limit Budget (`80% – 99%`): `text-amber-400` / `bg-amber-400` (`#FBBF24`)
  - Expense / Over-Budget (`>= 100%`) / Danger Zone: `text-red-400` / `bg-red-400` (`#F87171`)
- **Source Pill Badges (`Sumber` Column):**
  - `Web`: `bg-emerald-500/10 text-emerald-400 border border-emerald-500/20`
  - `CSV`: `bg-sky-500/10 text-sky-400 border border-sky-500/20`
  - `Discord`: `bg-indigo-500/10 text-indigo-400 border border-indigo-500/20`

## 3. Typography, Spacing & Geometry
- **Font Family:** `Inter`, system-ui, sans-serif.
- **Tabular Currency Alignment:** Every Rupiah amount (`Rp ...`) MUST include `tabular-nums font-semibold tracking-tight`.
- **Border Radius:**
  - Modals: `rounded-2xl`
  - Cards & Banners: `rounded-xl`
  - Buttons, Inputs & Filter Controls: `rounded-lg`
  - Progress Bars & Status Dots: `rounded-full`
- **Iconography:** `lucide-vue-next` (`w-4 h-4` inside buttons/inputs/table rows; `w-5 h-5` in navigation).

## 4. Layout Shell & Navigation (`src/components/AppLayout.vue`)
- **Public Auth Route (`/login`):** Unauthenticated split screen (`min-h-screen bg-[#09090B]`). No sidebar or bottom nav.
- **Desktop Authenticated Shell (`md:` and up):**
  - Fixed left sidebar: `w-[230px] fixed inset-y-0 left-0 bg-[#111113] border-r border-[#222226] flex flex-col justify-between p-4`.
  - Top Brand: Spendly logo mark + `"Spendly"` title.
  - Navigation Links (`space-y-1`): `Dashboard` (`/`), `Wallets` (`/wallets`), `Transaksi` (`/transactions`), `Budgeting` (`/budgets`). Active link uses `bg-[#18181B] text-[#FAFAFA] border border-[#2E2E32]`.
  - Bottom Profile Trigger: Compact user avatar initials, display name, and email; clicking navigates to `/account`.
  - Main Content Area: `md:pl-[230px] min-h-screen` with inner container `max-w-6xl mx-auto p-6 lg:p-8`.
- **Mobile Authenticated Shell (`< md`):**
  - Sticky Top Header: `h-14 px-4 bg-[#111113]/90 backdrop-blur border-b border-[#222226] flex items-center justify-between` containing clickable user initials avatar (links to `/account`), `"Spendly"` title, and circular white `+` quick-transaction button.
  - Main Content Padding: `pb-24 pt-4 px-4`.
  - Fixed Bottom Navigation Bar: `fixed bottom-0 inset-x-0 h-16 bg-[#111113] border-t border-[#222226] grid grid-cols-4` with icons + labels for `Home`, `Wallets`, `Transaksi`, and `Budget`.

## 5. Reusable Core Components (`src/components/`)
1. **`BaseModal.vue`:**
   - Props: `open` (Boolean), `title` (String), `subtitle` (String, optional), `maxWidth` (default `'max-w-md'`).
   - Behavior: Closes on `Esc` key or backdrop click. Renders centered card (`bg-[#111113] border border-[#27272A] rounded-2xl shadow-2xl p-6`) with top-right `X` close button.
2. **`WalletModal.vue` (Add / Edit Wallet):**
   - Fields: `Nama Wallet` text input, `Tipe Wallet` 3-pill selector (`Bank`, `E-Wallet`, `Tunai`), large `Saldo Awal` numeric input (`Rp`), 5 color swatch dots (`#34D399`, `#38BDF8`, `#A78BFA`, `#FBBF24`, `#71717A`).
   - **Live Card Preview:** Embedded preview box (`bg-[#18181B] border border-[#2E2E32] rounded-xl p-4`) updating wallet name, type badge, color accent, and formatted `Rp` balance in real time as the user types.
3. **`TransferWalletModal.vue` (Internal Wallet Transfer):**
   - Fields: `Dari Wallet` dropdown (shows current balance), `Ke Wallet` dropdown (excludes selected source wallet), `Nominal Transfer` input with quick-fill pills (`Rp 100rb`, `Rp 250rb`, `Rp 500rb`, `Semua Saldo`).
   - Info Notice (`bg-[#18181B] border border-[#2E2E32] rounded-lg p-3`): Explains internal transfers move funds between wallets without counting as expense or cutting budget limits.
   - **Live Before/After Balance Preview:** Displays `Wallet A: Rp X -> Rp Y` and `Wallet B: Rp A -> Rp B` dynamically.
4. **`TransactionModal.vue` (Manual Income / Expense):**
   - Fields: Segmented toggle (`Pengeluaran` vs `Pemasukan`), large `Nominal` input, `Kategori` dropdown, `Pilih Wallet` dropdown (shows wallet name + available balance), `Metode` input/select, `Tanggal`, and optional `Catatan`.
   - **Conditional Owner Control:** Render `"Kirim Notifikasi Discord"` switch ONLY when `v-if="authStore.isOwner"` is true. Completely absent from DOM for public users.
5. **`ImportCsvModal.vue` (PapaParse Bulk Importer):**
   - Fields: `Target Wallet` dropdown + drag-and-drop / file picker `.csv` input parsed client-side with `PapaParse`.
   - Preview Table: Shows parsed rows (`Tanggal`, `Keterangan`, editable `Kategori` dropdown per row, `Nominal`) and total valid row count before batch committing to Firestore.
6. **`BudgetModal.vue` (Create / Edit Category Budget):**
   - Fields: `Nama Kategori` input/select, icon selector pills, `Batas Anggaran Bulanan` input with quick increment pills (`+100rb`, `+250rb`, `+500rb`).
   - **Live Daily Allowance Preview:** Calculates and displays `Estimasi batas harian: ± Rp [amount / daysInMonth] / hari`.

## 6. Page-by-Page Implementation Blueprints (`src/views/`)

### Page 1: `LoginView.vue` (`/login`)
- **Structure:** 2-column split on desktop (`lg:grid-cols-12 min-h-screen`), centered single card on mobile.
- **Left Branding Panel (`lg:col-span-7`):** Spendly logo, headline *"Kendali penuh atas setiap dompet dan anggaranmu."*, and 3 clean feature rows with icons (multi-wallet tracking, monthly budget guardrails, automated sync).
- **Right Auth Card (`lg:col-span-5`):** Card (`bg-[#111113] border border-[#222226] rounded-2xl p-8 max-w-md w-full mx-auto`):
  - Mode switcher header (`Masuk ke akunmu` / `Buat akun Spendly`).
  - Top full-width white button: `"Lanjutkan dengan Google"` (calls `signInWithPopup` GoogleAuthProvider).
  - Divider `"atau dengan email"`.
  - Form inputs (`Nama Lengkap` when registering, `Email`, `Password`) + white submit button + mode toggle link at bottom.

### Page 2: `DashboardView.vue` (`/`)
- **Header:** Page title `"Dashboard"` + subtitle `"Ringkasan saldo, transaksi, dan anggaranmu."` + right action buttons `Export CSV` (secondary) and `+ Tambah Transaksi` (white primary).
- **Empty State (When `wallets.length === 0`):**
  - Top **Inline Onboarding Banner** (`bg-[#111113] border border-[#222226] rounded-xl p-6`): Badge `LANGKAH 1`, heading `"Buat wallet pertamamu"`, helper text, and white `+ Tambah Wallet` button opening `WalletModal`.
  - Metric cards display `Rp 0`, empty wallet slot card, and empty transaction state below.
- **Active State (When `wallets.length > 0`):**
  - **Row 1 (`grid-cols-1 md:grid-cols-3 gap-4`):**
    1. `Total Saldo Gabungan` (auto-sum of all user wallets).
    2. `Pemasukan Bulan Ini` (`text-emerald-400`, excludes `type === 'transfer'`).
    3. `Pengeluaran Bulan Ini` (`text-red-400`, excludes `type === 'transfer'`).
  - **Row 2 (`WALLETS` Strip):** Horizontal scrollable/grid row of compact wallet cards (`Nama`, `Tipe`, `Saldo`, color dot) + dashed `+ Tambah` card. Clicking a wallet navigates to `/wallets?selected=[id]`.
  - **Row 3 (`grid-cols-1 lg:grid-cols-12 gap-4`):**
    - Left (`lg:col-span-7`): **Grouped Vertical Bar Chart** (`Masuk vs Keluar`, segmented control rentang: **Harian** (7 hari terakhir) / **Mingguan** (Week 1–4 of active month, default) / **Bulanan** (6 bulan terakhir) / **Tahunan** (5 tahun terakhir), title/subtitle/net label menyesuaikan mode, built with clean Tailwind flex bars—zero heavy chart libraries).
    - Right (`lg:col-span-5`): `Sorotan Budget` card showing top 3 highest-percentage categories with `6px` progress bars (`h-1.5 rounded-full`) and `"Kelola Budget →"` link.
  - **Row 4 (`Aktivitas Terbaru`):** Latest 5–8 real-time transactions (`Tanggal`, `Deskripsi`, `Wallet`, `Kategori`, `Jumlah`) with `"Lihat Semua →"` link to `/transactions`.

### Page 3: `WalletsView.vue` (`/wallets`)
- **Header:** `"Dompet & Rekening"` + secondary `"Transfer Antar Wallet"` button + white `"+ Tambah Wallet"` button.
- **Liquidity Card:** Displays `Total Likuiditas` (sum of all wallets) and one horizontal **Stacked Proportion Bar** (`h-2.5 rounded-full overflow-hidden flex`) breaking down percentage of `Bank`, `E-Wallet`, and `Tunai`.
- **Active Wallets Grid (`grid-cols-1 md:grid-cols-3 gap-4`):** Clickable wallet cards displaying wallet name, type label, current balance, and monthly inflow/outflow. The selected wallet card keeps the hairline border (`border-[#333337]`) with a subtle emerald glow (`shadow-emerald-500/5`) and the top-right emerald dot — never a white border.
- **Selected Wallet Mini-Dashboard (`Mutasi [Selected Wallet Name]`):** Filtered panel below the grid showing selected wallet's monthly inflow, outflow, net cash flow, and paginated/scrollable mutation table + `"Export CSV"` button.

### Page 4: `TransactionsView.vue` (`/transactions`)
- **Header:** `"Riwayat Transaksi"` + `Export CSV` (secondary), `Import CSV` (secondary), and `+ Tambah Transaksi` (white primary).
- **Filter Bar:** Search input (`Cari deskripsi...`), `Semua Tipe` select (`Semua`, `Pemasukan`, `Pengeluaran`, `Transfer`), `Semua Kategori` select, and `Semua Wallet` select.
- **Summary Cards (Rendered ABOVE the table, `grid-cols-1 md:grid-cols-3 gap-4`):** `Total Masuk` (`text-emerald-400`), `Total Keluar` (`text-red-400`), and `Selisih Bersih` computed dynamically from active filters.
- **Transactions Table:** Desktop table (`Tanggal & Waktu`, `Deskripsi & Kategori`, `Wallet`, `Sumber` badge, `Jumlah`, delete icon action) collapsing into clean stacked cards on `< md` mobile screens.

### Page 5: `BudgetsView.vue` (`/budgets`)
- **Header:** `"Anggaran Bulanan"` with active month/year indicator + white `"+ Buat Kategori Budget"` button.
- **Monthly Total Summary Card:** Combined `currentSpend` vs `limitAmount`, overall percentage, `6px` progress bar, remaining budget, and calculated safe daily spend (`"Aman dipakai ± Rp X/hari sampai akhir bulan"`).
- **Category Cards Grid (`grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4`):** Each card renders category icon, name, monthly limit, status badge (`AMAN` emerald `<80%`, `WASPADA` amber `80–99%`, `OVER` red `>=100%`), spent amount, remaining/deficit amount, `6px` semantic progress bar, and `"Atur batas →"` button opening `BudgetModal` in edit mode.

### Page 6: `AccountView.vue` (`/account`)
- **Layout:** Centered single column (`max-w-2xl mx-auto space-y-6`).
- **Card 1 — Informasi Profil (All Users):** User initials avatar, display name, email, auth provider badge (`Google` / `Email`), UID snippet, and `"Keluar Akun"` button.
- **Card 2 — Owner Ecosystem (`v-if="authStore.isOwner"` ONLY):**
  - **CRITICAL:** Never mount this card for non-owner users.
  - Displays `"Integrasi Ekosistem Privat (Owner)"`: status badge for **Bot Discord Markas Blacksun** (`#transaksi-log` Whitelisted), status for **Google Spreadsheets Otomatis**, and `"Kirim Tes Notifikasi"` button.
- **Card 3 — Export Data (All Users):** `"Export Semua Transaksi ke CSV"` compatible with Google Sheets / Excel (`Papa.unparse` download).
- **Card 4 — Zona Bahaya (All Users):** `"Hapus Akun & Seluruh Data"` opening a confirmation `BaseModal` requiring email re-entry before wiping user's Firestore documents and Auth account.

## 7. Visual Reference Mapping (`design-refs/`)
Before generating code in OpenCode, place the exported Stitch screens in `design-refs/` following these filenames:
- `01-login.png`[cite: 28], `02-dashboard-empty.png`[cite: 30], `03-dashboard-active.png`[cite: 31], `04-modal-add-wallet.png`[cite: 29], `05-wallets.png`[cite: 32], `06-modal-transfer-wallet.png`[cite: 33], `07-transactions.png`[cite: 34], `08-modal-add-transaction.png`[cite: 38], `09-modal-import-csv.png`[cite: 36], `10-budgets.png`[cite: 37], `11-modal-add-budget.png`[cite: 35], `12-account-public.png`[cite: 39], `13-account-owner.png`[cite: 40], `14-mobile-dashboard.png`[cite: 41].