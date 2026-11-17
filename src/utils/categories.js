/* --------------------------------------------------------------
   Kategori standar Spendly (dipakai Transaksi, Import CSV, Budget)
   -------------------------------------------------------------- */
export const STANDARD_CATEGORIES = [
  'Makan & Minum',
  'Transportasi',
  'Ngopi & Jajan',
  'Tagihan & Utilitas',
  'Belanja',
  'Hiburan',
  'Pendapatan',
  'Lainnya',
]

/* Gabungkan daftar standar dengan kategori yang sudah ada di data */
export function mergeCategories(existing = []) {
  const found = [...new Set(existing.filter(Boolean))]
  return [...new Set([...STANDARD_CATEGORIES, ...found])]
}
