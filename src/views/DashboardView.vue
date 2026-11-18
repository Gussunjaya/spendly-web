<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import { useWalletsStore } from '../stores/wallets'
import { useTransactionsStore } from '../stores/transactions'
import { useBudgetsStore } from '../stores/budgets'
import {
  formatIDR,
  formatDate,
  toDate,
  periodOf,
  getCurrentPeriod,
  toLocalISODate,
} from '../utils/format'
import { useAnimatedNumber } from '../composables/useAnimatedNumber'
import WalletModal from '../components/WalletModal.vue'
import TransactionModal from '../components/TransactionModal.vue'
import {
  Download,
  Plus,
  Wallet as WalletIcon,
  ArrowDownLeft,
  ArrowUpRight,
  Inbox,
  PieChart,
} from 'lucide-vue-next'

const router = useRouter()
const authStore = useAuthStore()
const walletsStore = useWalletsStore()
const transactionsStore = useTransactionsStore()
const budgetsStore = useBudgetsStore()

/* --------------------------------------------------------------
   Listener real-time: wallets, transactions, budgets
   -------------------------------------------------------------- */
function initListeners() {
  walletsStore.initWalletsListener()
  transactionsStore.initTransactionsListener()
  budgetsStore.initBudgetsListener()
}

function stopListeners() {
  walletsStore.stopListener()
  transactionsStore.stopListener()
  budgetsStore.stopListener()
}

onMounted(() => {
  if (authStore.user) initListeners()
})

watch(
  () => authStore.user?.uid,
  (uid) => {
    if (uid) initListeners()
    else stopListeners()
  }
)

const initialLoading = computed(
  () => walletsStore.loading || transactionsStore.loading || budgetsStore.loading
)

/* Empty state hanya setelah loading selesai & benar-benar tanpa wallet */
const isEmpty = computed(() => !initialLoading.value && walletsStore.wallets.length === 0)

/* --------------------------------------------------------------
   Kartu metrik
   -------------------------------------------------------------- */
const animatedTotal = useAnimatedNumber(computed(() => walletsStore.totalLiquidity), {
  duration: 600,
})

const monthStats = computed(() => {
  const period = getCurrentPeriod()
  let income = 0
  let expense = 0
  let incomeCount = 0
  let expenseCount = 0
  for (const tx of transactionsStore.transactions) {
    if (periodOf(tx.timestamp) !== period) continue
    const amt = Number(tx.amount) || 0
    if (tx.type === 'income') {
      income += amt
      incomeCount++
    } else if (tx.type === 'expense') {
      expense += amt
      expenseCount++
    }
    /* transfer tidak dihitung sebagai pemasukan/pengeluaran */
  }
  return { income, expense, incomeCount, expenseCount }
})

const monthLabel = computed(() =>
  new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(new Date())
)

/* --------------------------------------------------------------
   Arus kas — rentang dapat dipilih: Harian / Mingguan / Bulanan / Tahunan
   -------------------------------------------------------------- */
const flowModes = [
  { key: 'day', label: 'Harian' },
  { key: 'week', label: 'Mingguan' },
  { key: 'month', label: 'Bulanan' },
  { key: 'year', label: 'Tahunan' },
]
const flowMode = ref('week')

const weekdayShortFmt = new Intl.DateTimeFormat('id-ID', { weekday: 'short' })
const monthShortFmt = new Intl.DateTimeFormat('id-ID', { month: 'short' })
const monthLongFmt = new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' })

const flowSeries = computed(() => {
  const mode = flowMode.value
  const txs = transactionsStore.transactions
  const now = new Date()

  if (mode === 'day') {
    /* 7 hari terakhir (D-6 … hari ini), dikelompokkan per tanggal lokal */
    const groups = []
    const index = new Map()
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i)
      const key = toLocalISODate(d)
      const group = {
        key,
        label: weekdayShortFmt.format(d),
        full: formatDate(d),
        income: 0,
        expense: 0,
      }
      index.set(key, group)
      groups.push(group)
    }
    for (const tx of txs) {
      if (tx.type !== 'income' && tx.type !== 'expense') continue
      const g = index.get(toLocalISODate(tx.timestamp))
      if (g) g[tx.type] += Number(tx.amount) || 0
    }
    return {
      title: 'Arus Kas Harian',
      subtitle: '7 hari terakhir',
      netLabel: 'Selisih 7 hari',
      groups,
    }
  }

  if (mode === 'week') {
    /* Minggu 1–4 pada bulan berjalan (hari 29–31 masuk Minggu 4) */
    const period = getCurrentPeriod()
    const groups = ['Minggu 1', 'Minggu 2', 'Minggu 3', 'Minggu 4'].map((label) => ({
      label,
      full: `${label} • ${monthLabel.value}`,
      income: 0,
      expense: 0,
    }))
    for (const tx of txs) {
      if (periodOf(tx.timestamp) !== period) continue
      if (tx.type !== 'income' && tx.type !== 'expense') continue
      const day = toDate(tx.timestamp).getDate()
      const g = groups[Math.min(Math.floor((day - 1) / 7), 3)]
      g[tx.type] += Number(tx.amount) || 0
    }
    return {
      title: 'Arus Kas Mingguan',
      subtitle: `Minggu 1–4 • ${monthLabel.value}`,
      netLabel: 'Selisih bulan ini',
      groups,
    }
  }

  if (mode === 'month') {
    /* 6 bulan terakhir: bulan ini mundur 5 bulan */
    const groups = []
    const index = new Map()
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
      const key = periodOf(d)
      const group = {
        key,
        label: monthShortFmt.format(d),
        full: monthLongFmt.format(d),
        income: 0,
        expense: 0,
      }
      index.set(key, group)
      groups.push(group)
    }
    for (const tx of txs) {
      if (tx.type !== 'income' && tx.type !== 'expense') continue
      const g = index.get(periodOf(tx.timestamp))
      if (g) g[tx.type] += Number(tx.amount) || 0
    }
    return {
      title: 'Arus Kas Bulanan',
      subtitle: '6 bulan terakhir',
      netLabel: 'Selisih 6 bulan',
      groups,
    }
  }

  /* Tahunan: 5 tahun terakhir */
  const groups = []
  const index = new Map()
  for (let i = 4; i >= 0; i--) {
    const year = String(now.getFullYear() - i)
    const group = { key: year, label: year, full: year, income: 0, expense: 0 }
    index.set(year, group)
    groups.push(group)
  }
  for (const tx of txs) {
    if (tx.type !== 'income' && tx.type !== 'expense') continue
    const g = index.get(String(toDate(tx.timestamp).getFullYear()))
    if (g) g[tx.type] += Number(tx.amount) || 0
  }
  return {
    title: 'Arus Kas Tahunan',
    subtitle: '5 tahun terakhir',
    netLabel: 'Selisih 5 tahun',
    groups,
  }
})

/* Grup padat (>4) memakai batang & jarak lebih sempit agar muat di mobile */
const denseChart = computed(() => flowSeries.value.groups.length > 4)

const chartMax = computed(() =>
  Math.max(...flowSeries.value.groups.flatMap((g) => [g.income, g.expense]), 1)
)

const hasFlow = computed(() => flowSeries.value.groups.some((g) => g.income > 0 || g.expense > 0))

/* Selisih dihitung dari rentang aktif, bukan bulan berjalan */
const netFlow = computed(() =>
  flowSeries.value.groups.reduce((sum, g) => sum + g.income - g.expense, 0)
)

const chartAria = computed(() =>
  flowSeries.value.groups
    .map((g) => `${g.full}: masuk ${formatIDR(g.income)}, keluar ${formatIDR(g.expense)}`)
    .join('; ')
)

/* Animasi batang tumbuh dari 0: saat data siap & saat rentang berganti */
const barsReady = ref(false)

function animateBars() {
  barsReady.value = false
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      barsReady.value = true
    })
  )
}

watch(
  initialLoading,
  (loading) => {
    if (loading) return
    animateBars()
  },
  { immediate: true }
)

watch(flowMode, () => animateBars())

function barHeight(value) {
  if (!barsReady.value || value <= 0) return '0%'
  return `${Math.max((value / chartMax.value) * 100, 4)}%`
}

/* --------------------------------------------------------------
   Sorotan budget (maks 3 kategori % tertinggi)
   -------------------------------------------------------------- */
const budgetHighlights = computed(() => budgetsStore.periodBudgets.slice(0, 3))

const STATUS = {
  safe: { cls: 'text-emerald-400', bar: 'bg-emerald-400' },
  warning: { cls: 'text-amber-400', bar: 'bg-amber-400' },
  over: { cls: 'text-red-400', bar: 'bg-red-400' },
}

function budgetBarWidth(b) {
  if (!barsReady.value) return '0%'
  return `${Math.min(Math.max(b.percentage, 0), 100)}%`
}

function budgetRemainLabel(b) {
  if (b.remaining < 0) return `Defisit ${formatIDR(Math.abs(b.remaining))}`
  return `Sisa ${formatIDR(b.remaining)}`
}

/* --------------------------------------------------------------
   Aktivitas terbaru (6 baris terakhir)
   -------------------------------------------------------------- */
const latestTransactions = computed(() => transactionsStore.transactions.slice(0, 6))

function walletName(id) {
  return walletsStore.wallets.find((w) => w.id === id)?.name || '-'
}

function walletColor(id) {
  return walletsStore.wallets.find((w) => w.id === id)?.color || '#52525B'
}

function signedAmount(tx) {
  const amt = formatIDR(Number(tx.amount) || 0)
  return tx.type === 'income' ? `+${amt}` : `-${amt}`
}

function amountClass(tx) {
  if (tx.type === 'income') return 'text-emerald-400'
  if (tx.type === 'expense') return 'text-red-400'
  return 'text-[#A1A1AA]'
}

/* --------------------------------------------------------------
   Aksi & modal
   -------------------------------------------------------------- */
const showWalletModal = ref(false)
const walletError = ref('')
const savingWallet = ref(false)

const showAddModal = ref(false)
const addError = ref('')
const addSaving = ref(false)

function openAddWallet() {
  walletError.value = ''
  savingWallet.value = false
  showWalletModal.value = true
}

async function handleWalletSave(data) {
  walletError.value = ''
  savingWallet.value = true
  try {
    await walletsStore.addWallet(data)
    showWalletModal.value = false
  } catch (e) {
    walletError.value = e?.message || 'Gagal menyimpan wallet'
  } finally {
    savingWallet.value = false
  }
}

function openAddTransaction() {
  addError.value = ''
  addSaving.value = false
  showAddModal.value = true
}

async function handleAddSave(payload) {
  addError.value = ''
  addSaving.value = true
  try {
    await transactionsStore.addTransaction(payload)
    showAddModal.value = false
  } catch (e) {
    addError.value = e?.message || 'Gagal menyimpan transaksi'
  } finally {
    addSaving.value = false
  }
}

function handleExport() {
  transactionsStore.exportToCSV()
}

function goWallet(id) {
  router.push({ path: '/wallets', query: { selected: id } })
}
</script>

<template>
  <div class="min-h-screen bg-[#09090B] p-4 sm:p-6">
    <div class="max-w-6xl mx-auto">
      <!-- Header -->
      <div class="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-6">
        <div>
          <h1 class="text-[#FAFAFA] text-2xl font-semibold tracking-tight">Dashboard</h1>
          <p class="text-[#A1A1AA] text-sm mt-1">Ringkasan saldo, transaksi, dan anggaranmu.</p>
        </div>
        <div class="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            class="flex items-center gap-2 px-3.5 py-2.5 rounded-lg bg-[#18181B] border border-[#2E2E32] text-[#A1A1AA] text-sm font-medium hover:bg-[#27272A] hover:text-[#FAFAFA] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            :disabled="!transactionsStore.transactions.length"
            @click="handleExport"
          >
            <Download class="w-4 h-4" />
            Export CSV
          </button>
          <button
            type="button"
            class="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#FAFAFA] text-[#09090B] text-sm font-semibold hover:bg-zinc-200 transition-colors"
            @click="openAddTransaction"
          >
            <Plus class="w-4 h-4" />
            Tambah Transaksi
          </button>
        </div>
      </div>

      <!-- Skeleton loading awal (gelap, animate-pulse) -->
      <div v-if="initialLoading" class="space-y-6" aria-busy="true" aria-label="Memuat dashboard">
        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div
            v-for="i in 3"
            :key="i"
            class="h-32 bg-[#111113] border border-[#222226] rounded-xl animate-pulse"
          />
        </div>
        <div class="h-28 bg-[#111113] border border-[#222226] rounded-xl animate-pulse" />
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div
            class="lg:col-span-7 h-72 bg-[#111113] border border-[#222226] rounded-xl animate-pulse"
          />
          <div
            class="lg:col-span-5 h-72 bg-[#111113] border border-[#222226] rounded-xl animate-pulse"
          />
        </div>
        <div class="h-64 bg-[#111113] border border-[#222226] rounded-xl animate-pulse" />
      </div>

      <template v-else>
        <!-- Banner onboarding (empty state) -->
        <div
          v-if="isEmpty"
          class="mb-6 bg-[#111113] border border-[#222226] rounded-xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center gap-5"
        >
          <div class="flex-1 min-w-0">
            <div class="flex items-center gap-2 mb-2">
              <span class="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              <span class="text-[#71717A] text-[10px] uppercase tracking-widest font-medium">
                Langkah 1
              </span>
            </div>
            <h2 class="text-[#FAFAFA] text-base font-semibold">Buat wallet pertamamu</h2>
            <p class="text-[#A1A1AA] text-sm mt-1">
              Tambahkan rekening bank, e-wallet, atau uang tunai untuk mulai mencatat saldo tanpa
              koneksi API bank.
            </p>
          </div>
          <button
            type="button"
            class="flex-shrink-0 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#FAFAFA] text-[#09090B] text-sm font-semibold hover:bg-zinc-200 transition-colors"
            @click="openAddWallet"
          >
            <Plus class="w-4 h-4" />
            Tambah Wallet
          </button>
        </div>

        <!-- Row 1: kartu metrik -->
        <div class="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <div class="bg-[#111113] border border-[#222226] rounded-xl p-5">
            <div class="flex items-center justify-between gap-3">
              <p class="text-[#71717A] text-[10px] uppercase tracking-widest font-medium">
                Total Saldo Gabungan
              </p>
              <div
                class="w-8 h-8 rounded-lg bg-[#18181B] border border-[#222226] flex items-center justify-center flex-shrink-0"
              >
                <WalletIcon class="w-4 h-4 text-[#71717A]" />
              </div>
            </div>
            <p
              class="text-[#FAFAFA] text-2xl md:text-3xl font-semibold tabular-nums tracking-tight mt-1"
            >
              {{ formatIDR(animatedTotal) }}
            </p>
            <p class="text-[#71717A] text-xs mt-2 flex items-center gap-1.5">
              <span class="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              {{ walletsStore.wallets.length }} wallet aktif
            </p>
          </div>

          <div class="bg-[#111113] border border-[#222226] rounded-xl p-5">
            <div class="flex items-center justify-between gap-3">
              <p class="text-[#71717A] text-[10px] uppercase tracking-widest font-medium">
                Pemasukan Bulan Ini
              </p>
              <div
                class="w-8 h-8 rounded-lg bg-[#18181B] border border-[#222226] flex items-center justify-center flex-shrink-0"
              >
                <ArrowDownLeft class="w-4 h-4 text-emerald-400" />
              </div>
            </div>
            <p
              class="text-emerald-400 text-2xl md:text-3xl font-semibold tabular-nums tracking-tight mt-1"
            >
              +{{ formatIDR(monthStats.income) }}
            </p>
            <p class="text-[#71717A] text-xs mt-2">{{ monthStats.incomeCount }} transaksi masuk</p>
          </div>

          <div class="bg-[#111113] border border-[#222226] rounded-xl p-5">
            <div class="flex items-center justify-between gap-3">
              <p class="text-[#71717A] text-[10px] uppercase tracking-widest font-medium">
                Pengeluaran Bulan Ini
              </p>
              <div
                class="w-8 h-8 rounded-lg bg-[#18181B] border border-[#222226] flex items-center justify-center flex-shrink-0"
              >
                <ArrowUpRight class="w-4 h-4 text-red-400" />
              </div>
            </div>
            <p
              class="text-red-400 text-2xl md:text-3xl font-semibold tabular-nums tracking-tight mt-1"
            >
              -{{ formatIDR(monthStats.expense) }}
            </p>
            <p class="text-[#71717A] text-xs mt-2">
              {{ monthStats.expenseCount }} transaksi keluar
            </p>
          </div>
        </div>

        <!-- Row 2: strip wallets -->
        <div class="mb-6">
          <div class="flex items-center justify-between gap-4 mb-3">
            <div class="flex items-center gap-2">
              <span class="text-[#71717A] text-[11px] uppercase tracking-widest font-medium">
                Wallets
              </span>
              <span
                class="text-[#71717A] text-[11px] tabular-nums px-1.5 py-0.5 bg-[#18181B] border border-[#222226] rounded"
              >
                {{ walletsStore.wallets.length }}
              </span>
            </div>
            <router-link
              to="/wallets"
              class="text-[#71717A] hover:text-[#FAFAFA] text-xs transition-colors"
            >
              Kelola wallet →
            </router-link>
          </div>

          <div class="flex gap-4 overflow-x-auto pb-1">
            <button
              v-for="w in walletsStore.wallets"
              :key="w.id"
              type="button"
              class="flex-shrink-0 w-[240px] text-left bg-[#111113] border border-[#222226] rounded-xl p-4 hover:border-[#2E2E32] transition-colors"
              @click="goWallet(w.id)"
            >
              <div class="flex items-center justify-between gap-2">
                <div class="flex items-center gap-2.5 min-w-0">
                  <span
                    class="w-2.5 h-2.5 rounded-full flex-shrink-0"
                    :style="{ backgroundColor: w.color }"
                  />
                  <span class="text-[#FAFAFA] text-sm font-medium truncate">{{ w.name }}</span>
                </div>
                <span
                  class="text-[#71717A] text-[10px] uppercase tracking-wider px-1.5 py-0.5 border border-[#222226] rounded flex-shrink-0"
                >
                  {{ w.type }}
                </span>
              </div>
              <p class="text-[#52525B] text-[10px] uppercase tracking-widest mt-4">Saldo Tersedia</p>
              <p class="text-[#FAFAFA] text-lg font-semibold tabular-nums tracking-tight mt-1">
                {{ formatIDR(w.balance) }}
              </p>
            </button>

            <button
              type="button"
              class="flex-shrink-0 w-[240px] rounded-xl border border-dashed border-[#2E2E32] hover:border-[#3F3F46] flex flex-col items-center justify-center gap-2 min-h-[124px] text-[#71717A] hover:text-[#A1A1AA] transition-colors"
              @click="openAddWallet"
            >
              <span
                class="w-8 h-8 rounded-full bg-[#18181B] border border-[#222226] flex items-center justify-center"
              >
                <Plus class="w-4 h-4" />
              </span>
              <span class="text-xs font-medium">Tambah</span>
            </button>
          </div>
        </div>

        <!-- Row 3: arus kas + sorotan budget (hanya state aktif) -->
        <div v-if="!isEmpty" class="grid grid-cols-1 lg:grid-cols-12 gap-4 mb-6">
          <!-- Arus kas (rentang: harian / mingguan / bulanan / tahunan) -->
          <div class="lg:col-span-7 bg-[#111113] border border-[#222226] rounded-xl p-5">
            <div class="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
              <div class="min-w-0">
                <h2 class="text-[#FAFAFA] text-sm font-semibold">{{ flowSeries.title }}</h2>
                <p class="text-[#71717A] text-xs mt-0.5">{{ flowSeries.subtitle }}</p>
              </div>
              <!-- Pilihan rentang -->
              <div
                class="flex items-center gap-1 self-start bg-[#18181B] border border-[#222226] rounded-lg p-1"
                role="group"
                aria-label="Rentang arus kas"
              >
                <button
                  v-for="m in flowModes"
                  :key="m.key"
                  type="button"
                  class="px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors"
                  :class="
                    flowMode === m.key
                      ? 'bg-[#27272A] text-[#FAFAFA]'
                      : 'text-[#71717A] hover:text-[#A1A1AA]'
                  "
                  :aria-pressed="flowMode === m.key"
                  @click="flowMode = m.key"
                >
                  {{ m.label }}
                </button>
              </div>
            </div>

            <div class="mt-6 relative" role="img" :aria-label="chartAria">
              <div
                class="flex items-end justify-between"
                :class="denseChart ? 'gap-1 sm:gap-4' : 'gap-1.5 sm:gap-6'"
              >
                <div
                  v-for="(g, i) in flowSeries.groups"
                  :key="g.key || g.label"
                  class="group relative flex-1 flex flex-col items-center gap-2"
                >
                  <!-- Tooltip hover — edge-aware: bar pertama rata kiri,
                       bar terakhir rata kanan (centered menonjol keluar
                       viewport di layar sempit) -->
                  <div
                    class="pointer-events-none absolute bottom-full mb-2 opacity-0 group-hover:opacity-100 transition-opacity bg-[#18181B] border border-[#2E2E32] rounded-lg px-3 py-2 whitespace-nowrap z-10 text-left"
                    :class="
                      i === 0
                        ? 'left-0'
                        : i === flowSeries.groups.length - 1
                          ? 'right-0'
                          : 'left-1/2 -translate-x-1/2'
                    "
                  >
                    <p class="text-[10px] uppercase tracking-wider text-[#71717A]">
                      {{ g.full }}
                    </p>
                    <p class="text-[11px] text-emerald-400 tabular-nums mt-1">
                      Masuk {{ formatIDR(g.income) }}
                    </p>
                    <p class="text-[11px] text-red-400 tabular-nums mt-0.5">
                      Keluar {{ formatIDR(g.expense) }}
                    </p>
                  </div>
                  <div
                    class="w-full h-36 sm:h-40 flex items-end justify-center"
                    :class="denseChart ? 'gap-1' : 'gap-1.5'"
                  >
                    <div
                      class="rounded-t-md bg-emerald-400 transition-all duration-500 ease-out motion-reduce:transition-none"
                      :class="denseChart ? 'w-3 sm:w-5' : 'w-4 sm:w-6'"
                      :style="{ height: barHeight(g.income) }"
                    />
                    <div
                      class="rounded-t-md bg-red-400 transition-all duration-500 ease-out motion-reduce:transition-none"
                      :class="denseChart ? 'w-3 sm:w-5' : 'w-4 sm:w-6'"
                      :style="{ height: barHeight(g.expense) }"
                    />
                  </div>
                  <span class="text-[#71717A] text-[11px]">{{ g.label }}</span>
                </div>
              </div>

              <p
                v-if="!hasFlow"
                class="absolute inset-x-0 top-0 h-36 sm:h-40 flex items-center justify-center text-[#71717A] text-xs pointer-events-none"
              >
                Belum ada arus kas pada rentang ini
              </p>
            </div>

            <div
              class="mt-5 pt-4 border-t border-[#222226] flex items-center justify-between gap-3 text-xs flex-wrap"
            >
              <div class="flex items-center gap-3 text-[11px] text-[#A1A1AA]">
                <span class="flex items-center gap-1.5">
                  <span class="w-2 h-2 rounded-full bg-emerald-400" />Masuk
                </span>
                <span class="flex items-center gap-1.5">
                  <span class="w-2 h-2 rounded-full bg-red-400" />Keluar
                </span>
              </div>
              <span class="text-[#71717A]">
                {{ flowSeries.netLabel }}
                <span
                  class="font-semibold tabular-nums ml-1"
                  :class="netFlow >= 0 ? 'text-emerald-400' : 'text-red-400'"
                >
                  {{ netFlow >= 0 ? '+' : '-' }}{{ formatIDR(Math.abs(netFlow)) }}
                </span>
              </span>
            </div>
          </div>

          <!-- Sorotan budget -->
          <div class="lg:col-span-5 bg-[#111113] border border-[#222226] rounded-xl p-5 flex flex-col">
            <div class="flex items-center justify-between gap-4">
              <div>
                <h2 class="text-[#FAFAFA] text-sm font-semibold">Sorotan Budget</h2>
                <p class="text-[#71717A] text-xs mt-0.5">Pemakaian tertinggi bulan ini</p>
              </div>
              <router-link
                to="/budgets"
                class="text-[#A1A1AA] hover:text-[#FAFAFA] text-xs transition-colors flex-shrink-0"
              >
                Kelola Budget →
              </router-link>
            </div>

            <div v-if="budgetHighlights.length" class="mt-5 space-y-5 flex-1">
              <div v-for="b in budgetHighlights" :key="b.id">
                <div class="flex items-baseline justify-between gap-3">
                  <p class="text-[#FAFAFA] text-sm font-medium truncate">{{ b.category }}</p>
                  <p class="text-[#71717A] text-xs tabular-nums flex-shrink-0">
                    {{ formatIDR(b.currentSpend) }} / {{ formatIDR(b.limitAmount) }}
                  </p>
                </div>
                <div class="mt-2 h-1.5 w-full rounded-full bg-[#18181B] overflow-hidden">
                  <div
                    class="h-full rounded-full transition-all duration-500 ease-out motion-reduce:transition-none"
                    :class="STATUS[b.status].bar"
                    :style="{ width: budgetBarWidth(b) }"
                  />
                </div>
                <div class="mt-1.5 flex items-center justify-between gap-3 text-[11px]">
                  <span class="text-[#71717A] tabular-nums">{{ b.percentage }}% terpakai</span>
                  <span class="font-semibold tabular-nums" :class="STATUS[b.status].cls">
                    {{ budgetRemainLabel(b) }}
                  </span>
                </div>
              </div>
            </div>

            <div
              v-else
              class="mt-5 flex-1 flex flex-col items-center justify-center text-center py-6"
            >
              <div
                class="w-10 h-10 rounded-lg bg-[#18181B] border border-[#222226] flex items-center justify-center"
              >
                <PieChart class="w-5 h-5 text-[#52525B]" />
              </div>
              <p class="text-[#A1A1AA] text-sm mt-3">Belum ada anggaran bulan ini</p>
              <p class="text-[#71717A] text-xs mt-1">
                Tetapkan batas per kategori agar pengeluaran tetap terkendali.
              </p>
              <router-link
                to="/budgets"
                class="mt-4 px-4 py-2 rounded-lg bg-[#18181B] border border-[#2E2E32] text-[#A1A1AA] text-sm font-medium hover:bg-[#27272A] hover:text-[#FAFAFA] transition-colors"
              >
                Buat Anggaran
              </router-link>
            </div>
          </div>
        </div>

        <!-- Row 4: Aktivitas terbaru -->
        <div class="bg-[#111113] border border-[#222226] rounded-xl overflow-hidden">
          <div class="flex items-center justify-between gap-4 p-5 pb-4">
            <div>
              <h2 class="text-[#FAFAFA] text-sm font-semibold">Aktivitas Terbaru</h2>
              <p class="text-[#71717A] text-xs mt-0.5">
                {{ latestTransactions.length }} transaksi terakhir
              </p>
            </div>
            <router-link
              to="/transactions"
              class="text-[#A1A1AA] hover:text-[#FAFAFA] text-xs transition-colors flex-shrink-0"
            >
              Lihat Semua →
            </router-link>
          </div>

          <template v-if="latestTransactions.length">
            <!-- Kepala kolom (lg ke atas) -->
            <div
              class="hidden lg:flex items-center gap-4 px-5 py-2 border-y border-[#222226] bg-[#09090B]/40 text-[#71717A] text-[10px] uppercase tracking-widest font-medium"
            >
              <span class="w-[104px] flex-shrink-0">Tanggal</span>
              <span class="flex-1 min-w-0">Deskripsi</span>
              <span class="w-[110px] flex-shrink-0">Wallet</span>
              <span class="w-[110px] flex-shrink-0">Kategori</span>
              <span class="w-[120px] flex-shrink-0 text-right">Jumlah</span>
            </div>

            <TransitionGroup tag="div" name="tx" class="divide-y divide-[#222226]">
              <div
                v-for="tx in latestTransactions"
                :key="tx.id"
                class="flex items-center gap-3 sm:gap-4 px-5 py-3.5 hover:bg-[#18181B]/40 transition-colors"
              >
                <span
                  class="hidden lg:block w-[104px] flex-shrink-0 text-[#71717A] text-xs tabular-nums"
                >
                  {{ formatDate(tx.timestamp) }}
                </span>
                <div class="flex-1 min-w-0">
                  <div class="flex items-center gap-2">
                    <span
                      class="w-1.5 h-1.5 rounded-full flex-shrink-0"
                      :style="{ backgroundColor: walletColor(tx.walletId) }"
                    />
                    <p class="text-[#FAFAFA] text-sm truncate">
                      {{ tx.description || tx.category }}
                    </p>
                  </div>
                  <p class="lg:hidden text-[#71717A] text-[11px] mt-1 truncate">
                    {{ formatDate(tx.timestamp) }} · {{ walletName(tx.walletId) }} ·
                    {{ tx.category }}
                  </p>
                </div>
                <span class="hidden lg:block w-[110px] flex-shrink-0 text-[#A1A1AA] text-xs truncate">
                  {{ walletName(tx.walletId) }}
                </span>
                <span class="hidden lg:block w-[110px] flex-shrink-0 text-[#71717A] text-xs truncate">
                  {{ tx.category }}
                </span>
                <span
                  class="flex-shrink-0 text-sm font-semibold tabular-nums tracking-tight text-right"
                  :class="amountClass(tx)"
                >
                  {{ signedAmount(tx) }}
                </span>
              </div>
            </TransitionGroup>
          </template>

          <!-- Empty state transaksi -->
          <div v-else class="p-8 flex flex-col items-center text-center">
            <div
              class="w-12 h-12 rounded-xl bg-[#18181B] border border-[#222226] flex items-center justify-center"
            >
              <Inbox class="w-5 h-5 text-[#52525B]" />
            </div>
            <p class="text-[#FAFAFA] text-sm font-medium mt-4">Belum ada transaksi</p>
            <p class="text-[#71717A] text-xs mt-1 max-w-sm">
              Pemasukan dan pengeluaran yang kamu catat akan tampil di sini beserta ringkasannya.
            </p>
            <button
              type="button"
              class="mt-4 flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#FAFAFA] text-[#09090B] text-sm font-semibold hover:bg-zinc-200 transition-colors"
              @click="openAddTransaction"
            >
              <Plus class="w-4 h-4" />
              Tambah Transaksi
            </button>
          </div>
        </div>
      </template>

      <!-- Modals -->
      <WalletModal
        :open="showWalletModal"
        :saving="savingWallet"
        :error="walletError"
        @close="showWalletModal = false"
        @save="handleWalletSave"
      />
      <TransactionModal
        :open="showAddModal"
        :saving="addSaving"
        :error="addError"
        @close="showAddModal = false"
        @save="handleAddSave"
      />
    </div>
  </div>
</template>

<style scoped>
/* Transisi baris aktivitas: fade + slide halus */
.tx-enter-active {
  transition: opacity 200ms ease, transform 200ms ease;
}

.tx-leave-active {
  transition: opacity 150ms ease, transform 150ms ease;
}

.tx-enter-from {
  opacity: 0;
  transform: translateY(-4px);
}

.tx-leave-to {
  opacity: 0;
  transform: translateY(4px);
}

.tx-move {
  transition: transform 200ms ease;
}
</style>
