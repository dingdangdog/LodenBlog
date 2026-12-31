<template>
  <Teleport to="body">
    <dialog ref="dialog" class="ui-modal" :aria-label="label" v-bind="$attrs"
      @cancel.prevent="emit('dismiss')" @click.self="backdropDismiss && emit('dismiss')">
      <slot />
    </dialog>
  </Teleport>
</template>

<script setup lang="ts">
defineOptions({ inheritAttrs: false });
defineProps<{ label: string; backdropDismiss?: boolean }>();
const emit = defineEmits<{ dismiss: [] }>();
const dialog = ref<HTMLDialogElement>();

// Mount with v-if. Native modal dialogs isolate background focus and restore the opener.
onMounted(() => dialog.value?.showModal());
onBeforeUnmount(() => dialog.value?.close());
</script>
