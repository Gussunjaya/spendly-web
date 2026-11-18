import { defineStore } from 'pinia'
import { ref, computed, onScopeDispose } from 'vue'
import {
  collection,
  query,
  where,
  orderBy,
  onSnapshot,
  doc,
  writeBatch,
  increment,
  Timestamp,
  getDocs,
} from 'firebase/firestore'
import Papa from 'papaparse'
import { db } from '../firebase/index'
import { useAuthStore } from './auth'
import { useWalletsStore } from './wallets'
import { toDate, periodOf, toLocalISODate } from '../utils/format'

/* Label Indonesia untuk ekspor CSV */
const TYPE_LABELS = { income: 'Pemasukan', expense: 'Pengeluaran', transfer: 'Transfer' }
const SOURCE_LABELS = { web: 'Web', csv: 'CSV', discord: 'Discord' }

/* Firestore writeBatch maksimal 500 operasi per batch */
const BATCH_LIMIT = 450

/* Millis dari timestamp (mendukung Timestamp Firestore / Date / string) */
function tsMillis(value) {
  if (!value) return 0
  if (typeof value.toMillis === 'function') return value.toMillis()
  const d = toDate(value)
  return Number.isNaN(d.getTime()) ? 0 : d.getTime()
}

/* Format tanggal ekspor ramah Google Sheets: 2026-11-18 12:30 */
function exportDateTime(value) {
  const d = toDate(value)
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}

export const useTransactionsStore = defineStore('transactions', () => {
  /* --------------------------------------------------------------
     State
     -------------------------------------------------------------- */
  const transactions = ref([])
  const loading = ref(true)
  const searchQuery = ref('')
  const filterType = ref('all') // all | income | expense | transfer
  const filterCategory = ref('all')
  const filterWalletId = ref('all')
  /* Rentang tanggal ("YYYY-MM-DD", kosong = tanpa batas) */
  const filterDateFrom = ref('')
  const filterDateTo = ref('')
  let _unsubscribe = null

  onScopeDispose(() => stopListener())

  /* --------------------------------------------------------------
     Real-time listener (fallback sorting di client jika query
     komposit butuh index yang belum tersedia)
     -------------------------------------------------------------- */
  function initTransactionsListener() {
    const authStore = useAuthStore()
    if (!authStore.user) {
      stopListener()
      loading.value = false
      return
    }
    /* Hindari listener ganda saat view di-mount ulang */
    if (_unsubscribe) _unsubscribe()
    loading.value = true
    startSnapshot(authStore.user.uid, true)
  }

  function startSnapshot(uid, withServerOrder) {
    const constraints = [where('uid', '==', uid), where('isDeleted', '==', false)]
    if (withServerOrder) constraints.push(orderBy('timestamp', 'desc'))

    _unsubscribe = onSnapshot(
      query(collection(db, 'transactions'), ...constraints),
      (snapshot) => {
        const docs = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }))
        /* Selalu urutkan di client agar konsisten walau index server absen */
        docs.sort((a, b) => tsMillis(b.timestamp) - tsMillis(a.timestamp))
        transactions.value = docs
        loading.value = false
      },
      (err) => {
        const indexMissing =
          withServerOrder && (err.code === 'failed-precondition' || err.code === 'invalid-argument')
        if (indexMissing) {
          console.warn(
            '[Transactions Store] Index komposit belum tersedia — fallback sorting di client.',
            err.message
          )
          if (_unsubscribe) _unsubscribe()
          startSnapshot(uid, false)
          return
        }
        console.error('[Transactions Store] onSnapshot error:', err)
        loading.value = false
      }
    )
  }

  function stopListener() {
    if (_unsubscribe) {
      _unsubscribe()
      _unsubscribe = null
    }
    transactions.value = []
    loading.value = true
    resetFilters()
  }

  /* --------------------------------------------------------------
     Computed
     -------------------------------------------------------------- */
  const filteredTransactions = computed(() => {
    const q = searchQuery.value.trim().toLowerCase()
    return transactions.value.filter((tx) => {
      if (filterType.value !== 'all' && tx.type !== filterType.value) return false
      if (filterCategory.value !== 'all' && tx.category !== filterCategory.value) return false
      if (
        filterWalletId.value !== 'all' &&
        tx.walletId !== filterWalletId.value &&
        tx.toWalletId !== filterWalletId.value
      )
        return false
      if (filterDateFrom.value || filterDateTo.value) {
        /* String ISO lokal: urutan leksikal = kronologis */
        const day = toLocalISODate(tx.timestamp)
        if (filterDateFrom.value && day < filterDateFrom.value) return false
        if (filterDateTo.value && day > filterDateTo.value) return false
      }
      if (q) {
        const haystack = `${tx.description || ''} ${tx.category || ''} ${tx.method || ''}`.toLowerCase()
        if (!haystack.includes(q)) return false
      }
      return true
    })
  })

  const summaryStats = computed(() => {
    let totalIncome = 0
    let totalExpense = 0
    for (const tx of filteredTransactions.value) {
      const amt = Number(tx.amount) || 0
      if (tx.type === 'income') totalIncome += amt
      else if (tx.type === 'expense') totalExpense += amt
      /* transfer diabaikan — tidak memengaruhi total */
    }
    return { totalIncome, totalExpense, netDifference: totalIncome - totalExpense }
  })

  const availableCategories = computed(() => {
    const set = new Set()
    for (const tx of transactions.value) if (tx.category) set.add(tx.category)
    return [...set].sort((a, b) => a.localeCompare(b, 'id'))
  })

  const hasActiveFilters = computed(
    () =>
      searchQuery.value.trim() !== '' ||
      filterType.value !== 'all' ||
      filterCategory.value !== 'all' ||
      filterWalletId.value !== 'all' ||
      filterDateFrom.value !== '' ||
      filterDateTo.value !== ''
  )

  function resetFilters() {
    searchQuery.value = ''
    filterType.value = 'all'
    filterCategory.value = 'all'
    filterWalletId.value = 'all'
    filterDateFrom.value = ''
    filterDateTo.value = ''
  }

  /* --------------------------------------------------------------
     Cari budget cocok (uid + category + period) langsung dari
     Firestore — digunakan saat tambah/hapus/impor transaksi.
     -------------------------------------------------------------- */
  async function findBudgetRef(uid, category, period) {
    if (!category || !period) return null
    const q = query(
      collection(db, 'budgets'),
      where('uid', '==', uid),
      where('category', '==', category),
      where('period', '==', period)
    )
    const snap = await getDocs(q)
    return snap.empty ? null : snap.docs[0].ref
  }

  /* --------------------------------------------------------------
     Tambah transaksi (income / expense) — atomik 1 writeBatch:
     dokumen transaksi + saldo wallet + belanja budget
     -------------------------------------------------------------- */
  async function addTransaction({
    type,
    amount,
    category,
    walletId,
    method,
    description,
    timestamp,
    notifyDiscord,
  }) {
    const authStore = useAuthStore()
    if (!authStore.user) throw new Error('User tidak terautentikasi')

    const uid = authStore.user.uid
    const amt = Number(amount)
    if (!Number.isFinite(amt) || amt <= 0) throw new Error('Nominal harus lebih dari 0')
    if (!walletId) throw new Error('Pilih wallet terlebih dahulu')
    if (type !== 'income' && type !== 'expense') throw new Error('Tipe transaksi tidak valid')

    const txDate = toDate(timestamp)
    const batch = writeBatch(db)

    /* 1. Dokumen transaksi baru */
    const txRef = doc(collection(db, 'transactions'))
    batch.set(txRef, {
      uid,
      walletId,
      toWalletId: null,
      type,
      amount: amt,
      category: category || 'Lainnya',
      description: (description || '').trim(),
      method: method || '',
      source: 'web',
      timestamp: Timestamp.fromDate(txDate),
      /* Owner yang menyalakan notifikasi → syncedToDiscord false (bot akan kirim) */
      syncedToDiscord: authStore.isOwner ? !notifyDiscord : true,
      needsSheetUpdate: authStore.isOwner,
      oldTimestamp: null,
      isDeleted: false,
    })

    /* 2. Saldo wallet: +income / -expense */
    batch.update(doc(db, 'wallets', walletId), {
      balance: increment(type === 'income' ? amt : -amt),
    })

    /* 3. Budget (hanya expense, sesuai periode tanggal transaksi) */
    if (type === 'expense') {
      const budgetRef = await findBudgetRef(uid, category, periodOf(txDate))
      if (budgetRef) batch.update(budgetRef, { currentSpend: increment(amt) })
    }

    await batch.commit()
    return txRef.id
  }

  /* --------------------------------------------------------------
     Hapus transaksi (soft-delete) + kembalikan saldo & budget
     secara atomik dalam 1 writeBatch
     -------------------------------------------------------------- */
  async function deleteTransaction(tx) {
    const authStore = useAuthStore()
    if (!authStore.user) throw new Error('User tidak terautentikasi')
    if (!tx || tx.isDeleted) return

    const uid = tx.uid || authStore.user.uid
    const amt = Number(tx.amount) || 0
    const batch = writeBatch(db)

    /* 1. Soft-delete */
    batch.update(doc(db, 'transactions', tx.id), { isDeleted: true })

    /* 2. Kembalikan saldo wallet */
    if (tx.type === 'income') {
      batch.update(doc(db, 'wallets', tx.walletId), { balance: increment(-amt) })
    } else if (tx.type === 'expense') {
      batch.update(doc(db, 'wallets', tx.walletId), { balance: increment(amt) })
    } else if (tx.type === 'transfer') {
      batch.update(doc(db, 'wallets', tx.walletId), { balance: increment(amt) })
      if (tx.toWalletId) {
        batch.update(doc(db, 'wallets', tx.toWalletId), { balance: increment(-amt) })
      }
    }

    /* 3. Kembalikan belanja budget (hanya expense) */
    if (tx.type === 'expense') {
      const budgetRef = await findBudgetRef(uid, tx.category, periodOf(tx.timestamp))
      if (budgetRef) batch.update(budgetRef, { currentSpend: increment(-amt) })
    }

    await batch.commit()
    return true
  }

  /* --------------------------------------------------------------
     Impor massal hasil parsing CSV — saldo wallet & budget
     menyesuaikan dalam batch yang sama.
     Baris: { timestamp, description, category, amount, type }
     -------------------------------------------------------------- */
  async function importTransactionsBatch({ walletId, rows }) {
    const authStore = useAuthStore()
    if (!authStore.user) throw new Error('User tidak terautentikasi')
    if (!walletId) throw new Error('Pilih target wallet terlebih dahulu')
    if (!Array.isArray(rows) || rows.length === 0) throw new Error('Tidak ada baris untuk diimpor')

    const uid = authStore.user.uid
    const walletsStore = useWalletsStore()
    const walletName = walletsStore.wallets.find((w) => w.id === walletId)?.name || ''

    const valid = rows.filter((r) => Number(r.amount) > 0)
    if (!valid.length) throw new Error('Semua baris tidak memiliki nominal valid')

    /* 1. Siapkan dokumen transaksi */
    const txDocs = valid.map((row) => ({
      uid,
      walletId,
      toWalletId: null,
      type: row.type === 'income' ? 'income' : 'expense',
      amount: Number(row.amount),
      category: row.category || 'Lainnya',
      description: (row.description || '').trim() || 'Hasil impor CSV',
      method: walletName,
      source: 'csv',
      timestamp: Timestamp.fromDate(toDate(row.timestamp)),
      syncedToDiscord: true, /* agar bot mengabaikan entri impor */
      needsSheetUpdate: authStore.isOwner,
      oldTimestamp: null,
      isDeleted: false,
    }))

    /* 2. Total efek ke saldo wallet */
    const walletDelta = txDocs.reduce(
      (sum, t) => sum + (t.type === 'income' ? t.amount : -t.amount),
      0
    )

    /* 3. Akumulasi belanja per kategori+periode → resolusi ke dokumen budget */
    const spendByBudget = new Map()
    for (const t of txDocs) {
      if (t.type !== 'expense') continue
      const period = periodOf(t.timestamp.toDate())
      const key = `${t.category}|${period}`
      spendByBudget.set(key, {
        category: t.category,
        period,
        total: (spendByBudget.get(key)?.total || 0) + t.amount,
      })
    }
    const budgetUpdates = []
    for (const { category, period, total } of spendByBudget.values()) {
      const budgetRef = await findBudgetRef(uid, category, period)
      if (budgetRef) budgetUpdates.push({ ref: budgetRef, total })
    }

    /* 4. Tulis bertahap (batas 500 operasi/batch Firestore),
          update wallet & budget disertakan pada batch pertama */
    let batch = writeBatch(db)
    let ops = 0
    let pendingAggregates = true

    const flushAggregates = () => {
      batch.update(doc(db, 'wallets', walletId), { balance: increment(walletDelta) })
      ops++
      for (const { ref, total } of budgetUpdates) {
        batch.update(ref, { currentSpend: increment(total) })
        ops++
      }
      pendingAggregates = false
    }

    for (const data of txDocs) {
      if (ops >= BATCH_LIMIT) {
        await batch.commit()
        batch = writeBatch(db)
        ops = 0
      }
      if (pendingAggregates) flushAggregates()
      batch.set(doc(collection(db, 'transactions')), data)
      ops++
    }
    await batch.commit()

    return txDocs.length
  }

  /* --------------------------------------------------------------
     Ekspor CSV (RFC-4180 via Papa.unparse, kompatibel Google Sheets)
     Default memakai hasil filter aktif; bisa diteruskan baris lain
     -------------------------------------------------------------- */
  function exportToCSV(rows = filteredTransactions.value) {
    const walletsStore = useWalletsStore()
    const walletName = (id) => walletsStore.wallets.find((w) => w.id === id)?.name || '-'

    const data = rows.map((tx) => ({
      Tanggal: exportDateTime(tx.timestamp),
      Deskripsi: tx.description || '',
      Kategori: tx.category || '',
      Wallet:
        tx.type === 'transfer' && tx.toWalletId
          ? `${walletName(tx.walletId)} -> ${walletName(tx.toWalletId)}`
          : walletName(tx.walletId),
      Tipe: TYPE_LABELS[tx.type] || tx.type || '',
      Sumber: SOURCE_LABELS[tx.source] || tx.source || 'Web',
      /* Nominal bertanda: masuk +, keluar/transfer - */
      Nominal: tx.type === 'income' ? Number(tx.amount) || 0 : -(Number(tx.amount) || 0),
    }))

    const csv = Papa.unparse(data)
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    const now = new Date()
    const p = (n) => String(n).padStart(2, '0')
    link.href = url
    link.download = `spendly-transaksi-${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}.csv`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
    return data.length
  }

  return {
    transactions,
    loading,
    searchQuery,
    filterType,
    filterCategory,
    filterWalletId,
    filterDateFrom,
    filterDateTo,
    filteredTransactions,
    summaryStats,
    availableCategories,
    hasActiveFilters,
    resetFilters,
    initTransactionsListener,
    stopListener,
    addTransaction,
    deleteTransaction,
    importTransactionsBatch,
    exportToCSV,
  }
})
