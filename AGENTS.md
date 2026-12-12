# AGENTS.md — OpenCode Execution & Coding Standards

## 1. Mandatory Reference Files
Before writing or modifying any code, always read:
- `PRD.md` for Firestore data schemas, role isolation (`uid` & `isOwner`), and atomic balance/budget rules.
- `DESIGN.md` for exact Obsidian Monochrome Tailwind classes, Centered Blurred Modal patterns (`<BaseModal>`), and mockup cleanup rules (NO `PRO` badges, NO `Cmd+K` global search, NO fake account numbers).
- `design-refs/*.png` for visual layout fidelity.

## 2. Vue 3 & Pinia Coding Conventions ("Caveman" Minimalism)
- **Components:** Use Vue 3 `<script setup>` Composition API exclusively. Keep components concise, single-purpose, and flat under `src/components/` and `src/views/`.
- **State Management:** Use Pinia Setup Stores (`export const useXStore = defineStore('x', () => { ... })`) inside `src/stores/`.
- **Firebase Usage:** Import `auth`, `db`, and `googleProvider` strictly from `src/firebase/index.js`. Use `onSnapshot` for real-time listeners (clean up listeners on logout) and `writeBatch` / `increment` for multi-document updates (wallet balance + transaction + budget spend).
- **Formatting Helpers:** Create a lightweight `src/utils/format.js` for Rupiah currency formatting (`new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })`) and date formatting.
- **No Over-Engineering:** Avoid external UI libraries (no Vuetify, Element Plus, or Chart.js). Build all modals, progress bars, stacked proportion bars, and weekly grouped bar charts with pure Vue 3 + Tailwind CSS v3 + `lucide-vue-next`.

## 3. Discord Bots — Hosting & Monitoring (24/7, free, no card)
Tiga bot (`taskja-bot`, `spendly-bot`, `blacksun-coleader`) sudah **dikonsolidasikan ke satu server X Systems Hosting** dan jalan 24/7 via PM2 (`pm2-runtime`). **Tidak perlu ping/keep-alive.** Sumber kebenaran ops: `Discord/BOT_OPS.md` — kalau user bilang **"cek bot"**, ikuti file itu, baca status + console panel, lalu laporkan hidup/mati.

| Item | Nilai |
|---|---|
| Host | X Systems Hosting (Pterodactyl/Hydrodactyl), server `BlackSun Bot` (`e33fbb98`) |
| Panel | `https://panel.xsystemshosting.com/server/e33fbb98` (login di `https://xsystemshosting.com/login`) |
| IP:Port (satu-satunya allocation) | `195.123.189.238:25848` |
| Proses PM2 | `taskja-bot`, `spendly-worker` (Spendly Finance Bot), `coleader-agent` — diatur `ecosystem.config.js` di root container |
| Health spendly-bot | `http://195.123.189.238:25848/health` |

- **Kredensial** ada di `.env` tiap repo (jangan di-commit, jangan paste ke chat/support).
- **spendly-bot**: health listen di `PORT=25848` (diset lewat `env` di `ecosystem.config.js` server — panel hanya menyuntikkan `SERVER_PORT`, bukan `PORT`; `.env` bot hanya berisi `WEBHOOK_PORT=3001`). Jangan kembalikan ke port lama Wispbyte (`78.154.103.22:10265`) — server Wispbyte & FadeHost sudah **dihapus**.
- **Web → bot**: production memakai proxy serverless `api/bot.js`; env Vercel `SPENDLY_API_URL=http://195.123.189.238:25848` (Production) yang dipakai. Perubahan env wajib redeploy.
- **Deploy ulang**: X Systems panel → Files → edit/upload file di `/home/container/<folder-bot>/` → Restart server. Untuk taskja-bot ada catatan duplikat lokal-vs-server di `BOT_OPS.md` — jangan jalankan pm2 lokal untuk bot yang sama.