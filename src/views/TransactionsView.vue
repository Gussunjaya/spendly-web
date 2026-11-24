<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useTransactionsStore } from '../stores/transactions'
import { useWalletsStore } from '../stores/wallets'
import { useAuthStore } from '../stores/auth'
import { formatIDR, formatDate, formatTime } from '../utils/format'
import { useAnimatedNumber } from '../composables/useAnimatedNumber'
import BaseModal from '../components/BaseModal.vue'
import TransactionModal from '../components/TransactionModal.vue'
import ImportCsvModal from '../components/ImportCsvModal.vue'
import {
  Search,
  Download,
  Upload,
  Plus,
  Pencil,
  Trash2,
  ArrowRight,
  Check,
  FileText,
  Inbox,
  Lightbulb,
} from 'lucide-vue-next'

const transactionsStore = useTransactionsStore()
const walletsStore = useWalletsStore()
const authStore = useAuthStore()
const router = useRouter()

/* --------------------------------------------------------------
   Modal state
   -------------------------------------------------------------- */
const showAddModal = ref(false)
const showImportModal = ref(false)
const showEditModal = ref(false)
const editingTx = ref(null)
const addSaving = ref(false)
const editSaving = ref(false)
const importSaving = ref(false)
const addError = ref('')
const editError = ref('')
const importError = ref('')

/* Hapus transaksi: konfirmasi modal (tanpa alert native) */
const pendingDelete = ref(null)
const deleteSaving = ref(false)
const deleteError = ref('')

/* Notifikasi sukses setelah impor */
const successNotice = ref('')
let noticeTimer = null

/* Drag & drop CSV dari level halaman */
const dragActive = ref(false)

/* --------------------------------------------------------------
   Listener real-time (transaksi + wallet untuk nama dompet)
   -------------------------------------------------------------- */
function initListeners() {
  transactionsStore.initTransactionsListener()
  walletsStore.initWalletsListener()
}

function stopListeners() {
  transactionsStore.stopListener()
  walletsStore.stopListener()
}

onMounted(() => {
  if (authStore.user) initListeners()
})

watch(
  () => authStore.user?.uid,
  (uid, oldUid) => {
    if (uid && !oldUid) initListeners()
    else if (!uid && oldUid) stopListeners()
  }
)

/* --------------------------------------------------------------
   Ringkasan beranimasi — angka ikut bergerak menjawab perubahan filter
   -------------------------------------------------------------- */
const stats = computed(() => transactionsStore.summaryStats)
const animIncome = useAnimatedNumber(computed(() => stats.value.totalIncome))
const animExpense = useAnimatedNumber(computed(() => stats.value.totalExpense))
const animNet = useAnimatedNumber(computed(() => stats.value.netDifference))

const incomeCount = computed(
  () => transactionsStore.filteredTransactions.filter((t) => t.type === 'income').length
)
const expenseCount = computed(
  () => transactionsStore.filteredTransactions.filter((t) => t.type === 'expense').length
)

/* --------------------------------------------------------------
   Opsi filter
   -------------------------------------------------------------- */
const typeOptions = [
  { value: 'all', label: 'Semua Tipe' },
  { value: 'income', label: 'Pemasukan' },
  { value: 'expense', label: 'Pengeluaran' },
  { value: 'transfer', label: 'Transfer' },
]

const categoryOptions = computed(() => transactionsStore.availableCategories)
const walletOptions = computed(() => walletsStore.wallets.filter((w) => !w.isDeleted))

const hasFilters = computed(() => transactionsStore.hasActiveFilters)

/* --------------------------------------------------------------
   Tampilan baris
   -------------------------------------------------------------- */
function walletName(id) {
  return walletsStore.wallets.find((w) => w.id === id)?.name || '—'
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

const sourceBadge = {
  web: { label: 'Web', cls: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' },
  csv: { label: 'CSV', cls: 'bg-sky-500/10 text-sky-400 border-sky-500/20' },
  discord: { label: 'Discord', cls: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20' },
}

function sourceOf(tx) {
  return sourceBadge[tx.source] || sourceBadge.web
}

/* --------------------------------------------------------------
   Aksi: tambah / impor / hapus / ekspor
   -------------------------------------------------------------- */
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

function openEdit(tx) {
  if (!tx || tx.type === 'transfer' || editSaving.value) return
  editingTx.value = tx
  editError.value = ''
  showEditModal.value = true
}

async function handleEditSave(payload) {
  editError.value = ''
  editSaving.value = true
  try {
    await transactionsStore.updateTransaction(editingTx.value, payload)
    showEditModal.value = false
    editingTx.value = null
  } catch (e) {
    editError.value = e?.message || 'Gagal memperbarui transaksi'
  } finally {
    editSaving.value = false
  }
}

async function handleImport(payload) {
  importError.value = ''
  importSaving.value = true
  try {
    const count = await transactionsStore.importTransactionsBatch(payload)
    showImportModal.value = false
    flashNotice(`${count} transaksi berhasil diimpor.`)
  } catch (e) {
    importError.value = e?.message || 'Gagal mengimpor transaksi'
  } finally {
    importSaving.value = false
  }
}

async function confirmDelete() {
  if (!pendingDelete.value || deleteSaving.value) return
  deleteError.value = ''
  deleteSaving.value = true
  try {
    await transactionsStore.deleteTransaction(pendingDelete.value)
    pendingDelete.value = null
  } catch (e) {
    deleteError.value = e?.message || 'Gagal menghapus transaksi'
  } finally {
    deleteSaving.value = false
  }
}

function handleExport() {
  transactionsStore.exportToCSV()
}

function flashNotice(message) {
  successNotice.value = message
  if (noticeTimer) clearTimeout(noticeTimer)
  noticeTimer = setTimeout(() => (successNotice.value = ''), 3500)
}

/* --------------------------------------------------------------
   Drag & drop file CSV ke area halaman
   -------------------------------------------------------------- */
function onDragOver(e) {
  dragActive.value = true
}

function onDragLeave(e) {
  if (!e.currentTarget.contains(e.relatedTarget)) dragActive.value = false
}

function onDrop(e) {
  dragActive.value = false
  const file = e.dataTransfer?.files?.[0]
  if (file && /\.csv$/i.test(file.name)) {
    showImportModal.value = true
    /* Modal membuka & mem-parse file yang sama lewat input —
       cukup beri tahu user bahwa file diterima */
    flashNotice(`File "${file.name}" diterima. Pilih target wallet lalu periksa pratinjau.`)
  } else if (file) {
    flashNotice('Hanya file .csv yang didukung.')
  }
}
</script>

<template>
  <div
    class="min-h-screen bg-[#09090B] p-4 sm:p-6"
    @dragover.prevent="onDragOver"
    @dragleave="onDragLeave"
    @drop.prevent="onDrop"
  >
    <div class="max-w-6xl mx-auto">
      <!-- Header -->
      <div class="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-6">
        <div>
          <h1 class="text-[#FAFAFA] text-2xl font-semibold tracking-tight">Riwayat Transaksi</h1>
          <p class="text-[#A1A1AA] text-sm mt-1">
            Semua pemasukan, pengeluaran, dan transfermu dalam satu daftar.
          </p>
        </div>
        <!-- Aksi: mobile → tombol utama full-width di atas, Export/Import
             membelah baris kedua; sm+ → inline seperti semula -->
        <div class="flex items-center gap-2 flex-wrap w-full sm:w-auto">
          <button
            type="button"
            class="flex-1 sm:flex-none items-center justify-center gap-2 px-3.5 py-2.5 rounded-lg bg-[#18181B] border border-[#2E2E32] text-[#A1A1AA] text-sm font-medium hover:bg-[#27272A] hover:text-[#FAFAFA] hover:border-[#333337] transition-colors"
            @click="handleExport"
            :disabled="!transactionsStore.transactions.length"
          >
            <Download class="w-4 h-4" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            class="flex-1 sm:flex-none items-center justify-center gap-2 px-3.5 py-2.5 rounded-lg bg-[#18181B] border border-[#2E2E32] text-[#A1A1AA] text-sm font-medium hover:bg-[#27272A] hover:text-[#FAFAFA] hover:border-[#333337] transition-colors"
            @click="showImportModal = true"
          >
            <Upload class="w-4 h-4" />
            <span>Import CSV</span>
          </button>
          <button
            type="button"
            class="order-first w-full sm:order-none sm:w-auto flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-lg bg-[#FAFAFA] text-[#09090B] text-sm font-semibold hover:bg-zinc-200 transition-colors"
            @click="showAddModal = true"
          >
            <Plus class="w-4 h-4" />
            <span>Tambah Transaksi</span>
          </button>
        </div>
      </div>

      <!-- Notice sukses -->
      <Transition
        enter-active-class="transition-all duration-200 ease-out"
        enter-from-class="opacity-0 -translate-y-2"
        enter-to-class="opacity-100 translate-y-0"
        leave-active-class="transition-all duration-200 ease-in"
        leave-to-class="opacity-0 -translate-y-2"
      >
        <div
          v-if="successNotice"
          class="mb-4 flex items-center gap-2 bg-emerald-500/10 border border-emerald-500/20 rounded-xl px-4 py-3 text-emerald-400 text-sm"
        >
          <Check class="w-4 h-4 flex-shrink-0" />
          <span>{{ successNotice }}</span>
        </div>
      </Transition>

      <!-- Overlay indikasi drag CSV -->
      <div
        v-if="dragActive"
        class="mb-4 flex items-center justify-center gap-2 border-2 border-dashed border-emerald-500/50 rounded-xl px-4 py-5 text-emerald-400 text-sm bg-emerald-500/5"
      >
        <Upload class="w-4 h-4" />
        <span>Lepas file CSV untuk mulai import</span>
      </div>

      <!-- 3 Kartu Ringkasan — mobile: baris ringkas (label kiri, nilai
           kanan) agar tidak menumpuk tinggi; md+: kartu penuh seperti biasa -->
      <div class="grid grid-cols-1 md:grid-cols-3 gap-3 md:gap-4 mb-6">
        <div
          class="bg-[#111113] border border-[#222226] rounded-xl p-4 md:p-5 flex items-center justify-between gap-3 md:block"
        >
          <p class="text-[#71717A] text-[10px] uppercase tracking-widest font-medium">
            Total Masuk
          </p>
          <div class="text-right md:text-left min-w-0">
            <p class="text-emerald-400 text-2xl font-semibold tabular-nums tracking-tight mt-1 md:mt-2">
              {{ formatIDR(animIncome) }}
            </p>
            <p class="text-[#52525B] text-xs mt-1 md:mt-1.5 tabular-nums">
              {{ incomeCount }} transaksi masuk
            </p>
          </div>
        </div>
        <div
          class="bg-[#111113] border border-[#222226] rounded-xl p-4 md:p-5 flex items-center justify-between gap-3 md:block"
        >
          <p class="text-[#71717A] text-[10px] uppercase tracking-widest font-medium">
            Total Keluar
          </p>
          <div class="text-right md:text-left min-w-0">
            <p class="text-red-400 text-2xl font-semibold tabular-nums tracking-tight mt-1 md:mt-2">
              {{ formatIDR(animExpense) }}
            </p>
            <p class="text-[#52525B] text-xs mt-1 md:mt-1.5 tabular-nums">
              {{ expenseCount }} transaksi keluar
            </p>
          </div>
        </div>
        <div
          class="bg-[#111113] border border-[#222226] rounded-xl p-4 md:p-5 flex items-center justify-between gap-3 md:block"
        >
          <p class="text-[#71717A] text-[10px] uppercase tracking-widest font-medium">
            Selisih Bersih
          </p>
          <div class="text-right md:text-left min-w-0">
            <p class="text-[#FAFAFA] text-2xl font-semibold tabular-nums tracking-tight mt-1 md:mt-2">
              {{ formatIDR(animNet) }}
            </p>
            <p class="text-[#52525B] text-xs mt-1 md:mt-1.5">Transfer tidak dihitung</p>
          </div>
        </div>
      </div>

      <!-- Bar Filter -->
      <div
        class="bg-[#111113] border border-[#222226] rounded-xl p-4 mb-4 flex flex-col lg:flex-row lg:flex-wrap lg:items-center gap-3"
      >
        <div class="relative flex-1 min-w-0">
          <Search
            class="w-4 h-4 text-[#52525B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
          />
          <input
            type="text"
            v-model="transactionsStore.searchQuery"
            placeholder="Cari deskripsi atau kategori..."
            class="w-full bg-[#18181B] border border-[#2E2E32] rounded-lg pl-10 pr-3.5 py-2.5 text-[#FAFAFA] text-sm placeholder:text-[#52525B] focus:outline-none focus:border-[#52525B] transition-colors"
          />
        </div>
        <select
          v-model="transactionsStore.filterType"
          class="bg-[#18181B] border border-[#2E2E32] rounded-lg px-3.5 py-2.5 text-[#A1A1AA] text-sm focus:outline-none focus:border-[#52525B] transition-colors"
        >
          <option v-for="opt in typeOptions" :key="opt.value" :value="opt.value">
            {{ opt.label }}
          </option>
        </select>
        <select
          v-model="transactionsStore.filterCategory"
          class="bg-[#18181B] border border-[#2E2E32] rounded-lg px-3.5 py-2.5 text-[#A1A1AA] text-sm focus:outline-none focus:border-[#52525B] transition-colors"
        >
          <option value="all">Semua Kategori</option>
          <option v-for="c in categoryOptions" :key="c" :value="c">{{ c }}</option>
        </select>
        <select
          v-model="transactionsStore.filterWalletId"
          class="bg-[#18181B] border border-[#2E2E32] rounded-lg px-3.5 py-2.5 text-[#A1A1AA] text-sm focus:outline-none focus:border-[#52525B] transition-colors"
        >
          <option value="all">Semua Wallet</option>
          <option v-for="w in walletOptions" :key="w.id" :value="w.id">{{ w.name }}</option>
        </select>
        <!-- Filter tanggal: rentang hari (kosong = semua tanggal).
             Input date punya intrinsic min-width di Chrome — beri
             flex-1 min-w-0 agar ikut menyusut di layar sempit -->
        <div class="flex items-center gap-1.5" role="group" aria-label="Filter tanggal">
          <input
            type="date"
            v-model="transactionsStore.filterDateFrom"
            aria-label="Dari tanggal"
            class="flex-1 min-w-0 lg:flex-none bg-[#18181B] border border-[#2E2E32] rounded-lg px-3 py-2.5 text-[#A1A1AA] text-sm focus:outline-none focus:border-[#52525B] transition-colors [color-scheme:dark]"
          />
          <span class="text-[#52525B] text-sm" aria-hidden="true">–</span>
          <input
            type="date"
            v-model="transactionsStore.filterDateTo"
            aria-label="Sampai tanggal"
            class="flex-1 min-w-0 lg:flex-none bg-[#18181B] border border-[#2E2E32] rounded-lg px-3 py-2.5 text-[#A1A1AA] text-sm focus:outline-none focus:border-[#52525B] transition-colors [color-scheme:dark]"
          />
        </div>
        <div class="flex items-center justify-between lg:justify-end gap-3 lg:pl-2">
          <p class="text-[#52525B] text-xs tabular-nums whitespace-nowrap">
            Menampilkan {{ transactionsStore.filteredTransactions.length }} dari
            {{ transactionsStore.transactions.length }} transaksi
          </p>
          <button
            v-if="hasFilters"
            type="button"
            class="text-[#A1A1AA] text-xs underline underline-offset-2 hover:text-[#FAFAFA] transition-colors whitespace-nowrap"
            @click="transactionsStore.resetFilters()"
          >
            Reset Filter
          </button>
        </div>
      </div>

      <!-- Loading skeleton -->
      <div
        v-if="transactionsStore.loading"
        class="bg-[#111113] border border-[#222226] rounded-xl overflow-hidden"
      >
        <div
          v-for="i in 6"
          :key="i"
          class="flex items-center gap-4 px-5 py-4 border-b border-[#222226] last:border-b-0"
        >
          <div class="w-20 h-3 rounded bg-[#18181B] animate-pulse" />
          <div class="flex-1 h-3 rounded bg-[#18181B] animate-pulse" />
          <div class="w-24 h-3 rounded bg-[#18181B] animate-pulse" />
        </div>
      </div>

      <!-- Tabel (desktop) + kartu daftar (mobile): SATU branch <template>
           agar keduanya ikut dirender. Jika dipisah jadi dua v-else-if
           berurutan dengan kondisi sama, hanya branch pertama (tabel,
           tersembunyi di mobile) yang tampil — daftar mobile tidak
           pernah muncul sama sekali. -->
      <template v-else-if="transactionsStore.filteredTransactions.length">
        <div
          class="hidden md:block bg-[#111113] border border-[#222226] rounded-xl overflow-hidden"
        >
        <table class="w-full text-left">
          <thead>
            <tr class="border-b border-[#222226]">
              <th
                class="text-[#71717A] text-[10px] uppercase tracking-wider font-medium px-5 py-3.5"
              >
                Tanggal
              </th>
              <th
                class="text-[#71717A] text-[10px] uppercase tracking-wider font-medium px-5 py-3.5"
              >
                Deskripsi & Kategori
              </th>
              <th
                class="text-[#71717A] text-[10px] uppercase tracking-wider font-medium px-5 py-3.5"
              >
                Wallet
              </th>
              <th
                class="text-[#71717A] text-[10px] uppercase tracking-wider font-medium px-5 py-3.5"
              >
                Sumber
              </th>
              <th
                class="text-[#71717A] text-[10px] uppercase tracking-wider font-medium px-5 py-3.5 text-right"
              >
                Nominal
              </th>
              <th class="px-5 py-3.5 w-12"><span class="sr-only">Aksi</span></th>
            </tr>
          </thead>
          <TransitionGroup tag="tbody" name="tx-row">
            <tr
              v-for="tx in transactionsStore.filteredTransactions"
              :key="tx.id"
              class="group border-b border-[#222226] last:border-b-0 hover:bg-[#18181B]/60 transition-colors"
            >
              <!-- Tanggal -->
              <td class="px-5 py-4 align-top whitespace-nowrap">
                <p class="text-[#FAFAFA] text-sm font-medium tabular-nums">
                  {{ formatDate(tx.timestamp) }}
                </p>
                <p class="text-[#52525B] text-[11px] tabular-nums mt-0.5">
                  {{ formatTime(tx.timestamp) }}
                </p>
              </td>

              <!-- Deskripsi & Kategori -->
              <td class="px-5 py-4 align-top">
                <p class="text-[#FAFAFA] text-sm font-medium">
                  {{ tx.description || 'Tanpa deskripsi' }}
                </p>
                <span
                  class="inline-block mt-1.5 bg-[#18181B] border border-[#2E2E32] text-[#A1A1AA] text-[10px] px-2 py-0.5 rounded-full"
                >
                  {{ tx.category || 'Lainnya' }}
                </span>
              </td>

              <!-- Wallet -->
              <td class="px-5 py-4 align-top">
                <div class="flex items-center gap-2 text-sm text-[#A1A1AA]">
                  <span
                    class="w-2 h-2 rounded-full flex-shrink-0"
                    :style="{ backgroundColor: walletColor(tx.walletId) }"
                  />
                  <span class="whitespace-nowrap">{{ walletName(tx.walletId) }}</span>
                  <template v-if="tx.type === 'transfer' && tx.toWalletId">
                    <ArrowRight class="w-3 h-3 text-[#52525B] flex-shrink-0" />
                    <span class="whitespace-nowrap">{{ walletName(tx.toWalletId) }}</span>
                  </template>
                </div>
              </td>

              <!-- Sumber -->
              <td class="px-5 py-4 align-top">
                <span
                  class="inline-block text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full border"
                  :class="sourceOf(tx).cls"
                >
                  {{ sourceOf(tx).label }}
                </span>
              </td>

              <!-- Nominal -->
              <td
                class="px-5 py-4 align-top text-right text-sm font-semibold tabular-nums whitespace-nowrap"
                :class="amountClass(tx)"
              >
                {{ signedAmount(tx) }}
              </td>

              <!-- Aksi edit & hapus -->
              <td class="px-5 py-4 align-top text-right">
                <div class="flex items-center justify-end gap-1">
                  <button
                    v-if="tx.type !== 'transfer'"
                    type="button"
                    class="p-1.5 rounded-lg text-[#52525B] hover:text-[#FAFAFA] hover:bg-[#27272A] transition-all opacity-100 md:opacity-0 md:group-hover:opacity-100 focus-visible:opacity-100"
                    @click="openEdit(tx)"
                    aria-label="Edit transaksi"
                  >
                    <Pencil class="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    class="p-1.5 rounded-lg text-[#52525B] hover:text-red-400 hover:bg-red-500/10 transition-all opacity-100 md:opacity-0 md:group-hover:opacity-100 focus-visible:opacity-100"
                    @click="pendingDelete = tx"
                    aria-label="Hapus transaksi"
                  >
                    <Trash2 class="w-4 h-4" />
                  </button>
                </div>
              </td>
            </tr>
          </TransitionGroup>
        </table>
        </div>

        <!-- Kartu daftar (mobile) -->
        <div class="md:hidden space-y-2">
        <div
          v-for="tx in transactionsStore.filteredTransactions"
          :key="tx.id"
          class="bg-[#111113] border border-[#222226] rounded-xl p-4"
        >
          <div class="flex items-center justify-between gap-2 mb-2">
            <p class="text-[#52525B] text-[11px] tabular-nums">
              {{ formatDate(tx.timestamp) }} · {{ formatTime(tx.timestamp) }}
            </p>
            <span
              class="text-[9px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full border flex-shrink-0"
              :class="sourceOf(tx).cls"
            >
              {{ sourceOf(tx).label }}
            </span>
          </div>
          <div class="flex items-start justify-between gap-3">
            <div class="min-w-0">
              <p class="text-[#FAFAFA] text-sm font-medium truncate">
                {{ tx.description || 'Tanpa deskripsi' }}
              </p>
              <span
                class="inline-block mt-1.5 bg-[#18181B] border border-[#2E2E32] text-[#A1A1AA] text-[10px] px-2 py-0.5 rounded-full"
              >
                {{ tx.category || 'Lainnya' }}
              </span>
            </div>
            <p
              class="text-sm font-semibold tabular-nums whitespace-nowrap"
              :class="amountClass(tx)"
            >
              {{ signedAmount(tx) }}
            </p>
          </div>
          <div class="flex items-center justify-between gap-2 mt-3 pt-3 border-t border-[#222226]">
            <div class="flex items-center gap-2 text-xs text-[#A1A1AA] min-w-0">
              <span
                class="w-2 h-2 rounded-full flex-shrink-0"
                :style="{ backgroundColor: walletColor(tx.walletId) }"
              />
              <span class="truncate">{{ walletName(tx.walletId) }}</span>
              <template v-if="tx.type === 'transfer' && tx.toWalletId">
                <ArrowRight class="w-3 h-3 text-[#52525B] flex-shrink-0" />
                <span class="truncate">{{ walletName(tx.toWalletId) }}</span>
              </template>
            </div>
            <div class="flex items-center gap-1 flex-shrink-0">
              <button
                v-if="tx.type !== 'transfer'"
                type="button"
                class="p-1.5 rounded-lg text-[#52525B] hover:text-[#FAFAFA] hover:bg-[#27272A] transition-colors"
                @click="openEdit(tx)"
                aria-label="Edit transaksi"
              >
                <Pencil class="w-4 h-4" />
              </button>
              <button
                type="button"
                class="p-1.5 rounded-lg text-[#52525B] hover:text-red-400 hover:bg-red-500/10 transition-colors"
                @click="pendingDelete = tx"
                aria-label="Hapus transaksi"
              >
                <Trash2 class="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
        </div>
      </template>

      <!-- Empty state: belum ada transaksi -->
      <div
        v-else-if="!transactionsStore.loading && !transactionsStore.transactions.length"
        class="bg-[#111113] border border-[#222226] rounded-xl px-6 py-14 text-center"
      >
        <div
          class="w-12 h-12 rounded-xl bg-[#18181B] border border-[#2E2E32] flex items-center justify-center mx-auto mb-4"
        >
          <FileText class="w-5 h-5 text-[#52525B]" />
        </div>
        <h2 class="text-[#FAFAFA] text-lg font-semibold">Belum Ada Transaksi Tercatat</h2>
        <p class="text-[#A1A1AA] text-sm mt-2 max-w-md mx-auto">
          Catat transaksi pertamamu atau impor file mutasi CSV dari bank/e-wallet — semua riwayat
          akan muncul di sini.
        </p>
        <div class="flex items-center justify-center gap-3 mt-6 flex-wrap">
          <button
            type="button"
            class="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#FAFAFA] text-[#09090B] text-sm font-semibold hover:bg-zinc-200 transition-colors"
            @click="showAddModal = true"
          >
            <Plus class="w-4 h-4" />
            <span>Catat Transaksi Baru</span>
          </button>
          <button
            type="button"
            class="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#18181B] border border-[#2E2E32] text-[#A1A1AA] text-sm font-medium hover:bg-[#27272A] hover:text-[#FAFAFA] hover:border-[#333337] transition-colors"
            @click="showImportModal = true"
          >
            <Upload class="w-4 h-4" />
            <span>Import Mutasi CSV</span>
          </button>
        </div>
        <p
          class="flex items-center justify-center gap-1.5 text-[#52525B] text-xs mt-6"
        >
          <Lightbulb class="w-3.5 h-3.5" />
          <span>Tip: tarik &amp; lepas file CSV mutasi bank ke area ini kapan saja.</span>
        </p>
      </div>

      <!-- Empty state: hasil filter kosong -->
      <div
        v-else-if="!transactionsStore.loading"
        class="bg-[#111113] border border-[#222226] rounded-xl px-6 py-14 text-center"
      >
        <div
          class="w-12 h-12 rounded-xl bg-[#18181B] border border-[#2E2E32] flex items-center justify-center mx-auto mb-4"
        >
          <Inbox class="w-5 h-5 text-[#52525B]" />
        </div>
        <h2 class="text-[#FAFAFA] text-lg font-semibold">Tidak ada transaksi yang cocok</h2>
        <p class="text-[#A1A1AA] text-sm mt-2">
          Coba ubah kata kunci atau reset filter yang aktif.
        </p>
        <button
          type="button"
          class="mt-6 px-4 py-2.5 rounded-lg bg-[#18181B] border border-[#2E2E32] text-[#A1A1AA] text-sm font-medium hover:bg-[#27272A] hover:text-[#FAFAFA] hover:border-[#333337] transition-colors"
          @click="transactionsStore.resetFilters()"
        >
          Reset Filter
        </button>
      </div>
    </div>

    <!-- Modal: Tambah Transaksi -->
    <TransactionModal
      :open="showAddModal"
      :saving="addSaving"
      :error="addError"
      @close="showAddModal = false"
      @save="handleAddSave"
    />

    <!-- Modal: Edit Transaksi -->
    <TransactionModal
      :open="showEditModal"
      :saving="editSaving"
      :error="editError"
      :transaction="editingTx"
      @close="showEditModal = false; editingTx = null"
      @save="handleEditSave"
    />

    <!-- Modal: Import CSV -->
    <ImportCsvModal
      :open="showImportModal"
      :saving="importSaving"
      :error="importError"
      @close="showImportModal = false"
      @import="handleImport"
    />

    <!-- Modal: Konfirmasi hapus -->
    <BaseModal
      :open="!!pendingDelete"
      title="Hapus Transaksi?"
      subtitle="Transaksi akan disembunyikan dan saldo wallet dikembalikan"
      :maxWidth="'max-w-md'"
      @close="pendingDelete = null"
    >
      <div v-if="pendingDelete" class="space-y-4">
        <div v-if="deleteError" class="bg-red-500/10 border border-red-500/30 rounded-lg p-3 text-red-300 text-xs">
          {{ deleteError }}
        </div>
        <div class="bg-[#18181B] border border-[#2E2E32] rounded-xl p-4 space-y-2.5">
          <div class="flex items-center justify-between gap-3">
            <span class="text-[#71717A] text-xs">Deskripsi</span>
            <span class="text-[#FAFAFA] text-sm font-medium text-right truncate">
              {{ pendingDelete.description || 'Tanpa deskripsi' }}
            </span>
          </div>
          <div class="flex items-center justify-between gap-3">
            <span class="text-[#71717A] text-xs">Kategori</span>
            <span class="text-[#A1A1AA] text-sm">{{ pendingDelete.category || 'Lainnya' }}</span>
          </div>
          <div class="flex items-center justify-between gap-3">
            <span class="text-[#71717A] text-xs">Nominal</span>
            <span
              class="text-sm font-semibold tabular-nums"
              :class="amountClass(pendingDelete)"
            >
              {{ signedAmount(pendingDelete) }}
            </span>
          </div>
        </div>
        <p class="text-[#71717A] text-xs leading-relaxed">
          Saldo {{ walletName(pendingDelete.walletId) }}
          {{
            pendingDelete.type === 'income'
              ? 'akan dikurangi'
              : pendingDelete.type === 'transfer'
                ? 'dan wallet tujuan akan disesuaikan kembali'
                : 'akan dikembalikan'
          }}
          sesuai nominal transaksi ini.
        </p>
      </div>

      <template #footer>
        <button
          type="button"
          class="px-4 py-2.5 rounded-lg bg-[#18181B] border border-[#2E2E32] text-[#A1A1AA] font-medium hover:bg-[#27272A] hover:text-[#FAFAFA] hover:border-[#333337] transition-colors"
          @click="pendingDelete = null"
        >
          Batal
        </button>
        <button
          type="button"
          :disabled="deleteSaving"
          class="px-4 py-2.5 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 font-semibold hover:bg-red-500/20 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
          @click="confirmDelete"
        >
          <Trash2 class="w-4 h-4" />
          <span>{{ deleteSaving ? 'Menghapus...' : 'Hapus Transaksi' }}</span>
        </button>
      </template>
    </BaseModal>
  </div>
</template>

<style scoped>
.tx-row-enter-active {
  transition: all 200ms ease-out;
}
.tx-row-leave-active {
  transition: all 150ms ease-in;
}
.tx-row-enter-from {
  opacity: 0;
  transform: translateY(-4px);
}
.tx-row-leave-to {
  opacity: 0;
}
.tx-row-move {
  transition: transform 200ms ease;
}
</style>
