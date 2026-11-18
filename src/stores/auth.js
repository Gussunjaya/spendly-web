import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import {
  onAuthStateChanged,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  signOut,
} from 'firebase/auth'
import { doc, setDoc, getDoc, serverTimestamp } from 'firebase/firestore'
import { auth, db, googleProvider } from '../firebase/index'

export const useAuthStore = defineStore('auth', () => {
  /* --------------------------------------------------------------
     State
     -------------------------------------------------------------- */
  const user = ref(null)
  const loading = ref(true)
  const authError = ref(null)
  const submitting = ref(false)

  /* --------------------------------------------------------------
     Computed
     -------------------------------------------------------------- */
  const isAuthenticated = computed(() => user.value !== null)

  const isOwner = computed(() => {
    if (!user.value) return false
    const ownerEmail = import.meta.env.VITE_OWNER_EMAIL
    return (
      (user.value.email && user.value.email.toLowerCase() === ownerEmail?.toLowerCase()) ||
      user.value.isOwner === true
    )
  })

  /* --------------------------------------------------------------
     Internal: sinkronkan profil pengguna ke Firestore users/{uid}
     -------------------------------------------------------------- */
  const syncUserProfile = async (firebaseUser) => {
    const userRef = doc(db, 'users', firebaseUser.uid)
    const snap = await getDoc(userRef)

    const profileData = {
      uid: firebaseUser.uid,
      email: firebaseUser.email,
      displayName: firebaseUser.displayName || '',
      isOwner:
        firebaseUser.email &&
        firebaseUser.email.toLowerCase() === import.meta.env.VITE_OWNER_EMAIL?.toLowerCase(),
      discordId: null,
      createdAt: snap.exists() ? snap.data().createdAt : serverTimestamp(),
    }

    if (!snap.exists()) {
      await setDoc(userRef, profileData)
    } else {
      await setDoc(userRef, { ...snap.data(), ...profileData }, { merge: true })
    }

    /* provider hanya untuk badge UI (Google / Email) — tidak ikut
       ditulis ke Firestore agar skema users/{uid} tetap sesuai PRD */
    user.value = {
      ...profileData,
      provider: firebaseUser.providerData?.[0]?.providerId || 'password',
    }
  }

  /* --------------------------------------------------------------
     Pemeriksaan sesi awal via onAuthStateChanged
     -------------------------------------------------------------- */
  const initAuthListener = () => {
    return new Promise((resolve) => {
      const fallbackTimer = setTimeout(() => {
        console.warn(
          '[Spendly Auth] onAuthStateChanged belum terpanggil dalam 3 detik. ' +
            'Memaksa loading selesai.'
        )
        loading.value = false
        resolve(null)
      }, 3000)

      const unsubscribe = onAuthStateChanged(
        auth,
        async (firebaseUser) => {
          clearTimeout(fallbackTimer)
          try {
            loading.value = true
            if (firebaseUser) {
              await syncUserProfile(firebaseUser)
            } else {
              user.value = null
            }
          } catch (err) {
            console.error('[Spendly Auth] Gagal sinkronisasi profil:', err)
            user.value = null
          } finally {
            loading.value = false
            resolve(firebaseUser)
          }
        },
        (err) => {
          console.error('[Spendly Auth] onAuthStateChanged error:', err)
          clearTimeout(fallbackTimer)
          loading.value = false
          user.value = null
          resolve(null)
        }
      )

      /* Expose unsubscribe jika perlu dibersihkan nanti */
      initAuthListener.__unsubscribe = unsubscribe
    })
  }

  /* --------------------------------------------------------------
     Error helpers
     -------------------------------------------------------------- */
  const setError = (message) => {
    authError.value = message
  }

  const clearError = () => {
    authError.value = null
  }

  const mapFirebaseError = (error) => {
    console.error('[Spendly Auth] Firebase error raw:', error)
    const code = error.code
    switch (code) {
      case 'auth/wrong-password':
      case 'auth/user-not-found':
      case 'auth/invalid-credential':
        return 'Email atau kata sandi salah.'
      case 'auth/email-already-in-use':
        return 'Email sudah terdaftar. Silakan masuk atau gunakan email lain.'
      case 'auth/weak-password':
        return 'Kata sandi terlalu lemah. Minimal 6 karakter.'
      case 'auth/popup-closed-by-user':
        return 'Login Google dibatalkan. Silakan coba lagi.'
      case 'auth/popup-blocked':
        return 'Pop-up diblokir browser. Izinkan pop-up dari situs ini.'
      case 'auth/configuration-not-found':
        return 'Konfigurasi Firebase tidak lengkap. Periksa file .env.'
      case 'auth/invalid-api-key':
        return 'API Key Firebase tidak valid. Periksa file .env.'
      case 'auth/too-many-requests':
        return 'Terlalu banyak percobaan. Coba lagi nanti.'
      case 'auth/network-request-failed':
        return 'Koneksi internet terputus. Coba lagi.'
      case 'auth/operation-not-allowed':
        return 'Metode login ini tidak diaktifkan di Firebase Console.'
      case 'auth/invalid-email':
        return 'Format email tidak valid.'
      default:
        return `Terjadi kesalahan: ${error.message || 'Silakan coba lagi.'}`
    }
  }

  /* --------------------------------------------------------------
     Actions
     -------------------------------------------------------------- */
  const loginWithGoogle = async () => {
    submitting.value = true
    clearError()
    try {
      const result = await signInWithPopup(auth, googleProvider)
      await syncUserProfile(result.user)
      return { success: true }
    } catch (error) {
      setError(mapFirebaseError(error))
      return { success: false, error: authError.value }
    } finally {
      submitting.value = false
    }
  }

  const loginWithEmail = async (email, password) => {
    submitting.value = true
    clearError()
    try {
      const result = await signInWithEmailAndPassword(auth, email, password)
      await syncUserProfile(result.user)
      return { success: true }
    } catch (error) {
      setError(mapFirebaseError(error))
      return { success: false, error: authError.value }
    } finally {
      submitting.value = false
    }
  }

  const registerWithEmail = async (displayName, email, password) => {
    submitting.value = true
    clearError()
    try {
      const result = await createUserWithEmailAndPassword(auth, email, password)
      await updateProfile(result.user, { displayName })
      await syncUserProfile(result.user)
      return { success: true }
    } catch (error) {
      setError(mapFirebaseError(error))
      return { success: false, error: authError.value }
    } finally {
      submitting.value = false
    }
  }

  const logout = async () => {
    submitting.value = true
    clearError()
    try {
      await signOut(auth)
      user.value = null
      return { success: true }
    } catch (error) {
      setError(mapFirebaseError(error))
      return { success: false, error: authError.value }
    } finally {
      submitting.value = false
    }
  }

  return {
    user,
    loading,
    authError,
    submitting,
    isAuthenticated,
    isOwner,
    initAuthListener,
    loginWithGoogle,
    loginWithEmail,
    registerWithEmail,
    logout,
    setError,
    clearError,
  }
})
