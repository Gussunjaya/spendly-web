<script setup>
import { ref } from 'vue'
</script>

<template>
  <div class="min-h-screen bg-[#09090B] flex items-center justify-center p-4">
    <div class="bg-[#111113] border border-[#222226] rounded-2xl p-8 max-w-md w-full shadow-2xl">
      <h1 class="text-[#FAFAFA] text-xl font-semibold mb-2">Masuk ke akunmu</h1>
      <p class="text-[#A1A1AA] text-sm mb-6">Selamat datang kembali ke Spendly.</p>
      <div class="text-center">
        <p class="LoginView-placeholder">Halaman Login (placeholder)</p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.LoginView-placeholder {
  color: #71717A;
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}
</style>
