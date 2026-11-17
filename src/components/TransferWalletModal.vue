<script setup>
import { ref, computed, watch } from 'vue'
import BaseModal from './BaseModal.vue'
import { formatIDR } from '../utils/format'
import { useWalletsStore } from '../stores/wallets'
import { ArrowRight, Info, AlertCircle } from 'lucide-vue-next'

const props = defineProps({
  open: { type: Boolean, required: true },
  saving: { type: Boolean, default: false },
  error: { type: String, default: '' },
})

const emit = defineEmits(['close', 'transfer'])

const walletsStore = useWalletsStore()

/* Form state */
const fromWalletId = ref('')
const toWalletId = ref('')
const amount = ref('')
const note = ref('')

/* Quick fill amounts */
const quickAmounts = [
  { label: 'Rp 100rb', value: 100000 },
  { label: 'Rp 250rb', value: 250000 },
  { label: 'Rp 500rb', value: 500000 },
]

/* Computed: available wallets */
const availableWallets = computed(() => walletsStore.wallets.filter((w) => !w.isDeleted))

const fromWallet = computed(() => availableWallets.value.find((w) => w.id === fromWalletId.value))
const toWallet = computed(() => availableWallets.value.find((w) => w.id === toWalletId.value))

/* Computed: target wallet options (exclude fromWallet) */
const targetWalletOptions = computed(() =>
  availableWallets.value.filter((w) => w.id !== fromWalletId.value)
)

/* Validation */
const amountNum = computed(() => Number(amount.value.replace(/[^0-9]/g, '')) || 0)
const maxAmount = computed(() => Number(fromWallet.value?.balance || 0))
const isValid = computed(
  () => fromWalletId.value && toWalletId.value && amountNum.value > 0 && amountNum.value <= maxAmount.value
)

/* Live preview balances */
const previewFromBalance = computed(() => {
  const bal = Number(fromWallet.value?.balance || 0)
  return formatIDR(Math.max(0, bal - amountNum.value))
})

const previewToBalance = computed(() => {
  const bal = Number(toWallet.value?.balance || 0)
  return formatIDR(bal + amountNum.value)
})

/* Watch open to reset form */
watch(
  () => props.open,
  (val) => {
    if (val) {
      const list = availableWallets.value
      fromWalletId.value = list[0]?.id || ''
      toWalletId.value = list[1]?.id || ''
      amount.value = ''
      note.value = ''
    }
  },
  { immediate: true }
)

/* Auto-select target when source changes */
watch(fromWalletId, (newFrom) => {
  const opts = targetWalletOptions.value
  if (!opts.find((w) => w.id === toWalletId.value)) {
    toWalletId.value = opts[0]?.id || ''
  }
})

/* Quick fill */
function setQuickAmount(val) {
  amount.value = String(val)
}

function fillAll() {
  amount.value = String(maxAmount.value)
}

/* Submit */
function handleSubmit() {
  if (!isValid.value || props.saving) return
  emit('transfer', {
    fromWalletId: fromWalletId.value,
    toWalletId: toWalletId.value,
    amount: amountNum.value,
    note: note.value.trim(),
  })
}

function close() {
  emit('close')
}
</script>

<template>
  <BaseModal
    :open="open"
    title="Transfer Antar Wallet"
    subtitle="Pindahkan saldo antar wallet Anda tanpa memengaruhi Budgeting"
    :maxWidth="'max-w-lg'"
    @close="close"
  >
    <form id="transfer-form" @submit.prevent="handleSubmit" class="space-y-5">
      <div v-if="error" class="bg-red-500/10 border border-red-500/30 rounded-lg p-3 text-red-300 text-xs">
        {{ error }}
      </div>
      <!-- Dari Wallet -->
      <div>
        <label class="block text-[#71717A] text-[10px] uppercase tracking-widest font-medium mb-1.5">
          Dari Wallet
        </label>
        <select
          v-model="fromWalletId"
          class="w-full bg-[#18181B] border border-[#2E2E32] rounded-lg px-3.5 py-3 text-[#FAFAFA] text-sm focus:outline-none focus:border-[#52525B] transition-colors"
        >
          <option v-for="w in availableWallets" :key="w.id" :value="w.id">
            {{ w.name }} — {{ formatIDR(w.balance) }}
          </option>
        </select>
      </div>

      <!-- Ke Wallet -->
      <div>
        <label class="block text-[#71717A] text-[10px] uppercase tracking-widest font-medium mb-1.5">
          Ke Wallet
        </label>
        <select
          v-model="toWalletId"
          class="w-full bg-[#18181B] border border-[#2E2E32] rounded-lg px-3.5 py-3 text-[#FAFAFA] text-sm focus:outline-none focus:border-[#52525B] transition-colors"
          :disabled="!targetWalletOptions.length"
        >
          <option v-for="w in targetWalletOptions" :key="w.id" :value="w.id">
            {{ w.name }} — {{ formatIDR(w.balance) }}
          </option>
          <option v-if="!targetWalletOptions.length" disabled value="">
            Tambah wallet lain terlebih dahulu
          </option>
        </select>
      </div>

      <!-- Nominal Transfer -->
      <div>
        <label class="block text-[#71717A] text-[10px] uppercase tracking-widest font-medium mb-1.5">
          Nominal Transfer
        </label>
        <div class="relative">
          <span class="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#71717A]">Rp</span>
          <input
            type="text"
            inputmode="numeric"
            v-model="amount"
            :placeholder="formatIDR(maxAmount)"
            class="w-full bg-[#18181B] border border-[#2E2E32] rounded-lg pl-11 pr-3.5 py-3 text-[#FAFAFA] text-sm text-right tabular-nums placeholder:text-[#52525B] focus:outline-none focus:border-[#52525B] transition-colors"
            @input="amount = amount.replace(/[^0-9]/g, '')"
          />
        </div>

        <!-- Quick fill pills -->
        <div class="flex flex-wrap gap-2 mt-3">
          <button
            v-for="q in quickAmounts"
            :key="q.value"
            type="button"
            class="px-3 py-1.5 rounded-lg bg-[#18181B] border border-[#2E2E32] text-[#A1A1AA] text-xs font-medium hover:bg-[#27272A] hover:text-[#FAFAFA] hover:border-[#333337] transition-colors"
            @click="setQuickAmount(q.value)"
            :disabled="q.value > maxAmount"
          >
            {{ q.label }}
          </button>
          <button
            type="button"
            class="px-3 py-1.5 rounded-lg bg-[#18181B] border border-[#2E2E32] text-[#A1A1AA] text-xs font-medium hover:bg-[#27272A] hover:text-[#FAFAFA] hover:border-[#333337] transition-colors"
            @click="fillAll"
            :disabled="maxAmount <= 0"
          >
            Semua Saldo
          </button>
        </div>

        <!-- Validation message -->
        <p v-if="amountNum > maxAmount && maxAmount > 0" class="mt-1.5 text-red-400 text-xs">
          Melebihi saldo tersedia ({{ formatIDR(maxAmount) }})
        </p>
      </div>

      <!-- Catatan (opsional) -->
      <div>
        <label class="block text-[#71717A] text-[10px] uppercase tracking-widest font-medium mb-1.5">
          Catatan (opsional)
        </label>
        <textarea
          v-model="note"
          rows="2"
          placeholder="Contoh: Bayar cicilan, isi saldo e-wallet, dll."
          class="w-full bg-[#18181B] border border-[#2E2E32] rounded-lg px-3.5 py-3 text-[#FAFAFA] text-sm placeholder:text-[#52525B] focus:outline-none focus:border-[#52525B] transition-colors resize-none"
        />
      </div>

      <!-- Info Box -->
      <div class="bg-[#18181B] border border-[#2E2E32] rounded-lg p-3 flex items-start gap-3">
        <Info class="w-4 h-4 text-sky-400 flex-shrink-0 mt-0.5" />
        <div class="text-[#A1A1AA] text-xs leading-relaxed">
          <p class="font-medium text-[#FAFAFA] mb-1">Transfer Internal</p>
          <p>Memindahkan saldo antar wallet Anda <strong>tidak dihitung sebagai pengeluaran</strong> dan <strong>tidak memotong kuota Budgeting</strong>. Kedua wallet tetap mencatat mutasi untuk keperluan pencatatan.</p>
        </div>
      </div>

      <!-- Live Preview -->
      <div v-if="fromWalletId && toWalletId" class="bg-[#18181B] border border-[#2E2E32] rounded-lg p-4 space-y-3">
        <p class="text-[#71717A] text-[10px] uppercase tracking-widest font-medium">Pratinjau Perubahan Saldo</p>
        <div class="grid grid-cols-2 gap-4">
          <div class="space-y-1.5">
            <p class="text-[#A1A1AA] text-xs">Dari: {{ fromWallet?.name }}</p>
            <div class="flex items-center justify-between text-xs">
              <span class="text-[#A1A1AA]">Sebelum</span>
              <span class="text-[#FAFAFA] tabular-nums font-medium">{{ formatIDR(fromWallet?.balance) }}</span>
            </div>
            <div class="flex items-center justify-between text-xs">
              <span class="text-red-400">Sesudah</span>
              <span class="text-red-400 tabular-nums font-medium">{{ previewFromBalance }}</span>
            </div>
            <div class="h-1 bg-[#09090B] rounded-full overflow-hidden">
              <div
                class="h-full bg-red-500/50 transition-all duration-300"
                :style="{ width: fromWallet?.balance ? `${(amountNum / Number(fromWallet.balance)) * 100}%` : '0%' }"
              />
            </div>
          </div>
          <div class="space-y-1.5">
            <p class="text-[#A1A1AA] text-xs">Ke: {{ toWallet?.name }}</p>
            <div class="flex items-center justify-between text-xs">
              <span class="text-[#A1A1AA]">Sebelum</span>
              <span class="text-[#FAFAFA] tabular-nums font-medium">{{ formatIDR(toWallet?.balance) }}</span>
            </div>
            <div class="flex items-center justify-between text-xs">
              <span class="text-emerald-400">Sesudah</span>
              <span class="text-emerald-400 tabular-nums font-medium">{{ previewToBalance }}</span>
            </div>
            <div class="h-1 bg-[#09090B] rounded-full overflow-hidden">
              <div
                class="h-full bg-emerald-500/50 transition-all duration-300"
                :style="{
                  width: toWallet?.balance
                    ? `${((Number(toWallet.balance) + amountNum) / (Number(toWallet.balance) + maxAmount)) * 100}%`
                    : '0%'
                }"
              />
            </div>
          </div>
        </div>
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
        form="transfer-form"
        :disabled="!isValid || saving"
        class="px-4 py-2.5 rounded-lg bg-[#FAFAFA] text-[#09090B] font-semibold hover:bg-zinc-200 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {{ saving ? 'Memproses...' : 'Transfer Sekarang' }}
      </button>
    </template>
  </BaseModal>
</template>