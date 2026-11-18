<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { useBudgetsStore } from '../stores/budgets'
import { useAuthStore } from '../stores/auth'
import { formatIDR } from '../utils/format'
import { useAnimatedNumber } from '../composables/useAnimatedNumber'
import BudgetModal from '../components/BudgetModal.vue'
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  PieChart,
  ShieldCheck,
  Layers,
  ArrowRight,
  CalendarDays,
  Utensils,
  Coffee,
  ShoppingBag,
  Car,
  Home,
  Smartphone,
} from 'lucide-vue-next'

const budgetsStore = useBudgetsStore()
const authStore = useAuthStore()

/* --------------------------------------------------------------
   Modal state
   -------------------------------------------------------------- */
const showBudgetModal = ref(false)
const editingBudget = ref(null)
const budgetSaving = ref(false)
const budgetDeleting = ref(false)
const budgetError = ref('')

function openAdd() {
  editingBudget.value = null
  budgetError.value = ''
  budgetSaving.value = false
  budgetDeleting.value = false
  showBudgetModal.value = true
}

function openEdit(budget) {
  editingBudget.value = budget
  budgetError.value = ''
  budgetSaving.value = false
  budgetDeleting.value = false
  showBudgetModal.value = true
}

async function handleSave(data) {
  budgetError.value = ''
  budgetSaving.value = true
  try {
    await budgetsStore.saveBudget(data)
    showBudgetModal.value = false
  } catch (e) {
    console.error('Budget save error:', e)
    budgetError.value = e?.message || 'Gagal menyimpan anggaran.'
  } finally {
    budgetSaving.value = false
  }
}

async function handleDelete(budget) {
  if (!budget || budgetDeleting.value) return
  budgetError.value = ''
  budgetDeleting.value = true
  try {
    await budgetsStore.deleteBudget(budget.id)
    showBudgetModal.value = false
  } catch (e) {
    console.error('Budget delete error:', e)
    budgetError.value = e?.message || 'Gagal menghapus anggaran.'
  } finally {
    budgetDeleting.value = false
  }
}

/* --------------------------------------------------------------
   Listener (ikut siklus login seperti view lainnya)
   -------------------------------------------------------------- */
onMounted(() => {
  if (authStore.user) budgetsStore.initBudgetsListener()
})

watch(
  () => authStore.user?.uid,
  (uid, oldUid) => {
    if (uid && !oldUid) budgetsStore.initBudgetsListener()
    else if (!uid && oldUid) budgetsStore.stopListener()
  }
)

/* --------------------------------------------------------------
   Ringkasan beranimasi (harus Ref/Computed — Pinia unwrap angka)
   -------------------------------------------------------------- */
const animSpent = useAnimatedNumber(computed(() => budgetsStore.totalSpent))

const overBudget = computed(() => budgetsStore.totalPercentage >= 100)

const totalStatus = computed(() => {
  const p = budgetsStore.totalPercentage
  return p < 80 ? 'safe' : p < 100 ? 'warning' : 'over'
})

const safeCount = computed(
  () => budgetsStore.periodBudgets.filter((b) => b.status === 'safe').length
)

const attentionCount = computed(
  () => budgetsStore.periodBudgets.length - safeCount.value
)

/* Range tanggal periode aktif, contoh: "1 – 30 Nov 2026" */
const periodRangeLabel = computed(() => {
  const [y, m] = budgetsStore.selectedPeriod.split('-').map(Number)
  if (!y || !m) return ''
  const days = new Date(y, m, 0).getDate()
  const monthShort = new Intl.DateTimeFormat('id-ID', { month: 'short' }).format(
    new Date(y, m - 1, 1)
  )
  return `1 – ${days} ${monthShort} ${y}`
})

/* --------------------------------------------------------------
   Filter status kategori
   -------------------------------------------------------------- */
const statusFilter = ref('all')

const filterTabs = computed(() => {
  const list = budgetsStore.periodBudgets
  const count = (s) => list.filter((b) => b.status === s).length
  return [
    { value: 'all', label: 'Semua', dot: '', count: list.length },
    { value: 'safe', label: 'Aman', dot: 'bg-emerald-400', count: count('safe') },
    { value: 'warning', label: 'Waspada', dot: 'bg-amber-400', count: count('warning') },
    { value: 'over', label: 'Melebihi', dot: 'bg-red-400', count: count('over') },
  ]
})

const filteredBudgets = computed(() => {
  if (statusFilter.value === 'all') return budgetsStore.periodBudgets
  return budgetsStore.periodBudgets.filter((b) => b.status === statusFilter.value)
})

/* --------------------------------------------------------------
   Ikon kategori (string di Firestore → komponen lucide)
   -------------------------------------------------------------- */
const ICON_MAP = {
  Utensils,
  Coffee,
  ShoppingBag,
  Car,
  Home,
  Smartphone,
}

function iconFor(name) {
  return ICON_MAP[name] || PieChart
}

/* --------------------------------------------------------------
   Semantik status
   -------------------------------------------------------------- */
const STATUS = {
  safe: {
    label: 'AMAN',
    cls: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
    bar: 'bg-emerald-400',
    text: 'text-emerald-400',
  },
  warning: {
    label: 'WASPADA',
    cls: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
    bar: 'bg-amber-400',
    text: 'text-amber-400',
  },
  over: {
    label: 'OVER',
    cls: 'text-red-400 bg-red-500/10 border-red-500/20',
    bar: 'bg-red-400',
    text: 'text-red-400',
  },
}

/* --------------------------------------------------------------
   Animasi bar — mulai dari 0 saat data/datang periode berubah
   -------------------------------------------------------------- */
const barsReady = ref(false)

watch(
  [() => budgetsStore.loading, () => budgetsStore.selectedPeriod],
  ([loading]) => {
    if (loading) return
    barsReady.value = false
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        barsReady.value = true
      })
    )
  },
  { immediate: true }
)

function barWidth(percentage) {
  if (!barsReady.value) return '0%'
  return `${Math.min(percentage, 100)}%`
}

function dailyFor(budget) {
  return budget.limitAmount > 0
    ? Math.floor(budget.limitAmount / budgetsStore.daysInMonth)
    : 0
}
</script>

<template>
  <div class="space-y-6">
    <!-- ============================================================
         HEADER — judul + stepper bulan + CTA putih
         ============================================================ -->
    <div class="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
      <div>
        <h1 class="text-[#FAFAFA] text-2xl font-semibold tracking-tight">Anggaran Bulanan</h1>
        <p class="text-[#A1A1AA] text-sm mt-1">
          Tetapkan batas per kategori dan pantau pengeluaranmu tiap bulan.
        </p>
      </div>

      <div class="flex items-center gap-2 flex-wrap">
        <!-- Stepper periode -->
        <div class="flex items-center gap-1 bg-[#18181B] border border-[#2E2E32] rounded-lg p-1">
          <button
            type="button"
            class="p-1.5 rounded-md text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-[#27272A] transition-colors"
            aria-label="Bulan sebelumnya"
            @click="budgetsStore.shiftPeriod(-1)"
          >
            <ChevronLeft class="w-4 h-4" />
          </button>
          <span
            class="text-[#FAFAFA] text-sm font-medium tabular-nums px-2 min-w-[124px] text-center"
          >
            {{ budgetsStore.periodLabel }}
          </span>
          <button
            type="button"
            class="p-1.5 rounded-md text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-[#27272A] transition-colors"
            aria-label="Bulan berikutnya"
            @click="budgetsStore.shiftPeriod(1)"
          >
            <ChevronRight class="w-4 h-4" />
          </button>
        </div>

        <!-- CTA utama -->
        <button
          type="button"
          class="flex items-center gap-2 px-3.5 py-2.5 rounded-lg bg-[#FAFAFA] text-[#09090B] text-sm font-semibold hover:bg-zinc-200 transition-colors"
          @click="openAdd"
        >
          <Plus class="w-4 h-4" />
          <span>Buat Kategori Budget</span>
        </button>
      </div>
    </div>

    <!-- ============================================================
         SKELETON — saat muat
         ============================================================ -->
    <div v-if="budgetsStore.loading" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      <div
        v-for="i in 3"
        :key="i"
        class="bg-[#111113] border border-[#222226] rounded-xl p-5 animate-pulse"
      >
        <div class="flex items-center gap-3 mb-4">
          <div class="w-10 h-10 rounded-lg bg-[#18181B]" />
          <div class="space-y-2 flex-1">
            <div class="h-3 w-24 bg-[#18181B] rounded" />
            <div class="h-2.5 w-32 bg-[#18181B] rounded" />
          </div>
        </div>
        <div class="h-6 w-36 bg-[#18181B] rounded mb-4" />
        <div class="h-1.5 w-full bg-[#18181B] rounded-full" />
      </div>
    </div>

    <!-- ============================================================
         EMPTY STATE — belum ada anggaran di periode terpilih
         ============================================================ -->
    <div
      v-else-if="!budgetsStore.periodBudgets.length"
      class="bg-[#111113] border border-[#222226] rounded-xl p-10 text-center"
    >
      <div
        class="w-12 h-12 rounded-full bg-[#18181B] border border-[#222226] flex items-center justify-center mx-auto mb-4"
      >
        <PieChart class="w-6 h-6 text-[#52525B]" />
      </div>
      <h2 class="text-[#FAFAFA] text-lg font-semibold">
        Belum ada anggaran untuk {{ budgetsStore.periodLabel }}
      </h2>
      <p class="text-[#A1A1AA] text-sm mt-1.5 max-w-sm mx-auto leading-relaxed">
        Buat kategori budget agar pengeluaranmu punya batas yang jelas setiap bulan.
      </p>
      <button
        type="button"
        class="mt-5 inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#FAFAFA] text-[#09090B] text-sm font-semibold hover:bg-zinc-200 transition-colors"
        @click="openAdd"
      >
        <Plus class="w-4 h-4" />
        Buat Kategori Budget
      </button>
    </div>

    <template v-else>
      <!-- ============================================================
           KARTU RINGKASAN TOTAL
           ============================================================ -->
      <section
        class="bg-[#111113] border border-[#222226] rounded-xl p-5 sm:p-6 space-y-5"
        aria-label="Ringkasan total anggaran bulan ini"
      >
        <!-- Baris label + badge + range periode -->
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="flex items-center gap-2.5">
            <span class="text-[#71717A] text-[10px] uppercase tracking-widest font-medium">
              Total Anggaran Bulan Ini
            </span>
            <span
              :class="[
                'text-[10px] font-semibold px-2 py-0.5 rounded-full border uppercase tracking-wider',
                STATUS[totalStatus].cls,
              ]"
            >
              {{ budgetsStore.totalPercentage }}% terpakai
            </span>
          </div>
          <span class="flex items-center gap-1.5 text-[#71717A] text-xs tabular-nums">
            <CalendarDays class="w-3.5 h-3.5" />
            {{ periodRangeLabel }} · sisa {{ budgetsStore.remainingDaysInMonth }} hari
          </span>
        </div>

        <!-- Angka besar beranimasi -->
        <div class="flex flex-wrap items-end justify-between gap-3">
          <div class="flex items-baseline gap-2 flex-wrap">
            <p class="text-[#FAFAFA] text-3xl font-semibold tabular-nums tracking-tight">
              {{ formatIDR(animSpent) }}
            </p>
            <p class="text-[#71717A] text-sm tabular-nums">
              dari {{ formatIDR(budgetsStore.totalLimit) }}
            </p>
          </div>
          <p
            v-if="!overBudget"
            class="flex items-center gap-1.5 text-emerald-400 text-sm font-medium tabular-nums"
          >
            <span class="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            Tersisa {{ formatIDR(budgetsStore.totalLimit - budgetsStore.totalSpent) }}
          </p>
          <p
            v-else
            class="flex items-center gap-1.5 text-red-400 text-sm font-medium tabular-nums"
          >
            <span class="w-1.5 h-1.5 rounded-full bg-red-400" />
            Lebih {{ formatIDR(budgetsStore.totalSpent - budgetsStore.totalLimit) }}
          </p>
        </div>

        <!-- Progress bar 6px -->
        <div
          class="h-1.5 w-full rounded-full bg-[#27272A] overflow-hidden"
          role="progressbar"
          :aria-valuenow="budgetsStore.totalPercentage"
          aria-valuemin="0"
          aria-valuemax="100"
        >
          <div
            :class="['h-full rounded-full transition-all duration-500 ease-out', STATUS[totalStatus].bar]"
            :style="{ width: barWidth(budgetsStore.totalPercentage) }"
          />
        </div>

        <!-- Kotak panduan -->
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div class="bg-[#18181B] border border-[#2E2E32] rounded-lg p-3.5 flex items-start gap-3">
            <ShieldCheck
              :class="[
                'w-4 h-4 mt-0.5 flex-shrink-0',
                overBudget ? 'text-red-400' : 'text-emerald-400',
              ]"
            />
            <div class="min-w-0">
              <template v-if="!overBudget">
                <p class="text-[#FAFAFA] text-sm font-medium">
                  Aman dipakai {{ formatIDR(budgetsStore.safeDailySpend) }}/hari sampai akhir
                  bulan
                </p>
                <p class="text-[#71717A] text-xs mt-0.5 leading-relaxed">
                  Sisa alokasi {{ formatIDR(budgetsStore.totalLimit - budgetsStore.totalSpent) }}
                  dalam {{ budgetsStore.remainingDaysInMonth }} hari ke depan
                </p>
              </template>
              <template v-else>
                <p class="text-red-400 text-sm font-medium">Melebihi batas bulan ini</p>
                <p class="text-[#71717A] text-xs mt-0.5 leading-relaxed">
                  Pengeluaran sudah {{ budgetsStore.totalPercentage }}% dari total limit — kurangi
                  pengeluaran sebelum periode berikutnya
                </p>
              </template>
            </div>
          </div>

          <div class="bg-[#18181B] border border-[#2E2E32] rounded-lg p-3.5 flex items-start gap-3">
            <Layers class="w-4 h-4 mt-0.5 flex-shrink-0 text-[#A1A1AA]" />
            <div class="min-w-0">
              <p class="text-[#FAFAFA] text-sm font-medium">
                {{ safeCount }} dari {{ budgetsStore.periodBudgets.length }} kategori aman
              </p>
              <p class="text-[#71717A] text-xs mt-0.5 leading-relaxed">
                {{
                  attentionCount > 0
                    ? `${attentionCount} kategori perlu perhatian`
                    : 'Semua kategori di bawah ambang 80%'
                }}
              </p>
            </div>
          </div>
        </div>
      </section>

      <!-- ============================================================
           FILTER PILLS STATUS
           ============================================================ -->
      <div
        class="flex items-center gap-2 overflow-x-auto pb-1"
        role="tablist"
        aria-label="Filter status anggaran"
      >
        <button
          v-for="tab in filterTabs"
          :key="tab.value"
          type="button"
          role="tab"
          :aria-selected="statusFilter === tab.value"
          :class="[
            'flex items-center gap-2 px-3.5 py-2 rounded-lg border text-sm font-medium whitespace-nowrap transition-colors',
            statusFilter === tab.value
              ? 'bg-[#18181B] border-[#2E2E32] text-[#FAFAFA]'
              : 'bg-transparent border-[#222226] text-[#A1A1AA] hover:text-[#FAFAFA] hover:border-[#333337]',
          ]"
          @click="statusFilter = tab.value"
        >
          <span v-if="tab.dot" :class="['w-1.5 h-1.5 rounded-full', tab.dot]" />
          {{ tab.label }} ({{ tab.count }})
        </button>
      </div>

      <!-- ============================================================
           GRID KARTU KATEGORI
           ============================================================ -->
      <div
        v-if="filteredBudgets.length"
        class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
      >
        <article
          v-for="b in filteredBudgets"
          :key="b.id"
          class="bg-[#111113] border border-[#222226] rounded-xl p-5 flex flex-col hover:border-[#333337] transition-colors"
        >
          <!-- Kepala kartu -->
          <div class="flex items-start justify-between gap-3 mb-4">
            <div class="flex items-center gap-3 min-w-0">
              <div
                class="w-10 h-10 rounded-lg bg-[#18181B] border border-[#2E2E32] flex items-center justify-center flex-shrink-0"
              >
                <component :is="iconFor(b.icon)" class="w-5 h-5 text-[#A1A1AA]" />
              </div>
              <div class="min-w-0">
                <h3 class="text-[#FAFAFA] text-sm font-semibold truncate">{{ b.category }}</h3>
                <p class="text-[#71717A] text-[11px] tabular-nums mt-0.5">
                  Limit {{ formatIDR(b.limitAmount) }}
                </p>
              </div>
            </div>
            <span
              :class="[
                'text-[10px] font-semibold px-2 py-0.5 rounded-full border flex-shrink-0 tracking-wider',
                STATUS[b.status].cls,
              ]"
            >
              {{ STATUS[b.status].label }}
            </span>
          </div>

          <!-- Nominal terpakai -->
          <div class="flex items-end justify-between gap-2">
            <p class="text-[#FAFAFA] text-xl font-semibold tabular-nums tracking-tight">
              {{ formatIDR(b.currentSpend) }}
            </p>
            <p class="text-[#71717A] text-[11px] tabular-nums flex-shrink-0">terpakai</p>
          </div>

          <!-- Sisa / defisit kuota -->
          <div class="flex items-center justify-between gap-2 mt-1.5">
            <span class="text-[#71717A] text-[11px]">
              {{ b.status === 'over' ? 'Defisit' : 'Sisa Kuota' }}
            </span>
            <span :class="['text-xs font-semibold tabular-nums', STATUS[b.status].text]">
              <template v-if="b.status === 'over'">
                Over {{ formatIDR(Math.abs(b.remaining)) }}
              </template>
              <template v-else>Sisa {{ formatIDR(b.remaining) }}</template>
            </span>
          </div>

          <!-- Progress bar 6px -->
          <div
            class="mt-3 h-1.5 w-full rounded-full bg-[#27272A] overflow-hidden"
            role="progressbar"
            :aria-valuenow="b.percentage"
            aria-valuemin="0"
            aria-valuemax="100"
            :aria-label="`Pemakaian anggaran ${b.category}`"
          >
            <div
              :class="['h-full rounded-full transition-all duration-500 ease-out', STATUS[b.status].bar]"
              :style="{ width: barWidth(b.percentage) }"
            />
          </div>

          <!-- Footer -->
          <div
            class="mt-4 pt-3.5 border-t border-[#222226] flex items-center justify-between gap-3"
          >
            <p class="text-[#71717A] text-[11px] tabular-nums">
              Batas harian: ± {{ formatIDR(dailyFor(b)) }}/hari
            </p>
            <button
              type="button"
              class="flex items-center gap-1 text-[#A1A1AA] hover:text-[#FAFAFA] text-xs font-medium transition-colors flex-shrink-0"
              @click="openEdit(b)"
            >
              Atur batas
              <ArrowRight class="w-3.5 h-3.5" />
            </button>
          </div>
        </article>
      </div>

      <!-- Filter aktif tapi tidak ada kartu yang cocok -->
      <div
        v-else
        class="bg-[#111113] border border-[#222226] rounded-xl p-8 text-center"
      >
        <p class="text-[#A1A1AA] text-sm">
          Tidak ada kategori dengan status
          <span class="text-[#FAFAFA] font-medium">
            {{ filterTabs.find((t) => t.value === statusFilter)?.label }}
          </span>
          di bulan ini.
        </p>
        <button
          type="button"
          class="mt-4 text-[#A1A1AA] hover:text-[#FAFAFA] text-sm font-medium transition-colors"
          @click="statusFilter = 'all'"
        >
          Tampilkan semua kategori
        </button>
      </div>
    </template>

    <!-- ============================================================
         MODAL
         ============================================================ -->
    <BudgetModal
      :open="showBudgetModal"
      :edit-budget="editingBudget"
      :saving="budgetSaving"
      :deleting="budgetDeleting"
      :error="budgetError"
      @close="showBudgetModal = false"
      @save="handleSave"
      @delete="handleDelete"
    />
  </div>
</template>
