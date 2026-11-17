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
} from 'firebase/firestore'
import { db } from '../firebase/index'
import { useAuthStore } from './auth'

export const useWalletsStore = defineStore('wallets', () => {
  /* --------------------------------------------------------------
     State
     -------------------------------------------------------------- */
  const wallets = ref([])
  const loading = ref(true)
  const selectedWalletId = ref(null)
  let _unsubscribe = null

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

    loading.value = true
    const q = query(collection(db, 'wallets'), where('uid', '==', authStore.user.uid))

    _unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const docs = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }))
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
        loading.value = false
      }
    )

    // Auto-cleanup on store dispose
    onScopeDispose(() => {
      if (_unsubscribe) _unsubscribe()
    })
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
      uid: authStore.user.uid,
      walletId: fromWalletId,
      toWalletId,
      amount: Number(amount),
      type: 'transfer',
      category: 'Transfer Internal',
      description: note?.trim() || 'Transfer Antar Wallet',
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
    selectWallet,
  }
})