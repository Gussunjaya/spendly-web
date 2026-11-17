<script setup>
import { ref } from 'vue'
</script>

<template>
  <div class="min-h-screen bg-[#09090B] p-6">
    <div class="max-w-6xl mx-auto">
      <h1 class="text-[#FAFAFA] text-2xl font-semibold mb-2">Anggaran Bulanan</h1>
      <p class="text-[#A1A1AA] text-sm mb-6">Pantau batas pengeluaran per kategori setiap bulannya.</p>
      <div class="BudgetsView-placeholder">Halaman Budgets (placeholder)</div>
    </div>
  </div>
</template>

<style scoped>
.BudgetsView-placeholder {
  color: #71717A;
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}
</style>
