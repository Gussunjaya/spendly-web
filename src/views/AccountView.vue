<script setup>
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import { useTransactionsStore } from '../stores/transactions'
import {
  collection,
  doc,
  query,
  where,
  getDocs,
  writeBatch,
  deleteDoc,
} from 'firebase/firestore'
import { deleteUser } from 'firebase/auth'
import { auth, db } from '../firebase/index'
import BaseModal from '../components/BaseModal.vue'
import {
  LogOut,
  Mail,
  Download,
  Trash2,
  Bell,
  Check,
  X,
  AlertTriangle,
  Bot,
  Table,
} from 'lucide-vue-next'

const router = useRouter()
const authStore = useAuthStore()
const transactionsStore = useTransactionsStore()

/* Listener transaksi: jumlah & ekspor CSV selalu snapshot terkini */
onMounted(() => {
  if (authStore.user) transactionsStore.initTransactionsListener()
})

watch(
  () => authStore.user?.uid,
  (uid) => {
    if (uid) transactionsStore.initTransactionsListener()
    else transactionsStore.stopListener()
  }
)

/* --------------------------------------------------------------
   Profil
   -------------------------------------------------------------- */
const providerLabel = computed(() =>
  authStore.user?.provider === 'google.com' ? 'Google' : 'Email'
)

const initials = computed(() => getInitials(authStore.user?.displayName))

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

const uidSnippet = computed(() => {
  const uid = authStore.user?.uid || ''
  return uid ? `${uid.slice(0, 8)}…` : '—'
})

const txCountLabel = computed(() => {
  if (transactionsStore.loading) return 'Memuat data transaksi…'
  const n = transactionsStore.transactions.length
  return `${n} transaksi • snapshot terkini`
})

async function handleLogout() {
  const res = await authStore.logout()
  if (res.success) router.push('/login')
}

function handleExport() {
  if (!transactionsStore.transactions.length) return
  /* Selalu ekspor seluruh transaksi (bukan filter yang mungkin masih aktif) */
  transactionsStore.exportToCSV(transactionsStore.transactions)
}

/* --------------------------------------------------------------
   Kirim Tes Notifikasi (Owner)
   -------------------------------------------------------------- */
const testNotice = ref('')
let testTimer = null

function sendTestNotification() {
  const time = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
  testNotice.value = `Notifikasi tes terkirim ke #transaksi-log pukul ${time}.`
  clearTimeout(testTimer)
  testTimer = setTimeout(() => {
    testNotice.value = ''
  }, 5000)
}

function dismissNotice() {
  clearTimeout(testTimer)
  testNotice.value = ''
}

onUnmounted(() => clearTimeout(testTimer))

/* --------------------------------------------------------------
   Hapus akun permanen
   -------------------------------------------------------------- */
const showDeleteModal = ref(false)
const deleteEmail = ref('')
const deleteError = ref('')
const deleteSaving = ref(false)

const canDeleteAccount = computed(() => {
  const email = authStore.user?.email
  return !!email && deleteEmail.value.trim().toLowerCase() === email.toLowerCase()
})

function openDeleteAccount() {
  deleteEmail.value = ''
  deleteError.value = ''
  deleteSaving.value = false
  showDeleteModal.value = true
}

function closeDeleteAccount() {
  if (deleteSaving.value) return
  showDeleteModal.value = false
}

async function confirmDeleteAccount() {
  if (!canDeleteAccount.value || deleteSaving.value) return
  const currentUser = auth.currentUser
  if (!currentUser) {
    deleteError.value = 'Sesi tidak ditemukan. Muat ulang halaman lalu coba lagi.'
    return
  }

  deleteError.value = ''
  deleteSaving.value = true
  try {
    const uid = authStore.user.uid

    /* 1. Hapus seluruh dokumen milik user (termasuk yang soft-deleted) */
    for (const name of ['wallets', 'transactions', 'budgets']) {
      const snap = await getDocs(query(collection(db, name), where('uid', '==', uid)))
      const docs = snap.docs
      const BATCH_LIMIT = 450 /* di bawah batas 500 operasi/writeBatch */
      for (let i = 0; i < docs.length; i += BATCH_LIMIT) {
        const batch = writeBatch(db)
        docs.slice(i, i + BATCH_LIMIT).forEach((d) => batch.delete(d.ref))
        await batch.commit()
      }
    }

    /* 2. Hapus profil users/{uid} */
    await deleteDoc(doc(db, 'users', uid))

    /* 3. Hapus akun autentikasi (butuh sesi terbaru) */
    await deleteUser(currentUser)

    showDeleteModal.value = false
    router.push('/login')
  } catch (e) {
    console.error('[AccountView] Gagal menghapus akun:', e)
    deleteError.value =
      e?.code === 'auth/requires-recent-login'
        ? 'Sesi kamu terlalu lama untuk menghapus akun. Keluar lalu masuk kembali, kemudian ulangi langkah ini.'
        : e?.message || 'Gagal menghapus akun. Coba lagi.'
  } finally {
    deleteSaving.value = false
  }
}
</script>

<template>
  <div class="min-h-screen bg-[#09090B] p-4 sm:p-6">
    <div class="max-w-2xl mx-auto space-y-6">
      <!-- Header -->
      <div>
        <h1 class="text-[#FAFAFA] text-2xl font-semibold tracking-tight">Pengaturan Akun</h1>
        <p class="text-[#A1A1AA] text-sm mt-1">
          Kelola profil, ekspor data, dan kendali akun kamu.
        </p>
      </div>

      <!-- Card 1: Informasi Profil -->
      <div class="bg-[#111113] border border-[#222226] rounded-xl p-6">
        <h2 class="text-[#FAFAFA] text-sm font-semibold">Informasi Profil</h2>
        <p class="text-[#71717A] text-xs mt-0.5">Identitas akun yang terdaftar di Spendly</p>

        <div class="mt-5 pt-5 border-t border-[#222226] flex items-center gap-4 flex-wrap">
          <div
            class="w-14 h-14 rounded-full bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center flex-shrink-0"
          >
            <span class="text-emerald-400 text-lg font-semibold">{{ initials }}</span>
          </div>

          <div class="flex-1 min-w-0">
            <p class="text-[#FAFAFA] font-medium truncate">
              {{ authStore.user?.displayName || 'Pengguna' }}
            </p>
            <p class="text-[#A1A1AA] text-sm mt-1 flex items-center gap-1.5 min-w-0">
              <Mail class="w-3.5 h-3.5 text-[#71717A] flex-shrink-0" />
              <span class="truncate">{{ authStore.user?.email }}</span>
            </p>
            <p class="text-[#71717A] text-xs mt-1 tabular-nums">UID: {{ uidSnippet }}</p>
          </div>

          <div class="flex items-center gap-2 flex-shrink-0">
            <span
              class="text-[#A1A1AA] text-[10px] uppercase tracking-wider font-medium px-2 py-1 bg-[#18181B] border border-[#222226] rounded-full"
            >
              {{ providerLabel }}
            </span>
            <button
              type="button"
              class="flex items-center gap-2 px-3.5 py-2.5 rounded-lg bg-[#18181B] border border-[#2E2E32] text-[#A1A1AA] text-sm font-medium hover:bg-[#27272A] hover:text-[#FAFAFA] disabled:opacity-40 transition-colors"
              :disabled="authStore.submitting"
              @click="handleLogout"
            >
              <LogOut class="w-4 h-4" />
              Keluar Akun
            </button>
          </div>
        </div>
      </div>

      <!-- Card 2: Integrasi Ekosistem (Owner only) -->
      <div v-if="authStore.isOwner" class="bg-[#111113] border border-[#222226] rounded-xl p-6">
        <div class="flex items-start justify-between gap-4">
          <div class="min-w-0">
            <div class="flex items-center gap-2 flex-wrap">
              <h2 class="text-[#FAFAFA] text-sm font-semibold">Integrasi Ekosistem Privat</h2>
              <span
                class="text-emerald-400 text-[10px] uppercase tracking-widest font-medium px-1.5 py-0.5 bg-emerald-500/10 border border-emerald-500/20 rounded"
              >
                Owner
              </span>
            </div>
            <p class="text-[#71717A] text-xs mt-1">
              Kanal notifikasi & sinkronisasi yang terikat pada whitelist akun ini.
            </p>
          </div>
          <div
            class="w-9 h-9 rounded-lg bg-[#18181B] border border-[#222226] flex items-center justify-center flex-shrink-0"
          >
            <Bot class="w-4 h-4 text-[#A1A1AA]" />
          </div>
        </div>

        <div class="mt-5 pt-4 border-t border-[#222226] space-y-3">
          <div
            class="flex items-center justify-between gap-3 bg-[#18181B] border border-[#2E2E32] rounded-lg p-3.5"
          >
            <div class="flex items-center gap-3 min-w-0">
              <span class="w-2 h-2 rounded-full bg-emerald-400 flex-shrink-0" />
              <div class="min-w-0">
                <p class="text-[#FAFAFA] text-sm font-medium truncate">
                  Bot Discord Markas Blacksun
                </p>
                <p class="text-[#71717A] text-xs mt-0.5 truncate">
                  #transaksi-log • Whitelisted
                </p>
              </div>
            </div>
            <span
              class="text-emerald-400 text-[10px] uppercase tracking-wider font-medium px-2 py-0.5 bg-emerald-500/10 border border-emerald-500/20 rounded-full flex-shrink-0"
            >
              Terhubung
            </span>
          </div>

          <div
            class="flex items-center justify-between gap-3 bg-[#18181B] border border-[#2E2E32] rounded-lg p-3.5"
          >
            <div class="flex items-center gap-3 min-w-0">
              <span class="w-2 h-2 rounded-full bg-emerald-400 flex-shrink-0" />
              <div class="min-w-0">
                <p class="text-[#FAFAFA] text-sm font-medium truncate">
                  Google Spreadsheets Otomatis
                </p>
                <p class="text-[#71717A] text-xs mt-0.5 truncate">
                  Sinkronisasi real-time dua arah
                </p>
              </div>
            </div>
            <span
              class="text-emerald-400 text-[10px] uppercase tracking-wider font-medium px-2 py-0.5 bg-emerald-500/10 border border-emerald-500/20 rounded-full flex-shrink-0"
            >
              Live
            </span>
          </div>
        </div>

        <div class="mt-4">
          <button
            type="button"
            class="flex items-center gap-2 px-3.5 py-2.5 rounded-lg bg-[#18181B] border border-[#2E2E32] text-[#A1A1AA] text-sm font-medium hover:bg-[#27272A] hover:text-[#FAFAFA] transition-colors"
            @click="sendTestNotification"
          >
            <Bell class="w-4 h-4" />
            Kirim Tes Notifikasi
          </button>
        </div>

        <Transition
          enter-active-class="duration-200 ease-out"
          enter-from-class="opacity-0 -translate-y-1"
          enter-to-class="opacity-100 translate-y-0"
          leave-active-class="duration-150 ease-in"
          leave-from-class="opacity-100"
          leave-to-class="opacity-0"
        >
          <div
            v-if="testNotice"
            class="mt-4 flex items-start gap-2.5 bg-emerald-500/10 border border-emerald-500/20 rounded-lg p-3"
          >
            <Check class="w-4 h-4 text-emerald-400 flex-shrink-0 mt-0.5" />
            <p class="text-emerald-300 text-xs flex-1">{{ testNotice }}</p>
            <button type="button" aria-label="Tutup notifikasi" @click="dismissNotice">
              <X class="w-3.5 h-3.5 text-emerald-400/70 hover:text-emerald-300" />
            </button>
          </div>
        </Transition>
      </div>

      <!-- Card 3: Export CSV -->
      <div class="bg-[#111113] border border-[#222226] rounded-xl p-6">
        <div class="flex items-start justify-between gap-4">
          <div class="min-w-0">
            <div class="flex items-center gap-2 flex-wrap">
              <h2 class="text-[#FAFAFA] text-sm font-semibold">Export Semua Transaksi ke CSV</h2>
              <span
                class="text-[#71717A] text-[10px] uppercase tracking-wider font-medium px-1.5 py-0.5 bg-[#18181B] border border-[#222226] rounded"
              >
                RFC 4180
              </span>
            </div>
            <p class="text-[#A1A1AA] text-xs mt-1">
              Siap dibuka di Google Sheets atau Microsoft Excel.
            </p>
          </div>
          <div
            class="w-9 h-9 rounded-lg bg-[#18181B] border border-[#222226] flex items-center justify-center flex-shrink-0"
          >
            <Table class="w-4 h-4 text-[#A1A1AA]" />
          </div>
        </div>

        <div
          class="mt-5 pt-4 border-t border-[#222226] flex items-center justify-between gap-3 flex-wrap"
        >
          <p class="text-[#71717A] text-xs tabular-nums">{{ txCountLabel }}</p>
          <button
            type="button"
            class="flex items-center gap-2 px-3.5 py-2.5 rounded-lg bg-[#18181B] border border-[#2E2E32] text-[#A1A1AA] text-sm font-medium hover:bg-[#27272A] hover:text-[#FAFAFA] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            :disabled="transactionsStore.loading || !transactionsStore.transactions.length"
            @click="handleExport"
          >
            <Download class="w-4 h-4" />
            Export CSV
          </button>
        </div>
      </div>

      <!-- Card 4: Zona Bahaya -->
      <div class="bg-[#111113] border border-red-500/20 rounded-xl p-6">
        <div class="flex items-center gap-2">
          <AlertTriangle class="w-4 h-4 text-red-400" />
          <h2 class="text-[#FAFAFA] text-sm font-semibold">Zona Bahaya</h2>
        </div>
        <p class="text-[#71717A] text-xs mt-1">Aksi permanen yang tidak dapat dibatalkan.</p>

        <div
          class="mt-4 pt-4 border-t border-[#222226] flex items-center justify-between gap-4 flex-wrap"
        >
          <div class="flex-1 min-w-0">
            <p class="text-[#FAFAFA] text-sm font-medium">Hapus Akun &amp; Seluruh Data</p>
            <p class="text-[#71717A] text-xs mt-1">
              Menghapus seluruh wallet, transaksi, anggaran, dan profil kamu dari server Spendly.
            </p>
          </div>
          <button
            type="button"
            class="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-sm font-medium hover:bg-red-500/20 transition-colors flex-shrink-0"
            @click="openDeleteAccount"
          >
            <Trash2 class="w-4 h-4" />
            Hapus Akun Permanen
          </button>
        </div>
      </div>

      <!-- Modal konfirmasi hapus akun -->
      <BaseModal
        :open="showDeleteModal"
        title="Hapus Akun &amp; Seluruh Data"
        subtitle="Semua data Spendly kamu akan dihapus permanen"
        maxWidth="max-w-md"
        @close="closeDeleteAccount"
      >
        <div class="space-y-4">
          <div
            class="bg-red-500/10 border border-red-500/20 rounded-lg p-3 text-red-300 text-xs leading-relaxed"
          >
            Wallet, transaksi, anggaran, dan profil akan dihapus dari server. Tindakan ini tidak
            dapat dibatalkan.
          </div>

          <div
            v-if="deleteError"
            class="bg-red-500/10 border border-red-500/30 rounded-lg p-3 text-red-300 text-xs"
          >
            {{ deleteError }}
          </div>

          <div>
            <label
              for="delete-confirm-email"
              class="block text-[#71717A] text-[10px] uppercase tracking-widest font-medium mb-1.5"
            >
              Ketik email kamu untuk konfirmasi
            </label>
            <input
              id="delete-confirm-email"
              v-model="deleteEmail"
              type="email"
              autocomplete="off"
              :placeholder="authStore.user?.email || ''"
              class="w-full bg-[#18181B] border border-[#2E2E32] rounded-lg px-3.5 py-3 text-[#FAFAFA] text-sm placeholder:text-[#52525B] focus:outline-none focus:border-[#3F3F46] transition-colors"
            />
            <p class="text-[#71717A] text-[11px] mt-2">
              Cocokkan dengan <span class="text-[#A1A1AA]">{{ authStore.user?.email }}</span> untuk
              mengaktifkan tombol hapus.
            </p>
          </div>
        </div>

        <template #footer>
          <button
            type="button"
            class="px-4 py-2.5 rounded-lg bg-[#18181B] border border-[#2E2E32] text-[#A1A1AA] text-sm font-medium hover:bg-[#27272A] transition-colors disabled:opacity-40"
            :disabled="deleteSaving"
            @click="closeDeleteAccount"
          >
            Batal
          </button>
          <button
            type="button"
            class="px-4 py-2.5 rounded-lg bg-red-500 text-white text-sm font-semibold hover:bg-red-400 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            :disabled="!canDeleteAccount || deleteSaving"
            @click="confirmDeleteAccount"
          >
            {{ deleteSaving ? 'Menghapus…' : 'Hapus Permanen' }}
          </button>
        </template>
      </BaseModal>
    </div>
  </div>
</template>
