import { defineStore } from 'pinia'
import { ref, computed, onScopeDispose } from 'vue'
import {
  collection,
  query,
  where,
  onSnapshot,
  writeBatch,
  doc,
  increment,
  serverTimestamp,
  addDoc,
  updateDoc,
  getDocs,
  getCountFromServer,
} from 'firebase/firestore'
import { db } from '../firebase/index'
import { useAuthStore } from './auth'
import { periodOf } from '../utils/format'

/* Firestore writeBatch maksimal 500 operasi per batch */
const BATCH_LIMIT = 450

export const useWalletsStore = defineStore('wallets', () => {
  /* --------------------------------------------------------------
     State
     -------------------------------------------------------------- */
  const wallets = ref([])
  const loading = ref(true)
  const selectedWalletId = ref(null)
  let _unsubscribe = null

  /* Cleanup hanya dibuang sekali saat lifetime aplikasi berakhir.
     JANGAN mendaftarkan onScopeDispose di initWalletsListener():
     fungsi itu dipanggil dari onMounted view, sehingga terikat pada
     effect scope komponen — listener mati saat user berpindah halaman
     sementara _unsubscribe tidak di-null, lalu init berikutnya di-skip
     dan data wallet hanya segar setelah reload halaman. */
  onScopeDispose(() => stopListener())

  /* --------------------------------------------------------------
     Computed
     -------------------------------------------------------------- */
  const totalLiquidity = computed(() =>
    wallets.value.reduce((sum, w) => sum + Number(w.balance || 0), 0)
  )

  const selectedWallet = computed(() => {
    if (!wallets.value.length) return null
    if (selectedWalletId.value) {
      return wallets.value.find((w) => w.id === selectedWalletId.value) || wallets.value[0]
    }
    return wallets.value[0]
  })

  const liquidityBreakdown = computed(() => {
    const breakdown = { Bank: 0, 'E-Wallet': 0, Tunai: 0 }
    wallets.value.forEach((w) => {
      const type = w.type || 'Tunai'
      if (breakdown[type] !== undefined) breakdown[type] += Number(w.balance || 0)
    })
    const total = breakdown.Bank + breakdown['E-Wallet'] + breakdown.Tunai
    return {
      Bank: { amount: breakdown.Bank, pct: total ? (breakdown.Bank / total) * 100 : 0 },
      'E-Wallet': { amount: breakdown['E-Wallet'], pct: total ? (breakdown['E-Wallet'] / total) * 100 : 0 },
      Tunai: { amount: breakdown.Tunai, pct: total ? (breakdown.Tunai / total) * 100 : 0 },
    }
  })

  /* --------------------------------------------------------------
     Real-time listener
     -------------------------------------------------------------- */
  function initWalletsListener() {
    const authStore = useAuthStore()
    if (!authStore.user) {
      wallets.value = []
      loading.value = false
      return
    }

    /* Listener sudah aktif — cegah tumpukan listener ganda saat view berganti */
    if (_unsubscribe) return

    loading.value = true
    const q = query(collection(db, 'wallets'), where('uid', '==', authStore.user.uid))

    _unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        /* Sembunyikan wallet soft-deleted (isDeleted === true);
           dokumen lama tanpa field tetap ikut tampil */
        const docs = snapshot.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .filter((w) => w.isDeleted !== true)
        wallets.value = docs

        // Auto-select first wallet if none selected or selected was deleted
        if (docs.length) {
          if (!selectedWalletId.value || !docs.some((w) => w.id === selectedWalletId.value)) {
            selectedWalletId.value = docs[0].id
          }
        } else {
          selectedWalletId.value = null
        }
        loading.value = false
      },
      (err) => {
        console.error('[Wallets Store] onSnapshot error:', err)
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
    wallets.value = []
    selectedWalletId.value = null
    loading.value = true
  }

  /* --------------------------------------------------------------
     Actions
     -------------------------------------------------------------- */
  async function addWallet({ name, type, balance, color }) {
    const authStore = useAuthStore()
    if (!authStore.user) throw new Error('User not authenticated')

    const walletData = {
      uid: authStore.user.uid,
      name: name.trim(),
      type,
      balance: Number(balance) || 0,
      color: color || '#34D399',
      createdAt: serverTimestamp(),
      isDeleted: false,
    }

    const ref = await addDoc(collection(db, 'wallets'), walletData)
    return ref.id
  }

  async function updateWallet(id, { name, type, balance, color }) {
    const authStore = useAuthStore()
    if (!authStore.user) throw new Error('User not authenticated')

    const walletRef = doc(db, 'wallets', id)
    await updateDoc(walletRef, {
      name: name.trim(),
      type,
      balance: Number(balance) || 0,
      color: color || '#34D399',
    })
    return true
  }

  async function transferWallet({ fromWalletId, toWalletId, amount, note }) {
    const authStore = useAuthStore()
    if (!authStore.user) throw new Error('User not authenticated')
    if (fromWalletId === toWalletId) throw new Error('Wallet asal dan tujuan tidak boleh sama')
    if (Number(amount) <= 0) throw new Error('Nominal harus lebih dari 0')

    const fromWallet = wallets.value.find((w) => w.id === fromWalletId)
    if (!fromWallet) throw new Error('Wallet asal tidak ditemukan')
    if (Number(fromWallet.balance) < Number(amount)) throw new Error('Saldo tidak mencukupi')

    const batch = writeBatch(db)

    // 1. Kurangi saldo wallet asal
    batch.update(doc(db, 'wallets', fromWalletId), {
      balance: increment(-Number(amount)),
    })

    // 2. Tambah saldo wallet tujuan
    batch.update(doc(db, 'wallets', toWalletId), {
      balance: increment(Number(amount)),
    })

    // 3. Catat transaksi transfer
    const transactionRef = doc(collection(db, 'transactions'))
    batch.set(transactionRef, {
      id: transactionRef.id,
      uid: authStore.user.uid,
      walletId: fromWalletId,
      toWalletId,
      amount: Number(amount),
      type: 'transfer',
      category: 'Transfer Internal',
      description: note?.trim() || 'Transfer Antar Wallet',
      method: fromWallet.name || 'Transfer',
      source: 'web',
      syncedToDiscord: true, // agar tidak memicu alert pengeluaran bot
      needsSheetUpdate: authStore.isOwner,
      oldTimestamp: null,
      isDeleted: false,
      timestamp: serverTimestamp(),
    })

    await batch.commit()
    return true
  }

  function selectWallet(walletId) {
    selectedWalletId.value = walletId
  }

  /* --------------------------------------------------------------
     Jumlah transaksi aktif yang menyentuh wallet (untuk modal
     konfirmasi) — pakai agregat server agar murah
     -------------------------------------------------------------- */
  async function countWalletTransactions(walletId) {
    const authStore = useAuthStore()
    if (!authStore.user || !walletId) return 0

    const uid = authStore.user.uid
    const txCol = collection(db, 'transactions')
    const [asSource, asTarget] = await Promise.all([
      getCountFromServer(
        query(txCol, where('uid', '==', uid), where('walletId', '==', walletId), where('isDeleted', '==', false))
      ),
      getCountFromServer(
        query(txCol, where('uid', '==', uid), where('toWalletId', '==', walletId), where('isDeleted', '==', false))
      ),
    ])
    /* Transfer asal≠tujuan dijamin valid, jadi kedua hasil tidak tumpang tindih */
    return asSource.data().count + asTarget.data().count
  }

  /* --------------------------------------------------------------
     Hapus wallet (soft-delete) secara berantai: transaksi terkait
     ikut di-soft-delete dan belanja budget expense-nya dikurangi
     kembali — ditulis bertahap agar tetap dalam batas 500 operasi
     per batch Firestore (pola sama dengan impor CSV)
     -------------------------------------------------------------- */
  async function deleteWallet(wallet) {
    const authStore = useAuthStore()
    if (!authStore.user) throw new Error('User tidak terautentikasi')
    if (!wallet?.id) throw new Error('Wallet tidak ditemukan')
    if (wallet.isDeleted) return 0
    if (wallet.uid && wallet.uid !== authStore.user.uid) {
      throw new Error('Tidak memiliki akses ke wallet ini')
    }

    const uid = authStore.user.uid
    const walletId = wallet.id
    const txCol = collection(db, 'transactions')

    /* 1. Transaksi aktif yang menyentuh wallet ini (asal / tujuan) */
    const [asSource, asTarget] = await Promise.all([
      getDocs(query(txCol, where('uid', '==', uid), where('walletId', '==', walletId))),
      getDocs(query(txCol, where('uid', '==', uid), where('toWalletId', '==', walletId))),
    ])
    const relatedMap = new Map()
    for (const d of [...asSource.docs, ...asTarget.docs]) {
      const t = d.data()
      if (t.isDeleted === true) continue
      relatedMap.set(d.id, { id: d.id, ...t })
    }
    const related = [...relatedMap.values()]

    /* 2. Rekap pengurangan belanja budget (expense yang menunjuk wallet ini) */
    const spendByBudget = new Map()
    for (const t of related) {
      if (t.type !== 'expense' || t.walletId !== walletId) continue
      const category = t.category || 'Lainnya'
      const period = periodOf(t.timestamp)
      const key = `${category}|${period}`
      const prev = spendByBudget.get(key)
      if (prev) prev.total += Number(t.amount) || 0
      else spendByBudget.set(key, { category, period, total: Number(t.amount) || 0 })
    }

    const budgetUpdates = []
    if (spendByBudget.size) {
      const budgetSnap = await getDocs(query(collection(db, 'budgets'), where('uid', '==', uid)))
      for (const d of budgetSnap.docs) {
        const b = d.data()
        const entry = spendByBudget.get(`${b.category}|${b.period}`)
        if (entry) budgetUpdates.push({ ref: d.ref, total: entry.total })
      }
    }

    /* 3. Tulis bertahap (batas 500 operasi/batch Firestore) */
    let batch = writeBatch(db)
    let ops = 0
    const guard = async () => {
      if (ops >= BATCH_LIMIT) {
        await batch.commit()
        batch = writeBatch(db)
        ops = 0
      }
    }

    await guard()
    batch.update(doc(db, 'wallets', walletId), { isDeleted: true })
    ops++

    for (const t of related) {
      await guard()
      batch.update(doc(db, 'transactions', t.id), {
        isDeleted: true,
        needsSheetUpdate: false,
        sheetDeleteSynced: false,
      })
      ops++
    }

    for (const { ref, total } of budgetUpdates) {
      await guard()
      batch.update(ref, { currentSpend: increment(-total) })
      ops++
    }

    await batch.commit()
    return related.length
  }

  return {
    wallets,
    loading,
    selectedWalletId,
    totalLiquidity,
    selectedWallet,
    liquidityBreakdown,
    initWalletsListener,
    stopListener,
    addWallet,
    updateWallet,
    transferWallet,
    countWalletTransactions,
    deleteWallet,
    selectWallet,
  }
})