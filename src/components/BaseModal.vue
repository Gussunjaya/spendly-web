<script setup>
import { ref, onMounted, onUnmounted, watch } from 'vue'
import { X } from 'lucide-vue-next'

const props = defineProps({
  open: { type: Boolean, required: true },
  title: { type: String, required: true },
  subtitle: { type: String, default: '' },
  maxWidth: { type: String, default: 'max-w-md' },
})

const emit = defineEmits(['close'])

/* Kunci scroll body saat modal terbuka */
watch(
  () => props.open,
  (val) => {
    if (val) document.body.style.overflow = 'hidden'
    else document.body.style.overflow = ''
  }
)

onMounted(() => {
  if (props.open) document.body.style.overflow = 'hidden'
  window.addEventListener('keydown', onKeydown)
})

onUnmounted(() => {
  document.body.style.overflow = ''
  window.removeEventListener('keydown', onKeydown)
})

function onKeydown(e) {
  if (e.key === 'Escape') emit('close')
}

function close() {
  emit('close')
}
</script>

<template>
  <Teleport to="body">
    <!-- Backdrop overlay dengan fade -->
    <Transition
      enter-active-class="duration-200 ease-out"
      enter-from-class="opacity-0"
      enter-to-class="opacity-100"
      leave-active-class="duration-150 ease-in"
      leave-from-class="opacity-100"
      leave-to-class="opacity-0"
    >
      <div
        v-if="open"
        class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
        @click.self="close"
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
      >
        <!-- Modal card dengan animasi scale + slide -->
        <Transition
          enter-active-class="duration-200 ease-out"
          enter-from-class="opacity-0 scale-95 translate-y-2"
          enter-to-class="opacity-100 scale-100 translate-y-0"
          leave-active-class="duration-150 ease-in"
          leave-from-class="opacity-100 scale-100 translate-y-0"
          leave-to-class="opacity-0 scale-95 translate-y-2"
        >
          <div
            v-if="open"
            class="relative w-full bg-[#111113] border border-[#27272A] rounded-2xl shadow-2xl p-6"
            :class="maxWidth"
          >
            <!-- Header modal -->
            <div class="flex items-start justify-between mb-5">
              <div>
                <h2 id="modal-title" class="text-[#FAFAFA] text-base font-semibold">
                  {{ title }}
                </h2>
                <p v-if="subtitle" class="text-[#A1A1AA] text-xs mt-0.5">
                  {{ subtitle }}
                </p>
              </div>
              <button
                type="button"
                class="p-1.5 rounded-lg text-[#71717A] hover:text-[#FAFAFA] hover:bg-[#27272A] transition-colors"
                @click="close"
                aria-label="Tutup modal"
              >
                <X class="w-5 h-5" />
              </button>
            </div>

            <!-- Slot isi form -->
            <slot />

            <!-- Footer opsional -->
            <div v-if="$slots.footer" class="mt-6 pt-4 border-t border-[#222226] flex items-center justify-end gap-3">
              <slot name="footer" />
            </div>
          </div>
        </Transition>
      </div>
    </Transition>
  </Teleport>
</template>