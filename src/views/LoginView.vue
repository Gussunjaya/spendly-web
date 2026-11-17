<script setup>
import { ref, computed } from 'vue'
import { useAuthStore } from '../stores/auth'
import { useRouter } from 'vue-router'
import {
  CreditCard,
  Calendar,
  RefreshCw,
  Eye,
  EyeOff,
  ArrowRight,
  CircleAlert,
} from 'lucide-vue-next'

const authStore = useAuthStore()
const router = useRouter()

/* --------------------------------------------------------------
   State form
   -------------------------------------------------------------- */
const mode = ref('login') // 'login' | 'register'
const email = ref('')
const password = ref('')
const displayName = ref('')
const showPassword = ref(false)

/* Computed */
const isLogin = computed(() => mode.value === 'login')
const pageTitle = computed(() => (isLogin.value ? 'Masuk ke akunmu' : 'Buat akun Spendly'))
const pageSubtitle = computed(() =>
  isLogin.value
    ? 'Selamat datang kembali ke Spendly.'
    : 'Buat akun baru dan mulai kelola keuanganmu.'
)
const submitLabel = computed(() => (isLogin.value ? 'Masuk' : 'Daftar'))
const toggleText = computed(() => (isLogin.value ? 'Belum punya akun' : 'Sudah punya akun'))
const toggleAction = computed(() => (isLogin.value ? 'Daftar' : 'Masuk'))

/* --------------------------------------------------------------
   Logo Google "G" resmi (4 warna, path standar)
   -------------------------------------------------------------- */
const googleLogo = `
  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24">
    <path fill="#4285F4" d="M23.52 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.59-5.17 3.59-8.82z"/>
    <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/>
    <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/>
    <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/>
  </svg>
`

/* --------------------------------------------------------------
   Kekuatan sandi: skor 0-5 dipetakan ke level 0-4 (4 bar)
   -------------------------------------------------------------- */
const passwordStrength = computed(() => {
  const pw = password.value
  if (!pw.length) return { filled: 0, label: '', color: '' }

  let score = 0
  if (pw.length >= 6) score += 1
  if (pw.length >= 10) score += 1
  if (/[A-Z]/.test(pw)) score += 1
  if (/[0-9]/.test(pw)) score += 1
  if (/[^A-Za-z0-9]/.test(pw)) score += 1

  const level = Math.min(score, 4)
  const meta = [
    { label: 'Sangat lemah', color: '#F87171' }, // red-400
    { label: 'Lemah', color: '#F87171' },
    { label: 'Cukup', color: '#FBBF24' }, // amber-400
    { label: 'Kuat', color: '#A3E635' }, // lime-400
    { label: 'Sangat kuat', color: '#34D399' }, // emerald-400
  ]

  return { filled: level, label: meta[level].label, color: meta[level].color }
})

/* --------------------------------------------------------------
   Actions
   -------------------------------------------------------------- */
const handleGoogleLogin = async () => {
  authStore.clearError()
  const result = await authStore.loginWithGoogle()
  if (result.success) router.push('/')
}

const handleSubmit = async (e) => {
  e.preventDefault()
  authStore.clearError()

  if (!email.value || !password.value) {
    authStore.setError('Email dan kata sandi harus diisi.')
    return
  }

  if (isLogin.value) {
    const result = await authStore.loginWithEmail(email.value, password.value)
    if (result.success) router.push('/')
  } else {
    if (!displayName.value.trim()) {
      authStore.setError('Nama lengkap harus diisi.')
      return
    }
    const result = await authStore.registerWithEmail(
      displayName.value.trim(),
      email.value,
      password.value
    )
    if (result.success) router.push('/')
  }
}

const toggleMode = () => {
  mode.value = isLogin.value ? 'register' : 'login'
  authStore.clearError()
}
</script>

<template>
  <div class="min-h-screen bg-[#09090B] lg:grid lg:grid-cols-12">
    <!-- ============================================================
         Branding panel (hanya desktop, lg:col-span-7)
         ============================================================ -->
    <aside class="hidden lg:flex lg:col-span-7 flex-col justify-center p-16">
      <div class="flex items-center gap-2.5 mb-12">
        <div class="w-9 h-9 bg-[#111113] border border-[#222226] rounded-lg flex items-center justify-center">
          <span class="text-[#FAFAFA] text-xs font-semibold tracking-tight">S</span>
        </div>
        <span class="text-[#FAFAFA] text-xl font-semibold tracking-tight">Spendly</span>
      </div>

      <h1 class="text-[#FAFAFA] text-3xl font-semibold leading-tight max-w-lg mb-10">
        Kendali penuh atas setiap dompet dan anggaranmu.
      </h1>

      <div class="space-y-7 max-w-md">
        <div class="flex items-start gap-4">
          <CreditCard class="w-5 h-5 text-emerald-400 flex-shrink-0 mt-0.5" />
          <div>
            <h3 class="text-[#FAFAFA] text-sm font-semibold mb-0.5">Kelola banyak dompet</h3>
            <p class="text-[#A1A1AA] text-xs leading-relaxed">
              Bank, e-wallet, dan tunai di satu tempat.
            </p>
          </div>
        </div>

        <div class="flex items-start gap-4">
          <Calendar class="w-5 h-5 text-emerald-400 flex-shrink-0 mt-0.5" />
          <div>
            <h3 class="text-[#FAFAFA] text-sm font-semibold mb-0.5">Pengawas anggaran bulanan</h3>
            <p class="text-[#A1A1AA] text-xs leading-relaxed">
              Batasi pengeluaran per kategori setiap bulannya.
            </p>
          </div>
        </div>

        <div class="flex items-start gap-4">
          <RefreshCw class="w-5 h-5 text-emerald-400 flex-shrink-0 mt-0.5" />
          <div>
            <h3 class="text-[#FAFAFA] text-sm font-semibold mb-0.5">Sinkronisasi otomatis</h3>
            <p class="text-[#A1A1AA] text-xs leading-relaxed">
              Sinkronkan data ke Google Spreadsheets.
            </p>
          </div>
        </div>
      </div>
    </aside>

    <!-- ============================================================
         Kolom kanan: kartu auth (desktop lg:col-span-5,
         mobile: kartu terpusat di tengah layar)
         ============================================================ -->
    <main class="min-h-screen lg:col-span-5 flex items-center justify-center p-6 lg:p-12 bg-[#09090B]">
      <div class="bg-[#111113] border border-[#222226] rounded-2xl shadow-2xl w-full max-w-md p-8">
        <!-- Header -->
        <div class="mb-7">
          <h2 class="text-[#FAFAFA] text-lg font-semibold mb-1">{{ pageTitle }}</h2>
          <p class="text-[#A1A1AA] text-xs">{{ pageSubtitle }}</p>
        </div>

        <!-- Tombol Google -->
        <button
          type="button"
          class="w-full bg-[#FAFAFA] text-[#09090B] font-semibold py-3.5 px-4 rounded-lg hover:bg-zinc-200 active:scale-[0.98] transition-all flex items-center justify-center gap-2.5 mb-6 disabled:opacity-60 disabled:pointer-events-none"
          :disabled="authStore.submitting"
          @click="handleGoogleLogin"
        >
          <span class="shrink-0 flex" v-html="googleLogo"></span>
          <span class="text-sm">Lanjutkan dengan Google</span>
        </button>

        <!-- Divider -->
        <div class="flex items-center gap-3 mb-6">
          <div class="flex-1 h-px bg-[#222226]"></div>
          <span class="text-[#71717A] text-[10px] uppercase tracking-widest font-medium">
            atau dengan email
          </span>
          <div class="flex-1 h-px bg-[#222226]"></div>
        </div>

        <!-- Form -->
        <form @submit="handleSubmit" class="space-y-4">
          <!-- Nama lengkap (register saja) -->
          <transition name="fade">
            <div v-if="!isLogin">
              <label class="block text-[#71717A] text-[10px] uppercase tracking-widest font-medium mb-1.5">
                Nama Lengkap
              </label>
              <input
                type="text"
                v-model="displayName"
                autocomplete="name"
                placeholder="Nama lengkap Anda"
                class="w-full bg-[#18181B] border border-[#2E2E32] rounded-lg px-3.5 py-3 text-[#FAFAFA] text-sm placeholder:text-[#52525B] focus:outline-none focus:border-[#52525B] transition-colors"
              />
            </div>
          </transition>

          <!-- Email -->
          <div>
            <label class="block text-[#71717A] text-[10px] uppercase tracking-widest font-medium mb-1.5">
              Email
            </label>
            <input
              type="email"
              v-model="email"
              autocomplete="email"
              placeholder="email@contoh.com"
              class="w-full bg-[#18181B] border border-[#2E2E32] rounded-lg px-3.5 py-3 text-[#FAFAFA] text-sm placeholder:text-[#52525B] focus:outline-none focus:border-[#52525B] transition-colors"
            />
          </div>

          <!-- Kata sandi -->
          <div>
            <label class="block text-[#71717A] text-[10px] uppercase tracking-widest font-medium mb-1.5">
              Kata Sandi
            </label>
            <div class="relative">
              <input
                :type="showPassword ? 'text' : 'password'"
                v-model="password"
                :autocomplete="isLogin ? 'current-password' : 'new-password'"
                placeholder="••••••••"
                class="w-full bg-[#18181B] border border-[#2E2E32] rounded-lg px-3.5 py-3 pr-11 text-[#FAFAFA] text-sm placeholder:text-[#52525B] focus:outline-none focus:border-[#52525B] transition-colors"
              />
              <!-- Tombol mata dinamis -->
              <button
                type="button"
                class="absolute right-1.5 top-1/2 -translate-y-1/2 p-2 rounded-md text-[#71717A] hover:text-[#FAFAFA] hover:bg-[#27272A] active:scale-90 transition-all"
                :aria-pressed="showPassword"
                aria-label="Tampilkan atau sembunyikan kata sandi"
                @click="showPassword = !showPassword"
              >
                <transition name="eye" mode="out-in">
                  <Eye v-if="!showPassword" key="eye" class="w-4 h-4" />
                  <EyeOff v-else key="eye-off" class="w-4 h-4" />
                </transition>
              </button>
            </div>

            <!-- Indikator kekuatan sandi (register saja) -->
            <transition name="fade">
              <div v-if="!isLogin && password.length > 0" class="mt-2.5">
                <div class="flex gap-1.5">
                  <div
                    v-for="i in 4"
                    :key="i"
                    class="h-1 flex-1 rounded-full transition-colors duration-300"
                    :style="i <= passwordStrength.filled ? { backgroundColor: passwordStrength.color } : {}"
                    :class="i > passwordStrength.filled ? 'bg-[#27272A]' : ''"
                  ></div>
                </div>
                <p
                  class="mt-1.5 text-[10px] uppercase tracking-wider font-medium"
                  :style="{ color: passwordStrength.color }"
                >
                  {{ passwordStrength.label }}
                </p>
              </div>
            </transition>
          </div>

          <!-- Banner error -->
          <div
            v-if="authStore.authError"
            class="bg-red-500/10 border border-red-500/20 text-red-400 rounded-lg px-3.5 py-3 text-xs flex items-start gap-2.5"
          >
            <CircleAlert class="w-4 h-4 flex-shrink-0 mt-px" />
            <span>{{ authStore.authError }}</span>
          </div>

          <!-- Submit -->
          <button
            type="submit"
            class="w-full bg-[#FAFAFA] text-[#09090B] font-semibold py-3.5 px-4 rounded-lg hover:bg-zinc-200 active:scale-[0.98] transition-all flex items-center justify-center gap-2 disabled:opacity-60 disabled:pointer-events-none"
            :disabled="authStore.submitting"
          >
            <span v-if="authStore.submitting" class="w-4 h-4 animate-spin rounded-full border-2 border-[#09090B]/25 border-t-[#09090B]"></span>
            <template v-else>
              <span class="text-sm">{{ submitLabel }}</span>
              <ArrowRight class="w-4 h-4" />
            </template>
          </button>
        </form>

        <!-- Toggle mode -->
        <p class="mt-7 text-center text-[#A1A1AA] text-xs">
          {{ toggleText }}?
          <button
            type="button"
            class="text-[#FAFAFA] font-semibold hover:text-emerald-400 transition-colors"
            @click="toggleMode"
          >
            {{ toggleAction }}
          </button>
        </p>
      </div>
    </main>
  </div>
</template>

<style scoped>
/* Fade untuk elemen yang muncul/hilang (Nama Lengkap & meter sandi) */
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s ease, transform 0.2s ease;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}

/* Transisi ikon mata (zoom halus saat berganti) */
.eye-enter-active,
.eye-leave-active {
  transition: opacity 0.15s ease, transform 0.15s ease;
}
.eye-enter-from,
.eye-leave-to {
  opacity: 0;
  transform: scale(0.6);
}
</style>
