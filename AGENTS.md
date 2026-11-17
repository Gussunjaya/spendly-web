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