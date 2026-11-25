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
Dua bot Discord jalan 24/7 di host gratis. **Tidak perlu ping/keep-alive.** Kalau user bilang **"cek bot"**, buka panel di bawah, baca status + console, lalu laporkan hidup/mati.

| Bot | Host | Panel | Health URL | Repo lokal |
|---|---|---|---|---|
| `spendly-bot` (Spendly Finance Bot) | Wispbyte (EU, node FREE-EU-RO-17) | `https://wispbyte.com/client/servers/18354516/console` | `http://78.154.103.22:10265/health` | `C:\Users\user\Documents\Workspace\Discord\spendly-bot` |
| `blacksun-coleader` (Markas Blacksun Co-Leader) | FadeHost (NA) | `https://laplace.fadehost.com/bots/bot_3491c945bae64f2bbb9e655f7bfeca8d` | `https://blacksun-coleader.fadehost.app/health` | `C:\Users\user\Documents\Workspace\Discord\blacksun-coleader` |

- **Kredensial** ada di `.env` tiap repo (jangan di-commit, jangan paste ke chat/support).
- **spendly-bot**: `PORT=10265` (health, dipublik) + `WEBHOOK_PORT=3001` (webhook/internal). Panel Wispbyte: Configuration → Environment.
- **Kewajiban Wispbyte**: login panel **minimal 1 kali / 14 hari**, kalau tidak server dianggap inactive.
- **blacksun-coleader**: FadeHost set `PORT=8080`; web address `https://blacksun-coleader.fadehost.app` + health check path `/health` (FadeHost ping tiap 5 mnt, auto-restart setelah 3 gagal, kirim notifikasi).
- **FadeHost free tier sleep saat idle** — dijaga tetap bangun oleh health check/ping tiap 5 menit. Jangan matikan web address kalau tidak perlu.
- **Monitoring otomatis**: UptimeRobot (HTTP ping tiap 5 mnt ke dua URL health di atas) + FadeHost Notifications (crash/back-online/stopped → email & Discord webhook).
- **Deploy ulang**: Wispbyte lewat Files/Environment + Restart; FadeHost lewat Files → upload zip → Deploy.