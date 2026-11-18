import { defineStore } from 'pinia'
import { ref, computed, onScopeDispose } from 'vue'
import {
  collection,
  query,
  where,
  onSnapshot,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  getDocs,
} from 'firebase/firestore'
import { db } from '../firebase/index'
import { useAuthStore } from './auth'
import { getCurrentPeriod, periodOf } from '../utils/format'

export const useBudgetsStore = defineStore('budgets', () => {
  /* --------------------------------------------------------------
     State
     -------------------------------------------------------------- */
  const budgets = ref([])
  const loading = ref(true)
  const selectedPeriod = ref(getCurrentPeriod()) // contoh: "2026-11"
  let _unsubscribe = null

  /* Cleanup sekali saat lifetime aplikasi berakhir — pola sama dengan
     store transactions. Jangan daftarkan onScopeDispose di
     initBudgetsListener(): itu terikat scope komponen pemanggil
     (onMounted) dan mematikan listener saat view berpindah. */
  onScopeDispose(() => stopListener())

  /* --------------------------------------------------------------
     Computed
     -------------------------------------------------------------- */
  /* Anggaran periode aktif + properti turunan, diurutkan % tertinggi */
  const periodBudgets = computed(() =>
    budgets.value
      .filter((b) => b.period === selectedPeriod.value)
      .map((b) => {
        const limit = Number(b.limitAmount) || 0
        const spent = Number(b.currentSpend) || 0
        /* limit 0 dengan belanja > 0 dianggap langsung over */
        const percentage = limit > 0 ? Math.round((spent / limit) * 100) : spent > 0 ? 100 : 0
        const remaining = limit - spent
        const status = percentage < 80 ? 'safe' : percentage < 100 ? 'warning' : 'over'
        return { ...b, limitAmount: limit, currentSpend: spent, percentage, remaining, status }
      })
      .sort((a, b) => b.percentage - a.percentage)
  )

  const totalLimit = computed(() =>
    periodBudgets.value.reduce((sum, b) => sum + b.limitAmount, 0)
  )

  const totalSpent = computed(() =>
    periodBudgets.value.reduce((sum, b) => sum + b.currentSpend, 0)
  )

  const totalPercentage = computed(() =>
    totalLimit.value > 0 ? Math.round((totalSpent.value / totalLimit.value) * 100) : 0
  )

  /* Sisa hari dari hari ini sampai akhir bulan periode aktif
     (minimal 1 hari untuk periode lampau / akhir bulan) */
  const remainingDaysInMonth = computed(() => {
    const [y, m] = selectedPeriod.value.split('-').map(Number)
    if (!y || !m) return 1
    const now = new Date()
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
    const endOfMonth = new Date(y, m, 0) /* hari terakhir bulan ke-m */
    const diff = Math.round((endOfMonth - today) / 86400000)
    return Math.max(diff, 1)
  })

  /* Jumlah hari penuh pada periode aktif (untuk estimasi batas harian) */
  const daysInMonth = computed(() => {
    const [y, m] = selectedPeriod.value.split('-').map(Number)
    if (!y || !m) return 30
    return new Date(y, m, 0).getDate()
  })

  /* Estimasi aman pengeluaran per hari sampai akhir bulan */
  const safeDailySpend = computed(() =>
    totalLimit.value > totalSpent.value
      ? Math.floor((totalLimit.value - totalSpent.value) / remainingDaysInMonth.value)
      : 0
  )

  /* Label periode panjang, contoh: "November 2026" */
  const periodLabel = computed(() => {
    const [y, m] = selectedPeriod.value.split('-').map(Number)
    if (!y || !m) return selectedPeriod.value
    return new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(
      new Date(y, m - 1, 1)
    )
  })

  /* --------------------------------------------------------------
     Real-time listener
     -------------------------------------------------------------- */
  function initBudgetsListener() {
    const authStore = useAuthStore()
    if (!authStore.user) {
      budgets.value = []
      loading.value = false
      return
    }

    /* Listener sudah aktif — cegah tumpukan listener ganda */
    if (_unsubscribe) return

    loading.value = true
    const q = query(collection(db, 'budgets'), where('uid', '==', authStore.user.uid))

    _unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        budgets.value = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }))
        loading.value = false
      },
      (err) => {
        console.error('[Budgets Store] onSnapshot error:', err)
        /* Listener berhenti otomatis setelah error — biarkan bisa di-init ulang */
        _unsubscribe = null
        loading.value = false
      }
    )
  }

  function stopListener() {
    if (_unsubscribe) {
      _unsubscribe()
      _unsubscribe = null
    }
    budgets.value = []
    loading.value = true
  }

  /* Geser periode aktif, delta dalam bulan (-1 / +1) */
  function shiftPeriod(delta) {
    const [y, m] = selectedPeriod.value.split('-').map(Number)
    if (!y || !m) return
    const d = new Date(y, m - 1 + delta, 1)
    selectedPeriod.value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
  }

  /* --------------------------------------------------------------
     Hitung ulang currentSpend dari transaksi expense pada
     kategori & periode yang sama (tanpa index komposit:
     semua filter equality, seleksi periode di client)
     -------------------------------------------------------------- */
  async function computeCurrentSpend(uid, category, period) {
    const snap = await getDocs(
      query(
        collection(db, 'transactions'),
        where('uid', '==', uid),
        where('category', '==', category),
        where('type', '==', 'expense'),
        where('isDeleted', '==', false)
      )
    )
    return snap.docs.reduce((sum, d) => {
      const t = d.data()
      return periodOf(t.timestamp) === period ? sum + (Number(t.amount) || 0) : sum
    }, 0)
  }

  /* --------------------------------------------------------------
     Simpan anggaran (baru / edit / kategori ganda di periode sama)
     -------------------------------------------------------------- */
  async function saveBudget({ id, category, icon, limitAmount }) {
    const authStore = useAuthStore()
    if (!authStore.user) throw new Error('User tidak terautentikasi')

    const uid = authStore.user.uid
    const limit = Number(limitAmount)
    if (!category) throw new Error('Pilih kategori terlebih dahulu')
    if (!Number.isFinite(limit) || limit <= 0) throw new Error('Batas anggaran harus lebih dari 0')

    const period = selectedPeriod.value
    const existing = id ? budgets.value.find((b) => b.id === id) : null
    const categoryChanged = !existing || existing.category !== category

    /* Pastikan satu kategori hanya punya satu anggaran per periode */
    let duplicate = null
    if (categoryChanged) {
      const dupSnap = await getDocs(
        query(
          collection(db, 'budgets'),
          where('uid', '==', uid),
          where('category', '==', category),
          where('period', '==', period)
        )
      )
      duplicate = dupSnap.docs[0] || null
      if (id && duplicate) {
        throw new Error(`Kategori "${category}" sudah punya anggaran di bulan ini`)
      }
    }

    /* Mode edit — perbarui kategori, ikon, dan limit */
    if (id) {
      const patch = { category, icon, limitAmount: limit }
      /* Kategori berganti → currentSpend ikut disinkronkan ke kategori baru */
      if (categoryChanged) patch.currentSpend = await computeCurrentSpend(uid, category, period)
      await updateDoc(doc(db, 'budgets', id), patch)
      return id
    }

    /* Kategori sudah ada di periode ini → perbarui limit-nya */
    if (duplicate) {
      await updateDoc(duplicate.ref, { limitAmount: limit, icon })
      return duplicate.id
    }

    /* Baru — currentSpend dihitung dari transaksi yang sudah tercatat */
    const currentSpend = await computeCurrentSpend(uid, category, period)
    const created = await addDoc(collection(db, 'budgets'), {
      uid,
      category,
      icon,
      limitAmount: limit,
      currentSpend,
      period,
    })
    return created.id
  }

  /* --------------------------------------------------------------
     Hapus anggaran kategori (hard delete — aman, transaksi tetap ada)
     -------------------------------------------------------------- */
  async function deleteBudget(id) {
    if (!id) throw new Error('Anggaran tidak ditemukan')
    await deleteDoc(doc(db, 'budgets', id))
    return true
  }

  return {
    budgets,
    loading,
    selectedPeriod,
    periodBudgets,
    totalLimit,
    totalSpent,
    totalPercentage,
    remainingDaysInMonth,
    daysInMonth,
    safeDailySpend,
    periodLabel,
    initBudgetsListener,
    stopListener,
    shiftPeriod,
    saveBudget,
    deleteBudget,
  }
})
