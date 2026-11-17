<script setup>
import { ref, computed, watch } from 'vue'
import BaseModal from './BaseModal.vue'
import { useWalletsStore } from '../stores/wallets'
import { formatIDR, formatDate } from '../utils/format'
import { STANDARD_CATEGORIES } from '../utils/categories'
import Papa from 'papaparse'
import { FileText, Upload, Check, AlertTriangle, X } from 'lucide-vue-next'

const props = defineProps({
  open: { type: Boolean, required: true },
  saving: { type: Boolean, default: false },
  error: { type: String, default: '' },
})

const emit = defineEmits(['close', 'import'])

const walletsStore = useWalletsStore()

/* State */
const walletId = ref('')
const fileName = ref('')
const parseError = ref('')
const isDragging = ref(false)
const parsedRows = ref([]) // [{ timestamp, description, category, amount, type }]
const fileInput = ref(null)

const categories = STANDARD_CATEGORIES
const availableWallets = computed(() => walletsStore.wallets.filter((w) => !w.isDeleted))

const isValid = computed(() => !!walletId.value && parsedRows.value.length > 0)

/* --------------------------------------------------------------
   Deteksi kolom umum mutasi bank / e-wallet
   -------------------------------------------------------------- */
const COLUMN_ALIASES = {
  date: ['tanggal', 'date', 'tgl', 'tanggal transaksi', 'transaction date'],
  description: ['keterangan', 'deskripsi', 'description', 'narasi', 'detail', 'merchant'],
  amount: ['nominal', 'jumlah', 'amount', 'nilai', 'nominal transaksi', 'value'],
  type: ['tipe', 'type', 'jenis', 'debit/kredit', 'jenis transaksi'],
}

function pickColumn(fields, aliases) {
  const lower = (fields || []).map((f) => String(f).trim().toLowerCase())
  /* 1. cocok persis */
  for (const alias of aliases) {
    const idx = lower.indexOf(alias)
    if (idx !== -1) return (fields || [])[idx]
  }
  /* 2. mengandung salah satu alias */
  for (let i = 0; i < lower.length; i++) {
    if (aliases.some((a) => lower[i].includes(a))) return (fields || [])[i]
  }
  return null
}

/* Parser nominal: "Rp 85.000", "-85.000", "85.000,50", "(85.000)", "85000 CR" */
function parseAmount(raw) {
  if (raw == null) return 0
  let s = String(raw).trim()
  if (!s) return 0

  let negative = false
  if (/^\(.*\)$/.test(s)) {
    negative = true
    s = s.slice(1, -1)
  }
  if (/\b(dr|debit|d)\b/i.test(s)) negative = true
  s = s.replace(/\b(cr|kredit|k)\b/i, '')
  s = s.replace(/rp\.?/gi, '').replace(/[^\d.,\-]/g, '')

  if (s.includes('-')) negative = true

  /* Hilangkan pemisah ribuan, koma desimal jadi titik */
  s = s.replace(/\./g, '').replace(/,/g, '.')
  s = s.replace(/-/g, '')

  const value = Number.parseFloat(s)
  if (!Number.isFinite(value)) return 0
  return negative ? -value : value
}

/* Parser tanggal: "18 Nov 2026", "18/11/2026", "2026-11-18", "18-11-2026 12:30" */
function parseDate(raw) {
  if (raw == null) return null
  const s = String(raw).trim()
  if (!s) return null

  /* ISO: 2026-11-18[ T hh:mm] */
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2}))?/)
  if (m) return build(+m[1], +m[2], +m[3], m[4] ? +m[4] : 0, m[5] ? +m[5] : 0)

  /* DD/MM/YYYY atau DD-MM-YYYY */
  m = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})(?:[ ,]+(\d{1,2}):(\d{2}))?/)
  if (m) {
    let year = +m[3]
    if (year < 100) year += 2000
    /* Asumsi DD/MM (Indonesia) */
    return build(year, +m[2], +m[1], m[4] ? +m[4] : 0, m[5] ? +m[5] : 0)
  }

  const d = new Date(s)
  return Number.isNaN(d.getTime()) ? null : d
}

function build(year, month, day, hour, minute) {
  const d = new Date(year, month - 1, day, hour, minute)
  return Number.isNaN(d.getTime()) ? null : d
}

/* Tebak kategori dari deskripsi ( ringan, bisa diperbaiki user di pratinjau ) */
const CATEGORY_HINTS = [
  { cat: 'Makan & Minum', words: ['makan', 'resto', 'kafe', 'warung', 'gofood', 'grabfood', 'martabak', 'pizza', 'burger', 'kfc', 'mcd'] },
  { cat: 'Transportasi', words: ['bensin', 'pertamax', 'solar', 'parkir', 'tol', 'grab', 'gojek', 'taksi', 'krl', 'mrt', 'busway'] },
  { cat: 'Ngopi & Jajan', words: ['kopi', 'starbucks', 'kenangan', 'jajan', 'snack', 'bubble'] },
  { cat: 'Tagihan & Utilitas', words: ['listrik', 'pln', 'token', 'air', 'pdam', 'internet', 'wifi', 'pulsa', 'token', 'netflix', 'spotify', 'langganan', 'iuran', 'bpjs'] },
  { cat: 'Belanja', words: ['supermarket', 'indomaret', 'alfamart', 'tokopedia', 'shopee', 'lazada', 'belanja', 'bazar'] },
  { cat: 'Hiburan', words: ['bioskop', 'tiket', 'konser', 'game', 'steam', 'youtube'] },
  { cat: 'Pendapatan', words: ['gaji', 'bonus', 'thr', 'dividen', 'bunga', 'cashback', 'refund', 'refund'] },
]

function guessCategory(description, type) {
  const text = (description || '').toLowerCase()
  for (const hint of CATEGORY_HINTS) {
    if (hint.words.some((w) => text.includes(w))) return hint.cat
  }
  return type === 'income' ? 'Pendapatan' : 'Lainnya'
}

function normalizeType(rawType, amount) {
  const t = String(rawType || '').trim().toLowerCase()
  if (['income', 'masuk', 'pemasukan', 'credit', 'kredit', 'cr'].some((k) => t.includes(k))) return 'income'
  if (['expense', 'keluar', 'pengeluaran', 'debit', 'dr'].some((k) => t.includes(k))) return 'expense'
  /* Fallback: tanda nominal */
  return amount < 0 ? 'expense' : 'income'
}

/* --------------------------------------------------------------
   Parsing file
   -------------------------------------------------------------- */
function handleFile(file) {
  parseError.value = ''
  if (!file) return
  if (!/\.csv$/i.test(file.name) && file.type !== 'text/csv') {
    parseError.value = 'Hanya file .csv yang didukung.'
    return
  }

  Papa.parse(file, {
    header: true,
    skipEmptyLines: true,
    complete(results) {
      const fields = results.meta?.fields || []
      const colDate = pickColumn(fields, COLUMN_ALIASES.date)
      const colDesc = pickColumn(fields, COLUMN_ALIASES.description)
      const colAmount = pickColumn(fields, COLUMN_ALIASES.amount)
      const colType = pickColumn(fields, COLUMN_ALIASES.type)

      if (!colAmount) {
        fileName.value = ''
        parsedRows.value = []
        parseError.value =
          'Kolom nominal tidak ditemukan. Pastikan file punya kolom "Nominal", "Jumlah", atau "Amount".'
        return
      }

      const rows = []
      for (const r of results.data) {
        const amount = parseAmount(r[colAmount])
        if (!amount) continue
        const type = normalizeType(colType ? r[colType] : '', amount)
        const description = colDesc ? String(r[colDesc] || '').trim() : ''
        const date = colDate ? parseDate(r[colDate]) : new Date()

        rows.push({
          timestamp: date || new Date(),
          description,
          amount: Math.abs(amount),
          type,
          category: guessCategory(description, type),
        })
      }

      if (!rows.length) {
        fileName.value = ''
        parsedRows.value = []
        parseError.value = 'File berhasil dibaca tetapi tidak ada baris dengan nominal valid.'
        return
      }

      fileName.value = file.name
      parsedRows.value = rows
    },
    error(err) {
      fileName.value = ''
      parsedRows.value = []
      parseError.value = `Gagal membaca file: ${err?.message || 'format tidak valid'}`
    },
  })
}

function onFileChange(e) {
  const file = e.target.files?.[0]
  if (file) handleFile(file)
  e.target.value = ''
}

/* Drag & drop */
function onDrop(e) {
  isDragging.value = false
  const file = e.dataTransfer?.files?.[0]
  if (file) handleFile(file)
}

function clearFile() {
  fileName.value = ''
  parsedRows.value = []
  parseError.value = ''
}

/* Reset saat modal dibuka */
watch(
  () => props.open,
  (val) => {
    if (val) {
      walletId.value = availableWallets.value[0]?.id || ''
      clearFile()
    }
  },
  { immediate: true }
)

/* Submit */
function handleSubmit() {
  if (!isValid.value || props.saving) return
  emit('import', {
    walletId: walletId.value,
    rows: parsedRows.value.map((r) => ({ ...r, category: r.category })),
  })
}

function close() {
  emit('close')
}
</script>

<template>
  <BaseModal
    :open="open"
    title="Import Mutasi CSV"
    subtitle="Preview hasil parsing sebelum disimpan ke ledger"
    :maxWidth="'max-w-2xl'"
    @close="close"
  >
    <form id="import-csv-form" @submit.prevent="handleSubmit" class="space-y-5">
      <div v-if="error" class="bg-red-500/10 border border-red-500/30 rounded-lg p-3 text-red-300 text-xs">
        {{ error }}
      </div>

      <!-- Target Wallet + Info File -->
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label class="block text-[#71717A] text-[10px] uppercase tracking-widest font-medium mb-1.5">
            Target Wallet
          </label>
          <select
            v-model="walletId"
            class="w-full bg-[#18181B] border border-[#2E2E32] rounded-lg px-3.5 py-3 text-[#FAFAFA] text-sm focus:outline-none focus:border-[#52525B] transition-colors"
          >
            <option v-for="w in availableWallets" :key="w.id" :value="w.id">
              {{ w.name }} — {{ formatIDR(w.balance) }}
            </option>
            <option v-if="!availableWallets.length" disabled value="">Belum ada wallet</option>
          </select>
        </div>

        <!-- File info / dropzone mini -->
        <div>
          <label class="block text-[#71717A] text-[10px] uppercase tracking-widest font-medium mb-1.5">
            Berkas Mutasi
          </label>
          <div
            v-if="fileName"
            class="flex items-center gap-2 bg-[#18181B] border border-[#2E2E32] rounded-lg px-3 py-2.5"
          >
            <FileText class="w-4 h-4 text-emerald-400 flex-shrink-0" />
            <span class="text-[#FAFAFA] text-xs truncate flex-1">{{ fileName }}</span>
            <span class="text-emerald-400 text-[10px] font-semibold uppercase tracking-wider flex-shrink-0">
              {{ parsedRows.length }} baris
            </span>
            <button
              type="button"
              class="p-1 rounded text-[#71717A] hover:text-red-400 transition-colors"
              @click="clearFile"
              aria-label="Hapus file"
            >
              <X class="w-3.5 h-3.5" />
            </button>
          </div>
          <button
            v-else
            type="button"
            class="w-full flex items-center justify-center gap-2 bg-[#18181B] border-2 border-dashed rounded-lg px-3 py-2.5 text-xs transition-colors"
            :class="
              isDragging
                ? 'border-emerald-500/60 text-emerald-400'
                : 'border-[#2E2E32] text-[#A1A1AA] hover:border-[#3f3f46] hover:text-[#FAFAFA]'
            "
            @click="fileInput?.click()"
            @dragover.prevent="isDragging = true"
            @dragleave.prevent="isDragging = false"
            @drop.prevent="onDrop"
          >
            <Upload class="w-4 h-4" />
            <span>{{ isDragging ? 'Lepas file di sini' : 'Pilih / tarik file .csv' }}</span>
          </button>
          <input ref="fileInput" type="file" accept=".csv,text/csv" class="hidden" @change="onFileChange" />
        </div>
      </div>

      <!-- Parse error -->
      <div
        v-if="parseError"
        class="bg-amber-500/10 border border-amber-500/30 rounded-lg p-3 text-amber-400 text-xs flex items-start gap-2"
      >
        <AlertTriangle class="w-4 h-4 flex-shrink-0 mt-0.5" />
        <span>{{ parseError }}</span>
      </div>

      <!-- Preview table -->
      <div v-if="parsedRows.length" class="space-y-2">
        <div class="flex items-center justify-between">
          <p class="text-[#71717A] text-[10px] uppercase tracking-widest font-medium">
            Preview Hasil Parsing ({{ parsedRows.length }} baris)
          </p>
          <span class="text-[10px] text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full font-medium">
            {{ parsedRows.filter((r) => r.type === 'income').length }} masuk /
            {{ parsedRows.filter((r) => r.type === 'expense').length }} keluar
          </span>
        </div>

        <div class="border border-[#222226] rounded-xl overflow-hidden">
          <div class="max-h-64 overflow-y-auto">
            <table class="w-full text-left">
              <thead class="sticky top-0 bg-[#18181B] z-10">
                <tr class="border-b border-[#222226]">
                  <th class="text-[#71717A] text-[10px] uppercase tracking-wider font-medium px-4 py-2.5">Tanggal</th>
                  <th class="text-[#71717A] text-[10px] uppercase tracking-wider font-medium px-4 py-2.5">Keterangan</th>
                  <th class="text-[#71717A] text-[10px] uppercase tracking-wider font-medium px-4 py-2.5">Kategori</th>
                  <th class="text-[#71717A] text-[10px] uppercase tracking-wider font-medium px-4 py-2.5 text-right">Nominal</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="(row, i) in parsedRows"
                  :key="i"
                  class="border-b border-[#222226] last:border-b-0 hover:bg-[#18181B]/60 transition-colors"
                >
                  <td class="px-4 py-2.5 text-[#A1A1AA] text-xs whitespace-nowrap tabular-nums">
                    {{ formatDate(row.timestamp) }}
                  </td>
                  <td class="px-4 py-2.5 text-[#FAFAFA] text-xs max-w-[180px] truncate" :title="row.description">
                    {{ row.description || '—' }}
                  </td>
                  <td class="px-4 py-2.5">
                    <select
                      v-model="row.category"
                      class="bg-[#18181B] border border-[#2E2E32] rounded-lg px-2 py-1.5 text-[#FAFAFA] text-xs focus:outline-none focus:border-[#52525B] transition-colors max-w-[140px]"
                    >
                      <option v-for="c in categories" :key="c" :value="c">{{ c }}</option>
                    </select>
                  </td>
                  <td
                    class="px-4 py-2.5 text-right text-xs font-semibold tabular-nums whitespace-nowrap"
                    :class="row.type === 'income' ? 'text-emerald-400' : 'text-red-400'"
                  >
                    {{ row.type === 'income' ? '+' : '-' }}{{ formatIDR(row.amount) }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <p class="text-[#52525B] text-[11px]">
          Ubah kategori per baris sebelum mengimpor. Baris dengan nominal kosong otomatis dilewati.
        </p>
      </div>
    </form>

    <template #footer>
      <div class="flex items-center justify-between w-full">
        <p class="text-[#71717A] text-xs tabular-nums mr-auto">
          <span class="text-[#FAFAFA] font-medium">{{ parsedRows.length }}</span> transaksi siap disimpan
        </p>
        <div class="flex items-center gap-3">
          <button
            type="button"
            class="px-4 py-2.5 rounded-lg bg-[#18181B] border border-[#2E2E32] text-[#A1A1AA] font-medium hover:bg-[#27272A] hover:text-[#FAFAFA] hover:border-[#333337] transition-colors"
            @click="close"
          >
            Batal
          </button>
          <button
            type="submit"
            form="import-csv-form"
            :disabled="!isValid || saving"
            class="px-4 py-2.5 rounded-lg bg-[#FAFAFA] text-[#09090B] font-semibold hover:bg-zinc-200 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
          >
            <Check v-if="!saving" class="w-4 h-4" />
            <span>{{ saving ? 'Mengimpor...' : 'Import Semua Transaksi' }}</span>
          </button>
        </div>
      </div>
    </template>
  </BaseModal>
</template>
