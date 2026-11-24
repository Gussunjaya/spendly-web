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
export function toDate(value) {
  if (value instanceof Timestamp) return value.toDate()
  if (value instanceof Date) return value
  if (typeof value === 'string' || typeof value === 'number') return new Date(value)
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? new Date() : d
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
   Hanya jam & menit, contoh: 12.30
   -------------------------------------------------------------- */
const timeOptions = { hour: '2-digit', minute: '2-digit' }

export function formatTime(value) {
  return new Intl.DateTimeFormat('id-ID', timeOptions).format(toDate(value))
}

/* --------------------------------------------------------------
   Periode bulan memakai zona kanonik Asia/Makassar (WITA), sama
   seperti bot & Sheets. Contoh: "2026-11".
   -------------------------------------------------------------- */
const periodFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Makassar',
  year: 'numeric',
  month: '2-digit',
})

function zonedYearMonth(value) {
  const parts = {}
  for (const part of periodFormatter.formatToParts(toDate(value))) {
    parts[part.type] = part.value
  }
  return `${parts.year}-${parts.month}`
}

export function periodOf(date) {
  return zonedYearMonth(date)
}

/* --------------------------------------------------------------
   Periode bulan berjalan, contoh: "2026-11"
   -------------------------------------------------------------- */
export function getCurrentPeriod() {
  return zonedYearMonth(new Date())
}

/* --------------------------------------------------------------
   Tanggal lokal format ISO: "2026-11-18".
   Cocok dengan value <input type="date">, pakai zona waktu lokal
   agar konsisten dengan tanggal yang tampil di tabel transaksi.
   -------------------------------------------------------------- */
export function toLocalISODate(value) {
  const d = toDate(value)
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}
