<script setup>
import { ref, computed, watch } from 'vue'
import BaseModal from './BaseModal.vue'
import { useBudgetsStore } from '../stores/budgets'
import { STANDARD_CATEGORIES } from '../utils/categories'
import { formatIDR } from '../utils/format'
import {
  Utensils,
  Coffee,
  ShoppingBag,
  Car,
  Home,
  Smartphone,
  CalendarDays,
  Trash2,
} from 'lucide-vue-next'

const props = defineProps({
  open: { type: Boolean, required: true },
  editBudget: { type: Object, default: null },
  saving: { type: Boolean, default: false },
  deleting: { type: Boolean, default: false },
  error: { type: String, default: '' },
})

const emit = defineEmits(['close', 'save', 'delete'])

const budgetsStore = useBudgetsStore()

/* Kategori expense saja — Pendapatan bukan pos anggaran */
const categoryOptions = STANDARD_CATEGORIES.filter((c) => c !== 'Pendapatan')

const iconOptions = [
  { name: 'Utensils', icon: Utensils },
  { name: 'Coffee', icon: Coffee },
  { name: 'ShoppingBag', icon: ShoppingBag },
  { name: 'Car', icon: Car },
  { name: 'Home', icon: Home },
  { name: 'Smartphone', icon: Smartphone },
]

const defaultIconByCategory = {
  'Makan & Minum': 'Utensils',
  Transportasi: 'Car',
  'Ngopi & Jajan': 'Coffee',
  'Tagihan & Utilitas': 'Home',
  Belanja: 'ShoppingBag',
  Hiburan: 'Smartphone',
  Lainnya: 'ShoppingBag',
}

/* --------------------------------------------------------------
   Form state
   -------------------------------------------------------------- */
const category = ref(categoryOptions[0])
const icon = ref('Utensils')
const limit = ref('')
const confirmDelete = ref(false)

function resetForm() {
  category.value = categoryOptions[0]
  icon.value = defaultIconByCategory[category.value] || 'Utensils'
  limit.value = ''
  confirmDelete.value = false
}

function populateForm(budget) {
  category.value = budget.category || categoryOptions[0]
  icon.value = budget.icon || defaultIconByCategory[category.value] || 'Utensils'
  limit.value = budget.limitAmount ? String(Math.round(Number(budget.limitAmount))) : ''
  confirmDelete.value = false
}

watch(
  () => props.open,
  (val) => {
    if (val) {
      if (props.editBudget) populateForm(props.editBudget)
      else resetForm()
    } else {
      confirmDelete.value = false
    }
  },
  { immediate: true }
)

/* Input batas tampil terformat ("900.000") sesuai mockup */
const limitDisplay = computed({
  get: () => (limit.value ? Number(limit.value).toLocaleString('id-ID') : ''),
  set: (v) => {
    limit.value = v.replace(/[^0-9]/g, '')
  },
})

const limitNumber = computed(() => Number(limit.value) || 0)

/* User memilih kategori baru → tarik ikon default (tanpa overwrite saat populate) */
function onCategoryChange() {
  icon.value = defaultIconByCategory[category.value] || 'Utensils'
}

function addLimit(step) {
  limit.value = String(limitNumber.value + step)
}

function resetLimit() {
  limit.value = '0'
}

/* Live daily allowance — memakai periode aktif dari store */
const dailyAllowance = computed(() =>
  budgetsStore.daysInMonth > 0 ? Math.floor(limitNumber.value / budgetsStore.daysInMonth) : 0
)

const canSave = computed(() => !!category.value && limitNumber.value > 0)

/* --------------------------------------------------------------
   Actions
   -------------------------------------------------------------- */
function handleSubmit() {
  if (!canSave.value || props.saving) return
  emit('save', {
    id: props.editBudget?.id || null,
    category: category.value,
    icon: icon.value,
    limitAmount: limitNumber.value,
  })
}

function handleDelete() {
  if (props.deleting) return
  /* Dua langkah: klik pertama konfirmasi, klik kedua eksekusi */
  if (!confirmDelete.value) {
    confirmDelete.value = true
    return
  }
  emit('delete', props.editBudget)
}
</script>

<template>
  <BaseModal
    :open="open"
    :title="editBudget ? 'Edit Anggaran' : 'Buat Kategori Budget'"
    :subtitle="
      editBudget
        ? 'Perbarui batas pengeluaran bulanan untuk kategori ini.'
        : 'Tetapkan batas maksimal pengeluaran bulanan untuk memantau arus kas.'
    "
    @close="emit('close')"
  >
    <form id="budget-form" class="space-y-5" @submit.prevent="handleSubmit">
      <div
        v-if="error"
        class="bg-red-500/10 border border-red-500/30 rounded-lg p-3 text-red-300 text-xs"
      >
        {{ error }}
      </div>

      <!-- Nama Kategori -->
      <div>
        <div class="flex items-center justify-between mb-1.5">
          <label
            for="budget-category"
            class="block text-[#71717A] text-[10px] uppercase tracking-widest font-medium"
          >
            Nama Kategori
          </label>
          <span class="text-[#52525B] text-[9px] uppercase tracking-widest">Wajib</span>
        </div>
        <select
          id="budget-category"
          v-model="category"
          class="w-full bg-[#18181B] border border-[#2E2E32] rounded-lg px-3.5 py-3 text-[#FAFAFA] text-sm focus:outline-none focus:border-[#52525B] transition-colors"
          @change="onCategoryChange"
        >
          <option v-for="c in categoryOptions" :key="c" :value="c">
            {{ c }}
          </option>
        </select>
      </div>

      <!-- Pilihan ikon -->
      <div>
        <label class="block text-[#71717A] text-[10px] uppercase tracking-widest font-medium mb-1.5">
          Ikon Kategori
        </label>
        <div class="flex flex-wrap gap-2" role="group" aria-label="Pilih ikon kategori">
          <button
            v-for="o in iconOptions"
            :key="o.name"
            type="button"
            :class="[
              'w-11 h-11 rounded-lg border-2 flex items-center justify-center transition-all',
              icon === o.name
                ? 'bg-[#18181B] border-[#FAFAFA] text-[#FAFAFA]'
                : 'bg-[#111113] border-[#222226] text-[#71717A] hover:border-[#333337] hover:text-[#A1A1AA]',
            ]"
            :aria-pressed="icon === o.name"
            :aria-label="`Ikon ${o.name}`"
            @click="icon = o.name"
          >
            <component :is="o.icon" class="w-4 h-4" />
          </button>
        </div>
      </div>

      <!-- Batas Anggaran Bulanan -->
      <div>
        <label
          for="budget-limit"
          class="block text-[#71717A] text-[10px] uppercase tracking-widest font-medium mb-1.5"
        >
          Batas Anggaran Bulanan
        </label>
        <div
          class="bg-[#18181B] border border-[#2E2E32] rounded-lg px-3.5 py-2.5 flex items-center gap-3 focus-within:border-[#52525B] transition-colors"
        >
          <span class="text-[#A1A1AA] text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#27272A]">
            IDR
          </span>
          <span class="text-[#71717A] text-sm">Rp</span>
          <input
            id="budget-limit"
            v-model="limitDisplay"
            type="text"
            inputmode="numeric"
            placeholder="0"
            class="flex-1 min-w-0 bg-transparent text-right text-[#FAFAFA] text-xl font-semibold tabular-nums tracking-tight placeholder:text-[#52525B] focus:outline-none"
          />
        </div>

        <!-- Tombol cepat -->
        <div class="flex flex-wrap gap-2 mt-3">
          <button
            v-for="q in [100000, 250000, 500000]"
            :key="q"
            type="button"
            class="px-3 py-1.5 rounded-lg bg-[#18181B] border border-[#2E2E32] text-[#A1A1AA] text-xs font-medium hover:bg-[#27272A] hover:text-[#FAFAFA] hover:border-[#333337] transition-colors"
            @click="addLimit(q)"
          >
            +{{ q / 1000 }}rb
          </button>
          <button
            type="button"
            class="px-3 py-1.5 rounded-lg bg-[#18181B] border border-[#2E2E32] text-red-400 text-xs font-medium hover:bg-red-500/10 hover:border-red-500/30 transition-colors"
            @click="resetLimit"
          >
            Reset
          </button>
        </div>
      </div>

      <!-- Live daily allowance preview -->
      <div
        class="bg-[#18181B] border border-[#2E2E32] rounded-lg p-3.5 flex items-center justify-between gap-3"
      >
        <div class="flex items-center gap-2.5 min-w-0">
          <CalendarDays class="w-4 h-4 text-[#71717A] flex-shrink-0" />
          <div class="min-w-0">
            <p class="text-[#FAFAFA] text-sm font-medium">Estimasi batas harian</p>
            <p class="text-[#71717A] text-[11px]">{{ budgetsStore.daysInMonth }} hari di bulan ini</p>
          </div>
        </div>
        <p
          class="text-emerald-400 text-sm font-semibold tabular-nums tracking-tight flex-shrink-0"
          aria-live="polite"
        >
          ± {{ formatIDR(dailyAllowance) }} / hari
        </p>
      </div>
    </form>

    <template #footer>
      <button
        v-if="editBudget"
        type="button"
        :disabled="deleting"
        class="mr-auto px-4 py-2.5 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-sm font-medium hover:bg-red-500/20 transition-colors disabled:opacity-50 flex items-center gap-2"
        @click="handleDelete"
      >
        <Trash2 class="w-4 h-4" />
        <span>{{ deleting ? 'Menghapus...' : confirmDelete ? 'Yakin? Hapus' : 'Hapus' }}</span>
      </button>
      <button
        type="button"
        class="px-4 py-2.5 rounded-lg bg-[#18181B] border border-[#2E2E32] text-[#A1A1AA] text-sm font-medium hover:bg-[#27272A] hover:text-[#FAFAFA] hover:border-[#333337] transition-colors"
        @click="emit('close')"
      >
        Batal
      </button>
      <button
        type="submit"
        form="budget-form"
        :disabled="!canSave || saving"
        class="px-4 py-2.5 rounded-lg bg-[#FAFAFA] text-[#09090B] text-sm font-semibold hover:bg-zinc-200 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {{ saving ? 'Menyimpan...' : 'Simpan Anggaran' }}
      </button>
    </template>
  </BaseModal>
</template>
