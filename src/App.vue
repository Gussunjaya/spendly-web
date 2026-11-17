<script setup>
import { useAuthStore } from './stores/auth'
import { RouterView } from 'vue-router'

const authStore = useAuthStore()
</script>

<template>
  <div class="min-h-screen bg-[#09090B]">
    <!-- Layar transisi loading saat pengecekan sesi pertama kali -->
    <div
      v-if="authStore.loading"
      class="fixed inset-0 z-[60] bg-[#09090B] flex items-center justify-center"
    >
      <div class="flex flex-col items-center gap-3">
        <div
          class="w-8 h-8 border-2 border-[#222226] border-t-[#FAFAFA] rounded-full animate-spin"
        ></div>
        <p class="text-[#A1A1AA] text-sm uppercase tracking-wider font-medium">Memeriksa sesi…</p>
      </div>
    </div>

    <RouterView v-else />
  </div>
</template>
