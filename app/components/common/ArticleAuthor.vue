<template>
  <component :is="author.creatorKey ? NuxtLink : 'span'"
    :to="author.creatorKey ? localePath('/author/' + author.creatorKey) : undefined"
    class="inline-flex min-w-0 items-center gap-2 text-sm font-medium text-foreground"
    :class="{ 'hover:underline underline-offset-4': author.creatorKey }">
    <img v-if="author.avatar" :src="normalizeAvatarUrl(author.avatar)" alt=""
      class="shrink-0 rounded-full object-cover" :class="detail ? 'size-9' : 'size-6'" />
    <span v-else aria-hidden="true" class="grid shrink-0 place-items-center rounded-full bg-surface-muted text-muted"
      :class="detail ? 'size-9' : 'size-6 text-xs'">{{ author.name?.charAt(0)?.toUpperCase() || "?" }}</span>
    <span class="min-w-0 [overflow-wrap:anywhere]">
      {{ author.name || author.username }}
      <span v-if="detail && author.creatorKey" class="block text-xs font-normal text-muted">@{{ author.creatorKey }}</span>
    </span>
  </component>
</template>

<script setup lang="ts">
import { NuxtLink } from "#components";
import { normalizeAvatarUrl } from "~/utils/avatar";
defineProps<{
  author: { name?: string | null; username?: string | null; avatar?: string | null; creatorKey?: string | null };
  detail?: boolean;
}>();
const localePath = useLocalePath();
</script>
