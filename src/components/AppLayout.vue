<script setup>
import { ref, computed } from 'vue'
import { useRoute } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import { useWalletsStore } from '../stores/wallets'
import { useTransactionsStore } from '../stores/transactions'
import TransactionModal from './TransactionModal.vue'
import {
  LayoutDashboard,
  Wallet,
  ArrowLeftRight,
  PieChart,
  Plus,
  ChevronRight,
} from 'lucide-vue-next'

const route = useRoute()
const authStore = useAuthStore()
const walletsStore = useWalletsStore()
const transactionsStore = useTransactionsStore()

/* Quick-add transaksi dari tombol + header mobile */
const showQuickAdd = ref(false)
const quickAddSaving = ref(false)
const quickAddError = ref('')

function openQuickAdd() {
  /* Pastikan daftar wallet tersedia untuk dropdown (idempoten) */
  walletsStore.initWalletsListener()
  quickAddError.value = ''
  quickAddSaving.value = false
  showQuickAdd.value = true
}

async function handleQuickAddSave(payload) {
  quickAddError.value = ''
  quickAddSaving.value = true
  try {
    await transactionsStore.addTransaction(payload)
    showQuickAdd.value = false
  } catch (e) {
    quickAddError.value = e?.message || 'Gagal menyimpan transaksi'
  } finally {
    quickAddSaving.value = false
  }
}

/* Navigasi sidebar desktop & mobile */
const navItems = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/wallets', label: 'Wallets', icon: Wallet },
  { to: '/transactions', label: 'Transaksi', icon: ArrowLeftRight },
  { to: '/budgets', label: 'Budgeting', icon: PieChart },
]

/* Mobile bottom nav */
const bottomNavItems = [
  { to: '/', label: 'Home', icon: LayoutDashboard },
  { to: '/wallets', label: 'Wallets', icon: Wallet },
  { to: '/transactions', label: 'Transaksi', icon: ArrowLeftRight },
  { to: '/budgets', label: 'Budget', icon: PieChart },
]

/* Inisial nama user */
function getInitials(name) {
  if (!name) return '?'
  return name
    .split(' ')
    .filter(Boolean)
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2)
}

const currentTitle = computed(() => {
  if (route.path === '/account') return 'Pengaturan Akun'
  const match = navItems.find(
    (i) => route.path === i.to || (i.to !== '/' && route.path.startsWith(i.to))
  )
  return match ? match.label : 'Spendly'
})
</script>

<template>
  <div class="min-h-screen bg-[#09090B] text-[#FAFAFA]">
    <!-- ============================================================
         DESKTOP SIDEBAR (md: ke atas, fixed 230px)
         ============================================================ -->
    <aside
      class="hidden md:flex fixed inset-y-0 left-0 w-[230px] bg-[#111113] border-r border-[#222226] flex-col justify-between p-4 z-30"
    >
      <div>
        <!-- Brand logo -->
        <div class="flex items-center gap-2.5 mb-8 px-2">
          <div class="w-8 h-8 bg-[#09090B] border border-[#222226] rounded-lg flex items-center justify-center">
            <span class="text-[#FAFAFA] text-xs font-semibold tracking-tight">S</span>
          </div>
          <span class="text-[#FAFAFA] text-base font-semibold tracking-tight">Spendly</span>
        </div>

        <!-- Vertikal Menu -->
        <nav class="space-y-1" aria-label="Navigasi Utama">
          <router-link
            v-for="item in navItems"
            :key="item.to"
            :to="item.to"
            class="flex items-center gap-3 px-3 py-2.5 rounded-lg transition-colors"
            :class="
              (item.to === '/' && route.path === '/') ||
              (item.to !== '/' && route.path.startsWith(item.to))
                ? 'bg-[#18181B] text-[#FAFAFA] border border-[#2E2E32]'
                : 'text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-[#18181B]/50'
            "
          >
            <component :is="item.icon" class="w-5 h-5 flex-shrink-0" />
            <span class="text-sm font-medium">{{ item.label }}</span>
          </router-link>
        </nav>
      </div>

      <!-- Bottom Profile Trigger -->
      <div class="pt-4 border-t border-[#222226]">
        <router-link
          to="/account"
          class="flex items-center gap-3 p-2 rounded-lg hover:bg-[#18181B] transition-colors group"
        >
          <div
            class="w-9 h-9 rounded-full bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center flex-shrink-0"
          >
            <span class="text-emerald-400 text-xs font-semibold">
              {{ getInitials(authStore.user?.displayName) }}
            </span>
          </div>
          <div class="flex-1 min-w-0">
            <p class="text-[#FAFAFA] text-sm font-medium truncate group-hover:text-emerald-400 transition-colors">
              {{ authStore.user?.displayName || 'Pengguna' }}
            </p>
            <p class="text-[#71717A] text-[11px] truncate">
              {{ authStore.user?.email }}
            </p>
          </div>
          <ChevronRight class="w-4 h-4 text-[#71717A] flex-shrink-0" />
        </router-link>
      </div>
    </aside>

    <!-- ============================================================
         MOBILE STICKY TOP HEADER (< md)
         ============================================================ -->
    <header
      class="md:hidden fixed top-0 inset-x-0 z-40 h-14 px-4 bg-[#111113]/90 backdrop-blur border-b border-[#222226] flex items-center justify-between"
    >
      <!-- Avatar kiri -> /account -->
      <router-link to="/account" class="flex-shrink-0">
        <div
          class="w-8 h-8 rounded-full bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center"
        >
          <span class="text-emerald-400 text-xs font-semibold">
            {{ getInitials(authStore.user?.displayName) }}
          </span>
        </div>
      </router-link>

      <!-- Judul halaman aktif -->
      <h1 class="text-[#FAFAFA] text-sm font-semibold truncate px-2">
        {{ currentTitle }}
      </h1>

      <!-- Tombol quick add transaksi (+ bulat putih) -->
      <button
        type="button"
        class="flex-shrink-0 w-8 h-8 rounded-full bg-[#FAFAFA] text-[#09090B] flex items-center justify-center hover:bg-zinc-200 active:scale-95 transition-all shadow"
        aria-label="Tambah Transaksi Cepat"
        @click="openQuickAdd"
      >
        <Plus class="w-4 h-4" />
      </button>
    </header>

    <!-- ============================================================
         AREA KONTEN UTAMA & ROUTE TRANSITION
         ============================================================ -->
    <div class="md:pl-[230px] min-h-screen bg-[#09090B] text-[#FAFAFA]">
      <main class="max-w-6xl mx-auto px-4 pt-16 pb-24 md:p-6 lg:p-8">
        <router-view v-slot="{ Component }">
          <transition name="page-fade" mode="out-in">
            <component :is="Component" />
          </transition>
        </router-view>
      </main>
    </div>

    <!-- ============================================================
         MOBILE FIXED BOTTOM NAV (< md)
         ============================================================ -->
    <nav
      class="md:hidden fixed bottom-0 inset-x-0 z-40 h-16 bg-[#111113] border-t border-[#222226] grid grid-cols-4"
      aria-label="Navigasi Bawah Mobile"
    >
      <router-link
        v-for="item in bottomNavItems"
        :key="item.to"
        :to="item.to"
        class="flex flex-col items-center justify-center gap-1 px-1 transition-colors"
        :class="
          (item.to === '/' && route.path === '/') ||
          (item.to !== '/' && route.path.startsWith(item.to))
            ? 'text-emerald-400 font-semibold'
            : 'text-[#71717A] hover:text-[#FAFAFA]'
        "
      >
        <component :is="item.icon" class="w-5 h-5" />
        <span class="text-[10px]">{{ item.label }}</span>
      </router-link>
    </nav>

    <!-- Modal transaksi cepat dari tombol + header -->
    <TransactionModal
      :open="showQuickAdd"
      :saving="quickAddSaving"
      :error="quickAddError"
      @close="showQuickAdd = false"
      @save="handleQuickAddSave"
    />
  </div>
</template>

<style scoped>
/* Transition page-fade: 150ms fade + 4px vertical slide */
.page-fade-enter-active,
.page-fade-leave-active {
  transition: opacity 150ms ease, transform 150ms ease;
}

.page-fade-enter-from {
  opacity: 0;
  transform: translateY(4px);
}

.page-fade-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}
</style>