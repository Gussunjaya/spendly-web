import { ref, watch } from 'vue'

/* --------------------------------------------------------------
   Composable ringan untuk animasi angka (saldo, total, dll.)
   - requestAnimationFrame, durasi ~400ms, cubic ease-out
   - Menerima Ref<number> sebagai target, mengembalikan Ref<number>
     yang nilainya beranimasi halus saat target berubah.
   -------------------------------------------------------------- */
export function useAnimatedNumber(targetRef, { duration = 400 } = {}) {
  const value = ref(targetRef.value || 0)

  let rafId = null
  let startTime = null
  let startValue = value.value

  const easeOut = (t) => 1 - Math.pow(1 - t, 3)

  const run = (timestamp) => {
    if (!startTime) startTime = timestamp
    const elapsed = timestamp - startTime
    const progress = Math.min(elapsed / duration, 1)
    const eased = easeOut(progress)
    value.value = startValue + (targetRef.value - startValue) * eased

    if (progress < 1) {
      rafId = requestAnimationFrame(run)
    } else {
      value.value = targetRef.value
      rafId = null
      startTime = null
    }
  }

  const start = () => {
    cancelAnimationFrame(rafId)
    startValue = value.value
    startTime = null
    rafId = requestAnimationFrame(run)
  }

  watch(targetRef, start, { immediate: true })

  return value
}
