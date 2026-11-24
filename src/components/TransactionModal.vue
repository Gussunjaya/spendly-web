<script setup>
import { ref, computed, watch } from 'vue'
import BaseModal from './BaseModal.vue'
import { useAuthStore } from '../stores/auth'
import { useWalletsStore } from '../stores/wallets'
import { formatIDR, toDate } from '../utils/format'
import { STANDARD_CATEGORIES } from '../utils/categories'
import { ArrowUpRight, ArrowDownLeft, Check, Bell } from 'lucide-vue-next'

const props = defineProps({
  open: { type: Boolean, required: true },
  saving: { type: Boolean, default: false },
  error: { type: String, default: '' },
  transaction: { type: Object, default: null },
})

const emit = defineEmits(['close', 'save'])

const authStore = useAuthStore()
const walletsStore = useWalletsStore()

/* Form state */
const type = ref('expense') // expense | income
const amount = ref('')
const category = ref('Makan & Minum')
const walletId = ref('')
const method = ref('')
const datetime = ref('')
const description = ref('')
const notifyDiscord = ref(true)

const isEditing = computed(() => !!props.transaction?.id)
const categories = STANDARD_CATEGORIES
const availableWallets = computed(() => walletsStore.wallets.filter((w) => !w.isDeleted))

/* Nominal numerik */
const amountNum = computed(() => Number(amount.value.replace(/[^0-9]/g, '')) || 0)
const isValid = computed(() => amountNum.value > 0 && !!walletId.value)

/* Default datetime: sekarang dalam format input datetime-local */
function nowLocalInput() {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
}

function toLocalInput(value) {
  const d = toDate(value)
  if (Number.isNaN(d.getTime())) return nowLocalInput()
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
}

function resetForm() {
  const tx = props.transaction
  type.value = tx?.type === 'income' ? 'income' : 'expense'
  amount.value = tx ? String(tx.amount ?? '') : ''
  category.value = tx?.category || 'Makan & Minum'
  walletId.value = tx?.walletId || availableWallets.value[0]?.id || ''
  method.value = tx?.method || availableWallets.value.find((w) => w.id === walletId.value)?.name || ''
  datetime.value = tx ? toLocalInput(tx.timestamp) : nowLocalInput()
  description.value = tx?.description || ''
  notifyDiscord.value = true
}

watch(
  [() => props.open, () => props.transaction],
  ([val]) => {
    if (val) resetForm()
  },
  { immediate: true }
)

/* Submit */
function handleSubmit() {
  if (!isValid.value || props.saving) return
  emit('save', {
    id: props.transaction?.id || null,
    type: type.value,
    amount: amountNum.value,
    category: category.value,
    walletId: walletId.value,
    method: method.value || availableWallets.value.find((w) => w.id === walletId.value)?.name || '',
    description: description.value,
    timestamp: datetime.value ? new Date(datetime.value) : new Date(),
    notifyDiscord: notifyDiscord.value,
  })
}

function close() {
  emit('close')
}
</script>

<template>
  <BaseModal
    :open="open"
    :title="isEditing ? 'Edit Transaksi' : 'Catat Transaksi Baru'"
    :subtitle="isEditing ? 'Perbarui nominal, kategori, dan keterangan transaksi' : 'Catat pengeluaran atau pemasukan secara manual'"
    :maxWidth="'max-w-lg'"
    @close="close"
  >
    <form id="transaction-form" @submit.prevent="handleSubmit" class="space-y-5">
      <div v-if="error" class="bg-red-500/10 border border-red-500/30 rounded-lg p-3 text-red-300 text-xs">
        {{ error }}
      </div>

      <!-- Segmented toggle: Pengeluaran / Pemasukan -->
      <div
        class="grid grid-cols-2 gap-2 p-1 bg-[#18181B] border border-[#2E2E32] rounded-xl"
        role="radiogroup"
        aria-label="Tipe transaksi"
      >
        <button
          type="button"
          role="radio"
          :aria-checked="type === 'expense'"
          :class="[
            'flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg border text-sm font-medium transition-all',
            type === 'expense'
              ? 'bg-red-500/10 border-red-500/40 text-red-400'
              : 'bg-transparent border-transparent text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-[#222226]',
          ]"
          @click="type = 'expense'"
        >
          <ArrowUpRight class="w-4 h-4" />
          <span>Pengeluaran</span>
        </button>
        <button
          type="button"
          role="radio"
          :aria-checked="type === 'income'"
          :class="[
            'flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg border text-sm font-medium transition-all',
            type === 'income'
              ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-400'
              : 'bg-transparent border-transparent text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-[#222226]',
          ]"
          @click="type = 'income'"
        >
          <ArrowDownLeft class="w-4 h-4" />
          <span>Pemasukan</span>
        </button>
      </div>

      <!-- Nominal -->
      <div>
        <label class="block text-[#71717A] text-[10px] uppercase tracking-widest font-medium mb-1.5">
          Nominal Transaksi
        </label>
        <div class="relative">
          <span
            :class="[
              'absolute left-4 top-1/2 -translate-y-1/2 text-lg font-semibold',
              type === 'expense' ? 'text-red-400' : 'text-emerald-400',
            ]"
          >
            Rp
          </span>
          <input
            type="text"
            inputmode="numeric"
            v-model="amount"
            placeholder="0"
            class="w-full bg-[#18181B] border border-[#2E2E32] rounded-xl pl-14 pr-4 py-4 text-[#FAFAFA] text-2xl font-semibold tabular-nums tracking-tight placeholder:text-[#52525B] focus:outline-none focus:border-[#52525B] transition-colors"
            @input="amount = amount.replace(/[^0-9]/g, '')"
          />
        </div>
        <p v-if="amountNum > 0" class="mt-1.5 text-[#71717A] text-xs tabular-nums">
          {{ formatIDR(amountNum) }}
        </p>
      </div>

      <!-- Wallet + Kategori -->
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label class="block text-[#71717A] text-[10px] uppercase tracking-widest font-medium mb-1.5">
            Dompet / Sumber Dana
          </label>
          <select
            v-model="walletId"
            class="w-full bg-[#18181B] border border-[#2E2E32] rounded-lg px-3.5 py-3 text-[#FAFAFA] text-sm focus:outline-none focus:border-[#52525B] transition-colors"
          >
            <option v-for="w in availableWallets" :key="w.id" :value="w.id">
              {{ w.name }} — {{ formatIDR(w.balance) }}
            </option>
            <option v-if="!availableWallets.length" disabled value="">
              Belum ada wallet
            </option>
          </select>
        </div>
        <div>
          <label class="block text-[#71717A] text-[10px] uppercase tracking-widest font-medium mb-1.5">
            Kategori
          </label>
          <select
            v-model="category"
            class="w-full bg-[#18181B] border border-[#2E2E32] rounded-lg px-3.5 py-3 text-[#FAFAFA] text-sm focus:outline-none focus:border-[#52525B] transition-colors"
          >
            <option v-for="c in categories" :key="c" :value="c">{{ c }}</option>
          </select>
        </div>
      </div>

      <!-- Metode pembayaran -->
      <div>
        <label class="block text-[#71717A] text-[10px] uppercase tracking-widest font-medium mb-1.5">
          Metode
        </label>
        <input
          type="text"
          v-model="method"
          placeholder="Contoh: QRIS, Tunai, GoPay"
          class="w-full bg-[#18181B] border border-[#2E2E32] rounded-lg px-3.5 py-3 text-[#FAFAFA] text-sm placeholder:text-[#52525B] focus:outline-none focus:border-[#52525B] transition-colors"
        />
      </div>

      <!-- Tanggal & Waktu -->
      <div>
        <label class="block text-[#71717A] text-[10px] uppercase tracking-widest font-medium mb-1.5">
          Tanggal & Waktu
        </label>
        <input
          type="datetime-local"
          v-model="datetime"
          class="w-full bg-[#18181B] border border-[#2E2E32] rounded-lg px-3.5 py-3 text-[#FAFAFA] text-sm [color-scheme:dark] focus:outline-none focus:border-[#52525B] transition-colors"
        />
      </div>

      <!-- Catatan -->
      <div>
        <label class="block text-[#71717A] text-[10px] uppercase tracking-widest font-medium mb-1.5">
          Catatan / Keterangan
        </label>
        <textarea
          v-model="description"
          rows="2"
          placeholder="Contoh: Makan siang meeting, gaji bulanan, dll."
          class="w-full bg-[#18181B] border border-[#2E2E32] rounded-lg px-3.5 py-3 text-[#FAFAFA] text-sm placeholder:text-[#52525B] focus:outline-none focus:border-[#52525B] transition-colors resize-none"
        />
      </div>

      <!-- Isolasi role Owner: tidak dirender sama sekali untuk user publik -->
      <div
        v-if="authStore.isOwner"
        class="bg-[#18181B] border border-[#2E2E32] rounded-xl p-4 flex items-center justify-between gap-4"
      >
        <div class="flex items-center gap-3 min-w-0">
          <div class="w-9 h-9 rounded-lg bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center flex-shrink-0">
            <Bell class="w-4 h-4 text-indigo-400" />
          </div>
          <div class="min-w-0">
            <div class="flex items-center gap-2 flex-wrap">
              <p class="text-[#FAFAFA] text-sm font-medium">Kirim Notifikasi Discord</p>
              <span class="text-[9px] uppercase tracking-wider font-semibold px-1.5 py-0.5 rounded bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                Owner
              </span>
            </div>
            <p class="text-[#71717A] text-xs mt-0.5">Kirim ringkasan ke channel bot</p>
          </div>
        </div>
        <button
          type="button"
          role="switch"
          :aria-checked="notifyDiscord"
          aria-label="Kirim notifikasi Discord"
          class="relative w-11 h-6 rounded-full transition-colors flex-shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/50"
          :class="notifyDiscord ? 'bg-emerald-500' : 'bg-[#2E2E32]'"
          @click="notifyDiscord = !notifyDiscord"
        >
          <span
            class="absolute top-1 left-1 w-4 h-4 rounded-full bg-white transition-transform"
            :class="notifyDiscord ? 'translate-x-5' : 'translate-x-0'"
          />
        </button>
      </div>
    </form>

    <template #footer>
      <button
        type="button"
        class="px-4 py-2.5 rounded-lg bg-[#18181B] border border-[#2E2E32] text-[#A1A1AA] font-medium hover:bg-[#27272A] hover:text-[#FAFAFA] hover:border-[#333337] transition-colors"
        @click="close"
      >
        Batal
      </button>
      <button
        type="submit"
        form="transaction-form"
        :disabled="!isValid || saving"
        class="px-4 py-2.5 rounded-lg bg-[#FAFAFA] text-[#09090B] font-semibold hover:bg-zinc-200 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
      >
        <Check class="w-4 h-4" />
        <span>{{ saving ? 'Menyimpan...' : isEditing ? 'Simpan Perubahan' : 'Simpan Transaksi' }}</span>
      </button>
    </template>
  </BaseModal>
</template>
