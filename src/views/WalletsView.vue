<script setup>
import { ref } from 'vue'
</script>

<template>
  <div class="min-h-screen bg-[#09090B] p-6">
    <div class="max-w-6xl mx-auto">
      <h1 class="text-[#FAFAFA] text-2xl font-semibold mb-2">Dompet &amp; Rekening</h1>
      <p class="text-[#A1A1AA] text-sm mb-6">Kelola semua dompet dan rekeningmu di satu tempat.</p>
      <div class="WalletsView-placeholder">Halaman Wallets (placeholder)</div>
    </div>
  </div>
</template>

<style scoped>
.WalletsView-placeholder {
  color: #71717A;
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}
</style>
