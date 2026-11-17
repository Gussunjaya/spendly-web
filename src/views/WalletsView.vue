<script setup>
import { ref, onMounted, watch } from 'vue'
import { useWalletsStore } from '../stores/wallets'
import { useAuthStore } from '../stores/auth'
import { useRouter } from 'vue-router'
import { formatIDR, formatDate } from '../utils/format'
import { useAnimatedNumber } from '../composables/useAnimatedNumber'
import { Plus, ArrowLeftRight, CreditCard, Smartphone, Wallet as WalletIcon } from 'lucide-vue-next'
import WalletModal from '../components/WalletModal.vue'
import TransferWalletModal from '../components/TransferWalletModal.vue'

const walletsStore = useWalletsStore()
const authStore = useAuthStore()
const router = useRouter()

/* Modal state */
const showWalletModal = ref(false)
const showTransferModal = ref(false)
const editingWallet = ref(null)
const walletError = ref('')
const transferError = ref('')
const savingWallet = ref(false)
const savingTransfer = ref(false)

/* Skeleton / loading state */
const transactionsLoading = ref(false)
const selectedWalletTransactions = ref([])

/* Animated total liquidity */
const animatedLiquidity = useAnimatedNumber(walletsStore.totalLiquidity, { duration: 600 })

/* Init listener saat user siap + handle ?selected= */
onMounted(() => {
  if (authStore.user) walletsStore.initWalletsListener()
  const selected = router.currentRoute.value.query.selected
  if (selected) walletsStore.selectWallet(String(selected))
})

watch(
  () => authStore.user?.uid,
  (uid) => {
    if (uid) walletsStore.initWalletsListener()
    else walletsStore.stopListener()
  }
)

/* Watch selected wallet change -> fetch transactions */
watch(
  () => walletsStore.selectedWalletId,
  async () => {
    await fetchSelectedWalletTransactions()
  },
  { immediate: true }
)

/* Fetch transactions for selected wallet */
async function fetchSelectedWalletTransactions() {
  if (!walletsStore.selectedWalletId) {
    selectedWalletTransactions.value = []
    return
  }
  transactionsLoading.value = true
  // Note: Real-time listener for transactions will be in transactions store
  // Here we just get the filtered list from walletsStore.wallets or a separate store
  // For now, using a simple approach - will be enhanced with transactions store later
  transactionsLoading.value = false
}

/* Wallet type icons & colors */
const typeConfig = {
  Bank: { icon: CreditCard, color: '#34D399', label: 'Bank' },
  'E-Wallet': { icon: Smartphone, color: '#38BDF8', label: 'E-Wallet' },
  Tunai: { icon: WalletIcon, color: '#FBBF24', label: 'Tunai' },
}

/* Handlers */
function openAddWallet() {
  editingWallet.value = null
  walletError.value = ''
  savingWallet.value = false
  showWalletModal.value = true
}

function openEditWallet(wallet) {
  editingWallet.value = wallet
  walletError.value = ''
  savingWallet.value = false
  showWalletModal.value = true
}

async function handleWalletSave(data) {
  walletError.value = ''
  savingWallet.value = true
  try {
    if (editingWallet.value) {
      await walletsStore.updateWallet(editingWallet.value.id, data)
    } else {
      await walletsStore.addWallet(data)
    }
    showWalletModal.value = false
  } catch (e) {
    console.error('Wallet save error:', e)
    walletError.value = e.message || 'Gagal menyimpan wallet'
  } finally {
    savingWallet.value = false
  }
}

function openTransferModal() {
  if (walletsStore.wallets.length < 2) return
  transferError.value = ''
  savingTransfer.value = false
  showTransferModal.value = true
}

async function handleTransfer(data) {
  transferError.value = ''
  savingTransfer.value = true
  try {
    await walletsStore.transferWallet(data)
    showTransferModal.value = false
  } catch (e) {
    console.error('Transfer error:', e)
    transferError.value = e.message || 'Gagal transfer saldo'
  } finally {
    savingTransfer.value = false
  }
}

/* Select wallet for detail view */
function selectWallet(walletId) {
  walletsStore.selectWallet(walletId)
}

/* Navigate to wallet detail with query */
function goToWalletDetail(wallet) {
  router.push(`/wallets?selected=${wallet.id}`)
}
</script>

<template>
  <div class="space-y-6">
    <!-- ============================================================
         HEADER
         ============================================================ -->
    <div class="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
      <div>
        <h1 class="text-[#FAFAFA] text-2xl font-semibold tracking-tight">Dompet & Rekening</h1>
        <p class="text-[#A1A1AA] text-sm mt-0.5">Kelola semua wallet dan lihat mutasi per wallet</p>
      </div>
      <div class="flex items-center gap-3">
        <button
          type="button"
          class="px-4 py-2 rounded-lg bg-[#18181B] border border-[#2E2E32] text-[#A1A1AA] font-medium hover:bg-[#27272A] hover:text-[#FAFAFA] hover:border-[#333337] transition-colors flex items-center gap-2"
          @click="openTransferModal"
          :disabled="walletsStore.wallets.length < 2"
        >
          <ArrowLeftRight class="w-4 h-4" />
          <span>Transfer Antar Wallet</span>
        </button>
        <button
          type="button"
          class="px-4 py-2 rounded-lg bg-[#FAFAFA] text-[#09090B] font-semibold hover:bg-zinc-200 transition-colors flex items-center gap-2"
          @click="openAddWallet"
        >
          <Plus class="w-4 h-4" />
          <span>Tambah Wallet</span>
        </button>
      </div>
    </div>

    <!-- ============================================================
         TOTAL LIKUIDITAS CARD + STACKED PROPORTION BAR
         ============================================================ -->
    <div class="bg-[#111113] border border-[#222226] rounded-2xl p-6 space-y-5">
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <p class="text-[#A1A1AA] text-sm">Total Likuiditas</p>
          <p class="text-[#FAFAFA] text-3xl font-semibold tabular-nums tracking-tight mt-1">
            {{ formatIDR(animatedLiquidity) }}
          </p>
        </div>
        <div class="w-full sm:w-64">
          <p class="text-[#71717A] text-[10px] uppercase tracking-widest font-medium mb-2">
            Komposisi Tipe Wallet
          </p>
          <!-- Stacked Proportion Bar -->
          <div class="h-2.5 rounded-full overflow-hidden bg-[#09090B] flex">
            <template v-for="type in ['Bank', 'E-Wallet', 'Tunai']" :key="type">
              <div
                v-if="walletsStore.liquidityBreakdown[type]?.pct > 0"
                class="h-full transition-all duration-500 ease-out"
                :style="{
                  width: walletsStore.liquidityBreakdown[type].pct + '%',
                  backgroundColor: typeConfig[type].color,
                }"
                :title="`${typeConfig[type].label}: ${walletsStore.liquidityBreakdown[type].pct.toFixed(1)}%`"
              />
            </template>
          </div>
          <!-- Legend -->
          <div class="flex flex-wrap items-center gap-4 mt-3 text-[10px]">
            <span
              v-for="type in ['Bank', 'E-Wallet', 'Tunai']"
              :key="type"
              class="flex items-center gap-1.5"
            >
              <span
                class="w-2 h-2 rounded-full"
                :style="{ backgroundColor: typeConfig[type].color }"
              />
              <span class="text-[#A1A1AA]">{{ typeConfig[type].label }}</span>
              <span class="text-[#FAFAFA] font-medium tabular-nums">
                {{ walletsStore.liquidityBreakdown[type]?.pct.toFixed(1) || '0' }}%
              </span>
            </span>
          </div>
        </div>
      </div>
    </div>

    <!-- ============================================================
         WALLETS GRID
         ============================================================ -->
    <div class="space-y-4">
      <h2 class="text-[#FAFAFA] text-lg font-semibold">Wallet Aktif</h2>

      <!-- Empty State -->
      <div
        v-if="walletsStore.wallets.length === 0"
        class="bg-[#111113] border border-[#222226] rounded-2xl p-10 text-center"
      >
        <CreditCard class="w-12 h-12 text-[#27272A] mx-auto mb-4" />
        <h3 class="text-[#FAFAFA] text-lg font-semibold mb-2">Belum Ada Wallet</h3>
        <p class="text-[#A1A1AA] text-sm mb-5">Buat wallet pertama Anda untuk mulai mencatat keuangan</p>
        <button
          type="button"
          class="px-5 py-2.5 rounded-lg bg-[#FAFAFA] text-[#09090B] font-semibold hover:bg-zinc-200 transition-colors"
          @click="openAddWallet"
        >
          + Tambah Wallet Pertama
        </button>
      </div>

      <!-- Grid -->
      <div
        v-else
        class="grid grid-cols-1 md:grid-cols-3 gap-4"
        role="list"
        aria-label="Daftar wallet"
      >
        <article
          v-for="wallet in walletsStore.wallets"
          :key="wallet.id"
          :class="[
            'bg-[#111113] border rounded-xl p-5 transition-all relative group flex flex-col',
            walletsStore.selectedWalletId === wallet.id
              ? 'border-[#FAFAFA] shadow-lg shadow-emerald-500/5'
              : 'border-[#222226] hover:border-[#333337]',
          ]"
          @click="goToWalletDetail(wallet)"
          tabindex="0"
          @keydown.enter="goToWalletDetail(wallet)"
          role="listitem"
        >
          <!-- Selected indicator -->
          <div
            v-if="walletsStore.selectedWalletId === wallet.id"
            class="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-emerald-400 ring-2 ring-[#111113]"
            aria-hidden="true"
          />

          <!-- Header: Color dot + Type badge -->
          <div class="flex items-center justify-between mb-4">
            <div class="flex items-center gap-2.5">
              <div
                class="w-10 h-10 rounded-lg flex items-center justify-center"
                :style="{
                  backgroundColor: (wallet.color || typeConfig[wallet.type]?.color || '#71717A') + '20',
                  borderColor: (wallet.color || typeConfig[wallet.type]?.color || '#71717A') + '40',
                }"
              >
                <component
                  :is="typeConfig[wallet.type]?.icon || WalletIcon"
                  class="w-5 h-5"
                  :style="{ color: wallet.color || typeConfig[wallet.type]?.color || '#71717A' }"
                />
              </div>
              <span
                class="text-[10px] font-medium px-2 py-0.5 rounded-full"
                :style="{
                  backgroundColor: (wallet.color || typeConfig[wallet.type]?.color || '#71717A') + '15',
                  color: wallet.color || typeConfig[wallet.type]?.color || '#71717A',
                  borderColor: (wallet.color || typeConfig[wallet.type]?.color || '#71717A') + '30',
                }"
              >
                {{ wallet.type }}
              </span>
            </div>
            <button
              type="button"
              class="p-1.5 rounded-lg text-[#71717A] hover:text-[#FAFAFA] hover:bg-[#27272A] transition-colors opacity-0 group-hover:opacity-100"
              @click.stop="openEditWallet(wallet)"
              aria-label="Edit wallet"
            >
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
              </svg>
            </button>
          </div>

          <!-- Name -->
          <h3 class="text-[#FAFAFA] font-semibold mb-1 truncate">{{ wallet.name }}</h3>

          <!-- Balance -->
          <div class="mt-auto pt-4 border-t border-[#222226]">
            <p class="text-[#A1A1AA] text-[10px] uppercase tracking-widest font-medium mb-1">Saldo Saat Ini</p>
            <p class="text-[#FAFAFA] text-xl font-semibold tabular-nums tracking-tight">
              {{ formatIDR(wallet.balance) }}
            </p>
          </div>

          <!-- Click hint -->
          <p class="text-[#52525B] text-[10px] mt-3 text-center">Klik untuk lihat mutasi →</p>
        </article>

        <!-- Add Wallet Card (dashed) -->
        <article
          class="bg-[#111113] border-2 border-dashed border-[#222226] rounded-xl p-5 flex flex-col items-center justify-center text-center transition-colors hover:border-emerald-500/50 hover:bg-emerald-500/5"
          @click="openAddWallet"
          tabindex="0"
          @keydown.enter="openAddWallet"
          role="button"
          aria-label="Tambah wallet baru"
        >
          <Plus class="w-10 h-10 text-[#52525B] mb-3" />
          <p class="text-[#A1A1AA] text-sm font-medium">Tambah Wallet Baru</p>
        </article>
      </div>
    </div>

    <!-- ============================================================
         MUTASI WALLET TERPILIH PANEL
         ============================================================ -->
    <div
      v-if="walletsStore.selectedWallet"
      class="bg-[#111113] border border-[#222226] rounded-2xl p-6 space-y-4"
    >
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 class="text-[#FAFAFA] text-lg font-semibold">
            Mutasi {{ walletsStore.selectedWallet.name }}
          </h2>
          <p class="text-[#A1A1AA] text-sm mt-0.5">
            Saldo: <span class="text-[#FAFAFA] font-medium tabular-nums">{{ formatIDR(walletsStore.selectedWallet.balance) }}</span>
          </p>
        </div>
        <button
          type="button"
          class="px-3 py-2 rounded-lg bg-[#18181B] border border-[#2E2E32] text-[#A1A1AA] font-medium hover:bg-[#27272A] hover:text-[#FAFAFA] hover:border-[#333337] transition-colors text-sm"
        >
          Export CSV
        </button>
      </div>

      <!-- Skeleton Loader -->
      <div v-if="transactionsLoading" class="space-y-3" aria-busy="true">
        <div v-for="i in 5" :key="i" class="h-16 bg-[#18181B] rounded-lg animate-pulse" />
      </div>

      <!-- Empty State -->
      <div v-else-if="!transactionsLoading && selectedWalletTransactions.length === 0" class="text-center py-10">
        <WalletIcon class="w-10 h-10 text-[#27272A] mx-auto mb-3" />
        <p class="text-[#A1A1AA] text-sm">Belum ada mutasi untuk wallet ini</p>
        <p class="text-[#71717A] text-xs mt-1">Transaksi akan muncul di sini setelah Anda mencatat pemasukan/pengeluaran</p>
      </div>

      <!-- Transactions List (placeholder - will connect to transactions store) -->
      <div v-else class="space-y-2">
        <div
          v-for="tx in selectedWalletTransactions"
          :key="tx.id"
          class="bg-[#18181B] border border-[#2E2E32] rounded-lg p-3 flex items-center justify-between gap-3"
        >
          <div class="flex items-center gap-3 min-w-0">
            <div class="w-8 h-8 rounded-lg bg-emerald-500/10 flex items-center justify-center flex-shrink-0">
              <ArrowLeftRight class="w-4 h-4 text-emerald-400" />
            </div>
            <div class="min-w-0">
              <p class="text-[#FAFAFA] text-sm font-medium truncate">{{ tx.description }}</p>
              <p class="text-[#71717A] text-[10px] truncate">{{ tx.category }}</p>
            </div>
          </div>
          <div class="text-right flex-shrink-0">
            <p class="text-[#FAFAFA] font-semibold tabular-nums text-sm">{{ formatIDR(tx.amount) }}</p>
            <p class="text-[#71717A] text-[10px]">{{ formatDate(tx.timestamp) }}</p>
          </div>
        </div>
      </div>
    </div>

    <!-- Modals -->
    <WalletModal
      :open="showWalletModal"
      :editingWallet="editingWallet"
      :saving="savingWallet"
      :error="walletError"
      @close="showWalletModal = false"
      @save="handleWalletSave"
    />
    <TransferWalletModal
      :open="showTransferModal"
      :saving="savingTransfer"
      :error="transferError"
      @close="showTransferModal = false"
      @transfer="handleTransfer"
    />
  </div>
</template>