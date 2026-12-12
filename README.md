# Spendly — Personal Finance Ecosystem

Aplikasi pencatat keuangan pribadi berbasis web: kelola wallet (bank / e-wallet / tunai), catat transaksi masuk-keluar, transfer antar wallet, dan pantau anggaran bulanan per kategori — seluruhnya terhubung real-time ke Firebase Firestore.

![Spendly Dashboard (mockup desain)](<design-refs/03 - Spendly Dashboard (Active State - Specified).jpg>)

## Fitur Utama

- **Dashboard** — total saldo gabungan (animasi angka), pemasukan/pengeluaran bulan ini, strip wallet horizontal, grafik batang arus kas dengan rentang pilihan (Harian 7 hari, Mingguan Minggu 1–4, Bulanan 6 bulan, Tahunan 5 tahun — Masuk vs Keluar), sorotan 3 budget tertinggi, dan daftar "Aktivitas Terbaru" 6 baris terakhir.
- **Wallets** — tambah/edit/hapus wallet, transfer antar wallet atomik (`writeBatch`), detail transaksi per wallet.
- **Transaksi** — catat income/expense, filter multi-dimensi (tipe, kategori, wallet, rentang tanggal, pencarian), import mutasi CSV (Papa Parse), export CSV siap Google Sheets, soft-delete.
- **Budgeting** — anggaran per kategori & periode (`YYYY-MM`), progress bar + sisa anggaran, shift periode bulanan.
- **Akun** — profil & provider login (Google/Email), export seluruh transaksi, hapus akun permanen (data Firestore + akun Auth), panel integrasi ekosistem khusus owner whitelist.
- **Autentikasi** — Email/Password & Google Sign-In, guard rute (`requiresAuth` / `requiresGuest`), isolasi data ketat per `uid`.

## Arsitektur UI — Obsidian Monochrome

Seluruh antarmuka mengikuti sistem desain yang terdokumentasi di [`DESIGN.md`](DESIGN.md): dark fintech monokrom (Linear / Mercury / Raycast), tanpa library UI eksternal — modal, progress bar, grafik, dan tabel dibangun murni Vue 3 + Tailwind CSS.

| Token | Nilai | Peran |
| --- | --- | --- |
| Canvas | `#09090B` | Latar halaman |
| Surface | `#111113` | Kartu & panel |
| Input | `#18181B` | Field, bar latar |
| Border | `#222226` / `#2E2E32` | Hairline & elevasi |
| Teks | `#FAFAFA` / `#A1A1AA` / `#71717A` | Primer / sekunder / muted |
| Aksen semantik | Emerald `#34D399` · Amber `#FBBF24` · Red `#F87171` | Masuk/safe · peringatan · keluar/over |
| CTA utama | Putih `bg-[#FAFAFA] text-[#09090B]` | Tombol aksi utama |

## Tech Stack

| Layer | Teknologi |
| --- | --- |
| Framework | Vue 3.5 (`<script setup>`) + Vite 8 |
| State | Pinia 4 (setup store) |
| Routing | Vue Router 5 (route guards) |
| Backend | Firebase Auth + Cloud Firestore (real-time `onSnapshot`) |
| Styling | Tailwind CSS 3 + `lucide-vue-next` (ikon) |
| CSV | Papa Parse (import & export RFC 4180) |

## Menjalankan Proyek

**Prasyarat:** Node.js 18+ dan proyek Firebase (Authentication: Email/Password + Google, Firestore).

```bash
# 1. Install dependensi
npm install

# 2. Salin & isi konfigurasi Firebase
cp .env.example .env

# 3. Jalankan server development
npm run dev
```

### Variabel Environment

Buat file `.env` di root proyek:

```env
VITE_FIREBASE_API_KEY=your_api_key
VITE_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your_project
VITE_FIREBASE_STORAGE_BUCKET=your_project.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=1234567890
VITE_FIREBASE_APP_ID=1:1234567890:web:abcdef
VITE_OWNER_EMAIL=owner@example.com
VITE_SPENDLY_API_URL=http://195.123.189.238:25848
VITE_WEBHOOK_SECRET=sama_dengan_WEBHOOK_SECRET_di_bot
```

| Variabel | Fungsi |
| --- | --- |
| `VITE_FIREBASE_*` | Konfigurasi SDK Firebase (Firebase Console → Project settings) |
| `VITE_OWNER_EMAIL` | Email whitelist owner — membuka fitur integrasi privat & flag `isOwner` |
| `VITE_SPENDLY_API_URL` | URL publik worker bot Spendly (tanpa trailing slash) untuk `/health` & `/webhook/test` di halaman Akun |
| `VITE_WEBHOOK_SECRET` | Harus sama dengan `WEBHOOK_SECRET` di `.env` bot; dipakai untuk handshake web → bot |

> Nilai `VITE_*` ikut ter-bundle ke sisi klien; jangan taruh rahasia server di sini. `VITE_WEBHOOK_SECRET` hanya dipakai untuk handshake tes ke worker, bukan kredensial Firestore/Sheets.

### Integrasi bot ↔ web ↔ Google Sheets
- Firestore adalah sumber data tunggal. Web menulis transaksi/budget/wallet dengan `uid`, lalu worker bot membaca dokumen owner lewat `normalize.js`.
- Worker bot menerjemahkan transaksi owner ke Google Sheets (tab per bulan WITA + tab `Ringkasan`) dan mengirim embed ke `#spendly`, lalu menutup flag `syncedToDiscord` / `needsSheetUpdate`.
- Pertanyaan keuangan bebas di Discord dijawab dari `src/analytics.js` (hitungan deterministik), bukan dari angka yang dikarang LLM.
- Halaman **Akun → Integrasi Ekosistem** mengecek `/health` worker dan mengirim notifikasi tes ke `/webhook/test`.
- Provisioning Sheets sekali jalan: `node index.js --setup-sheets` dari folder `spendly-bot`.

### Perintah Lain

```bash
npm run build    # Produksi ke dist/ (wajib lolos tanpa error)
npm run preview  # Pratinjau hasil build
```

## Struktur Proyek

```
spendly-web/
├── design-refs/            # Mockup desain (referensi visual)
├── src/
│   ├── components/         # BaseModal, AppLayout, *Modal (transaksi/wallet/budget/CSV)
│   ├── composables/        # useAnimatedNumber
│   ├── firebase/           # Inisialisasi Auth + Firestore + env check
│   ├── router/             # Rute & guard autentikasi
│   ├── stores/             # Pinia: auth, wallets, transactions, budgets
│   ├── utils/              # format (IDR/tanggal/periode), categories
│   ├── views/              # Login, Dashboard, Wallets, Transactions, Budgets, Account
│   ├── App.vue
│   └── main.js
├── AGENTS.md               # Standar eksekusi & konvensi coding
├── DESIGN.md               # Blueprint sistem desain (token, komponen)
├── PRD.md                  # Kontrak skema data & aturan bisnis
└── vite.config.js
```

## Model Data Firestore

Semua kueri difilter ketat `where('uid', '==', currentUser.uid)` — kontrak lengkap di [`PRD.md`](PRD.md) bagian 4.

| Koleksi | ID | Ringkasan field |
| --- | --- | --- |
| `users` | `uid` | `email`, `displayName`, `isOwner`, `discordId`, `createdAt` |
| `wallets` | auto | `uid`, `name`, `type` (`Bank`/`E-Wallet`/`Tunai`), `balance`, `color`, `createdAt` |
| `transactions` | auto | `uid`, `walletId`, `toWalletId`, `type` (`income`/`expense`/`transfer`), `amount`, `category`, `description`, `method`, `source`, `timestamp`, `syncedToDiscord`, `needsSheetUpdate`, `isDeleted` |
| `budgets` | auto | `uid`, `category`, `icon`, `limitAmount`, `currentSpend`, `period` (`YYYY-MM`) |

**Aturan inti:** income menambah `wallet.balance`; expense mengurangkan `balance` + menambah `budgets.currentSpend` periode aktif; transfer memindahkan saldo antar wallet dalam satu `writeBatch` dan **tidak** pernah menyentuh budget.

## Contoh Aturan Keamanan Firestore

Sesuaikan dengan kebutuhan produksi (mis. aturan tambahan untuk koleksi publik bot/sheet):

```js
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function isOwnerDoc() {
      return request.auth != null
        && request.auth.uid == resource.data.uid;
    }

    match /users/{uid} {
      allow read, write: if request.auth != null && request.auth.uid == uid;
    }

    match /wallets/{id} {
      allow read, write: if request.auth != null
        && (request.auth.uid == resource.data.uid
            || request.auth.uid == request.resource.data.uid);
    }

    match /transactions/{id} {
      allow read, write: if request.auth != null
        && (request.auth.uid == resource.data.uid
            || request.auth.uid == request.resource.data.uid);
    }

    match /budgets/{id} {
      allow read, write: if request.auth != null
        && (request.auth.uid == resource.data.uid
            || request.auth.uid == request.resource.data.uid);
    }
  }
}
```

## Pengembangan

Sebelum mengubah kode, baca wajib:

1. [`PRD.md`](PRD.md) — skema Firestore, isolasi `uid`/`isOwner`, aturan atomik saldo/budget.
2. [`DESIGN.md`](DESIGN.md) — kelas Tailwind token, pola modal terpusat, aturan mockup.
3. [`AGENTS.md`](AGENTS.md) — konvensi Vue 3 + Pinia, batas over-engineering, aturan build.

Konvensi singkat: Pinia setup store, listener `onSnapshot` dibersihkan saat logout, pembaharuan multi-dokumen selalu `writeBatch`/`increment`, format Rupiah via `src/utils/format.js`, dan tanpa library UI eksternal.
