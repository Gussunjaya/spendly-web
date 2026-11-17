<script setup>
import { ref } from 'vue'
</script>

<template>
  <div class="min-h-screen bg-[#09090B] p-6">
    <div class="max-w-6xl mx-auto">
      <h1 class="text-[#FAFAFA] text-2xl font-semibold mb-2">Riwayat Transaksi</h1>
      <p class="text-[#A1A1AA] text-sm mb-6">Lihat semua transaksi pemasukan dan pengeluaranmu.</p>
      <div class="TransactionsView-placeholder">Halaman Transactions (placeholder)</div>
    </div>
  </div>
</template>

<style scoped>
.TransactionsView-placeholder {
  color: #71717A;
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}
</style>
