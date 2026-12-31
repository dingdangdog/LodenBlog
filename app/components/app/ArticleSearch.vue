<template>
  <CommonModal :label="$t('common.search')" class="search-modal" backdrop-dismiss @dismiss="emit('close')">
    <div class="flex max-h-[80dvh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-border bg-surface shadow-xl">
      <div class="border-b border-border p-4">
        <div class="flex items-center gap-3">
          <MagnifyingGlassIcon class="h-5 w-5 shrink-0 text-muted" />
          <input ref="field" v-model="query" autofocus type="search" role="combobox"
            :aria-label="$t('common.search')" :placeholder="$t('common.searchPlaceholder')"
            aria-autocomplete="list" :aria-expanded="!!hits.length"
            :aria-controls="hits.length ? 'article-hits' : undefined"
            :aria-activedescendant="active >= 0 ? 'hit-' + active : undefined"
            class="min-w-0 flex-1 rounded-md bg-surface p-2 text-foreground"
            @compositionstart="composing = true" @compositionend="composing = false" @keydown="onKey" />
          <button type="button" :aria-label="$t('common.toClose')" class="rounded-lg p-2 text-muted hover:bg-surface-muted"
            @click="emit('close')"><XMarkIcon class="h-5 w-5" /></button>
        </div>
        <div class="mt-2 flex flex-wrap gap-2 text-sm text-muted [overflow-wrap:anywhere]">
          <template v-if="keywords.length > 1">
            <span v-for="word in keywords" :key="word" class="rounded bg-surface-muted px-2 py-1">{{ word }}</span>
          </template>
          <span v-else>{{ $t("common.searchKeywordsHint") }}</span>
        </div>
      </div>
      <div role="status" class="text-sm text-muted">
        <p v-if="pending" class="p-5">{{ $t("common.loading") }}</p>
        <p v-else-if="failed" class="p-5">
          {{ $t("common.requestFailed") }}
          <button class="ui-link ml-2 underline" @click="retry++; field?.focus()">{{ $t("common.retry") }}</button>
        </p>
        <p v-else-if="hits.length" class="sr-only">{{ $t("common.resultsCount", { count: hits.length }) }}</p>
        <p v-else-if="keywords.length && !composing" class="p-5">{{ $t("common.noMatches") }}</p>
      </div>
      <ul v-if="hits.length" id="article-hits" role="listbox" :aria-label="$t('common.articleList')"
        class="min-h-0 divide-y divide-border overflow-y-auto overscroll-contain">
        <li v-for="(article, index) in hits" :id="'hit-' + index" :key="article.id" role="option"
          :aria-selected="active === index" @mousedown.prevent @click="visit(article)"
          class="cursor-pointer p-4 [overflow-wrap:anywhere] hover:bg-surface-muted"
          :class="{ 'ui-selected': active === index }">
          <div class="font-medium">{{ article.title }}</div>
          <div class="mt-1 text-sm text-muted">{{ path(article) }}</div>
        </li>
      </ul>
    </div>
  </CommonModal>
</template>

<script setup lang="ts">
import { MagnifyingGlassIcon, XMarkIcon } from "@heroicons/vue/24/outline";
import { api } from "~/utils/api";
import { splitSearchKeywords } from "~~/utils/search-keywords";

type Hit = { id: string; title: string; slug: string; languageCode: string };
const emit = defineEmits<{ close: [] }>();
const { locale } = useI18n();
const field = ref<HTMLInputElement>();
const query = ref("");
const keywords = computed(() => splitSearchKeywords(query.value));
const hits = ref<Hit[]>([]);
const pending = ref(false);
const failed = ref(false);
const composing = ref(false);
const active = ref(-1);
const retry = ref(0);

watch([query, locale, retry, composing], (_, __, onCleanup) => {
  hits.value = [];
  failed.value = false;
  active.value = -1;
  pending.value = !composing.value && keywords.value.length > 0;
  if (!pending.value) return;

  let stale = false;
  const keyword = query.value.trim();
  const timer = setTimeout(async () => {
    try {
      const result = await api.get<{ articles: Hit[] }>("/api/articles/search", { query: { keyword } });
      if (!stale) hits.value = result.articles || [];
    } catch {
      if (!stale) failed.value = true;
    } finally {
      if (!stale) pending.value = false;
    }
  }, 300);
  onCleanup(() => {
    clearTimeout(timer);
    stale = true;
  });
}, { flush: "sync" });

function path(article: Hit) {
  return (article.languageCode === "zh" ? "" : "/" + article.languageCode) + "/post/" + article.slug;
}

function visit(article: Hit) {
  emit("close");
  navigateTo(path(article));
}

function onKey(event: KeyboardEvent) {
  if (event.isComposing || event.keyCode === 229) return;
  if (event.key === "Escape") {
    event.preventDefault();
    emit("close");
    return;
  }
  if (!hits.value.length || pending.value) return;
  if (event.key === "Enter") {
    event.preventDefault();
    const article = hits.value[Math.max(active.value, 0)];
    if (article) visit(article);
  } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    event.preventDefault();
    const index = active.value + (event.key === "ArrowDown" ? 1 : -1);
    active.value = Math.max(0, Math.min(index, hits.value.length - 1));
    document.getElementById("hit-" + active.value)?.scrollIntoView({ block: "nearest", behavior: "instant" });
  }
}
</script>

<style>
.search-modal.ui-modal[open] {
  align-items: flex-start;
  padding-top: min(12dvh, 7rem);
}
</style>
