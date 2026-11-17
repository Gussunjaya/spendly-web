<script setup>
import { ref, computed, watch } from 'vue'
import BaseModal from './BaseModal.vue'
import { formatIDR } from '../utils/format'
import { CreditCard, Smartphone, Wallet as WalletIcon } from 'lucide-vue-next'

const props = defineProps({
  open: { type: Boolean, required: true },
  editingWallet: { type: Object, default: null },
  saving: { type: Boolean, default: false },
  error: { type: String, default: '' },
})

const emit = defineEmits(['close', 'save'])

/* Form state */
const name = ref('')
const type = ref('Tunai')
const balance = ref('')
const color = ref('#34D399')

const walletTypes = [
  { value: 'Bank', label: 'Bank', icon: CreditCard, color: '#34D399' },
  { value: 'E-Wallet', label: 'E-Wallet', icon: Smartphone, color: '#38BDF8' },
  { value: 'Tunai', label: 'Tunai', icon: WalletIcon, color: '#FBBF24' },
]

const colorOptions = ['#34D399', '#38BDF8', '#A78BFA', '#FBBF24', '#71717A']

/* Live preview computed */
const previewName = computed(() => name.value || 'Nama Wallet')
const previewType = computed(() => type.value)
const previewColor = computed(() => color.value)
const previewBalance = computed(() => formatIDR(Number(balance.value) || 0))

/* Watch open to populate/edit mode */
function resetForm() {
  name.value = ''
  type.value = 'Tunai'
  balance.value = ''
  color.value = '#34D399'
}

function populateForm(wallet) {
  name.value = wallet.name || ''
  type.value = wallet.type || 'Tunai'
  balance.value = wallet.balance ? String(wallet.balance) : ''
  color.value = wallet.color || '#34D399'
}

watch(
  () => props.open,
  (val) => {
    if (val) {
      if (props.editingWallet) {
        populateForm(props.editingWallet)
      } else {
        resetForm()
      }
    }
  },
  { immediate: true }
)

/* Submit */
function handleSubmit() {
  if (!name.value.trim() || props.saving) return
  emit('save', {
    name: name.value.trim(),
    type: type.value,
    balance: Number(balance.value) || 0,
    color: color.value,
  })
}

function close() {
  emit('close')
}
</script>

<template>
  <BaseModal
    :open="open"
    :title="editingWallet ? 'Edit Wallet' : 'Tambah Wallet Baru'"
    :subtitle="editingWallet ? 'Perbarui detail wallet ini' : 'Buat wallet baru untuk mulai mencatat keuangan'"
    @close="close"
  >
    <form id="wallet-form" @submit.prevent="handleSubmit" class="space-y-5">
      <div v-if="error" class="bg-red-500/10 border border-red-500/30 rounded-lg p-3 text-red-300 text-xs">
        {{ error }}
      </div>
      <!-- Nama Wallet -->
      <div>
        <label class="block text-[#71717A] text-[10px] uppercase tracking-widest font-medium mb-1.5">
          Nama Wallet
        </label>
        <input
          type="text"
          v-model="name"
          placeholder="Contoh: BCA Utama, GoPay, Dompet Fisik"
          class="w-full bg-[#18181B] border border-[#2E2E32] rounded-lg px-3.5 py-3 text-[#FAFAFA] text-sm placeholder:text-[#52525B] focus:outline-none focus:border-[#52525B] transition-colors"
        />
      </div>

      <!-- Tipe Wallet -->
      <div>
        <label class="block text-[#71717A] text-[10px] uppercase tracking-widest font-medium mb-1.5">
          Tipe Wallet
        </label>
        <div class="flex gap-2" role="radiogroup" aria-label="Pilih tipe wallet">
          <template v-for="t in walletTypes" :key="t.value">
            <button
              type="button"
              :class="[
                'flex-1 flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg border-2 transition-all',
                type === t.value
                  ? 'bg-[#18181B] border-emerald-500/50 text-[#FAFAFA]'
                  : 'bg-[#111113] border-[#222226] text-[#A1A1AA] hover:border-[#333337] hover:text-[#FAFAFA]',
              ]"
              @click="type = t.value"
              :aria-pressed="type === t.value"
            >
              <component :is="t.icon" :class="['w-4 h-4', type === t.value ? 'text-emerald-400' : 'text-[#71717A]']" />
              <span class="text-sm font-medium">{{ t.label }}</span>
            </button>
          </template>
        </div>
      </div>

      <!-- Saldo Awal -->
      <div>
        <label class="block text-[#71717A] text-[10px] uppercase tracking-widest font-medium mb-1.5">
          Saldo Awal
        </label>
        <div class="relative">
          <span class="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#71717A]">Rp</span>
          <input
            type="text"
            inputmode="numeric"
            v-model="balance"
            placeholder="0"
            class="w-full bg-[#18181B] border border-[#2E2E32] rounded-lg pl-11 pr-3.5 py-3 text-[#FAFAFA] text-sm text-right tabular-nums placeholder:text-[#52525B] focus:outline-none focus:border-[#52525B] transition-colors"
            @input="balance = balance.replace(/[^0-9]/g, '')"
          />
        </div>
      </div>

      <!-- Pilihan Warna -->
      <div>
        <label class="block text-[#71717A] text-[10px] uppercase tracking-widest font-medium mb-1.5">
          Warna Aksen
        </label>
        <div class="flex gap-2" role="radiogroup" aria-label="Pilih warna aksen">
          <button
            v-for="c in colorOptions"
            :key="c"
            type="button"
            :class="[
              'w-10 h-10 rounded-full border-2 transition-all',
              color === c ? 'border-[#FAFAFA] ring-2 ring-emerald-500/30' : 'border-transparent hover:border-[#333337]',
            ]"
            :style="{ backgroundColor: c }"
            @click="color = c"
            :aria-pressed="color === c"
            :aria-label="`Warna aksen ${c}`"
          />
        </div>
      </div>

      <!-- Live Card Preview -->
      <div class="bg-[#18181B] border border-[#2E2E32] rounded-xl p-4 space-y-3">
        <p class="text-[#71717A] text-[10px] uppercase tracking-widest font-medium">Pratinjau Kartu</p>
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-3">
            <div
              class="w-10 h-10 rounded-lg flex items-center justify-center"
              :style="{ backgroundColor: previewColor + '20', borderColor: previewColor + '50' }"
            >
              <component
                :is="walletTypes.find((t) => t.value === previewType)?.icon || WalletIcon"
                class="w-5 h-5"
                :style="{ color: previewColor }"
              />
            </div>
            <div>
              <p class="text-[#FAFAFA] font-semibold">{{ previewName }}</p>
              <span
                class="text-[10px] font-medium px-2 py-0.5 rounded-full"
                :style="{
                  backgroundColor: previewColor + '15',
                  color: previewColor,
                  borderColor: previewColor + '30',
                }"
              >
                {{ previewType }}
              </span>
            </div>
          </div>
          <p class="text-[#FAFAFA] font-semibold tabular-nums text-lg">{{ previewBalance }}</p>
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
        form="wallet-form"
        :disabled="saving || !name.trim()"
        class="px-4 py-2.5 rounded-lg bg-[#FAFAFA] text-[#09090B] font-semibold hover:bg-zinc-200 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {{ saving ? 'Menyimpan...' : editingWallet ? 'Simpan Perubahan' : 'Simpan Wallet' }}
      </button>
    </template>
  </BaseModal>
</template>