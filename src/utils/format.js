import { Timestamp } from 'firebase/firestore'

/* --------------------------------------------------------------
   Rupiah Indonesia (IDR) — tanpa desimal, titik pemisah ribuan
   Contoh: Rp 4.250.000
   -------------------------------------------------------------- */
const idrFormatter = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
})

export function formatIDR(amount) {
  if (amount == null) return 'Rp 0'
  return idrFormatter.format(Number(amount))
}

/* --------------------------------------------------------------
   Normalisasi input waktu ke objek Date.
   Mendukung: Firebase Timestamp, Date, dan string ISO.
   -------------------------------------------------------------- */
function toDate(value) {
  if (value instanceof Timestamp) return value.toDate()
  if (value instanceof Date) return value
  if (typeof value === 'string' || typeof value === 'number') return new Date(value)
  return new Date(value)
}

/* --------------------------------------------------------------
   Tanggal dalam bahasa Indonesia, contoh: 18 Nov 2026
   -------------------------------------------------------------- */
const dateOptions = { day: 'numeric', month: 'short', year: 'numeric' }
const dateTimeOptions = {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
}

export function formatDate(value) {
  return new Intl.DateTimeFormat('id-ID', dateOptions).format(toDate(value))
}

export function formatDateTime(value) {
  return new Intl.DateTimeFormat('id-ID', dateTimeOptions).format(toDate(value))
}

/* --------------------------------------------------------------
   Periode bulan berjalan, contoh: "2026-11"
   -------------------------------------------------------------- */
export function getCurrentPeriod() {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  return `${year}-${month}`
}
