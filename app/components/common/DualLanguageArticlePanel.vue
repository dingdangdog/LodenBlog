<template>
  <section class="flex min-h-0 min-w-0 flex-col bg-surface" :aria-label="label">
    <div class="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-2 md:px-6">
      <span class="text-sm font-medium text-muted">{{ label }}</span>
      <AppSelect v-model="selectedLanguage" :options="languageOptions" option-value="code" option-label="name"
        :label="label" :allow-clear="false" class="max-w-44 flex-1" />
    </div>
    <div ref="scrollContainerRef" class="min-h-0 flex-1 overflow-y-auto" tabindex="0" role="region"
      :aria-label="label" :aria-busy="loading" @scroll.passive="handleScroll">
      <div class="mx-auto w-full max-w-3xl px-4 pt-4 pb-8 md:px-6">
        <div v-if="loading" role="status" class="text-center py-8 text-muted">{{ $t("common.loading") }}</div>
        <div v-else-if="error || (articleData && ![200,404].includes(articleData.c))" role="alert" class="text-center py-6">
          {{ $t("common.requestFailed") }}
          <button class="ui-link ml-2 underline" @click="refresh()">{{ $t("common.retry") }}</button>
        </div>
        <ReadArticle v-else-if="article && article.languageCode === selectedLanguage" :article="article"
          :category-name="categoryName" :tag-names="tagNames" :formatted-date="formattedDate" :hide-comments="true" />
        <p v-else class="text-center py-6 text-muted">{{ $t("article.currentLanguageVersionUnavailable") }}</p>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import ReadArticle from "~/components/common/ReadArticle.vue";
import AppSelect from "~/components/app/Select.vue";
import type { Result, Article } from "~~/utils/models";
import { formatDate } from "~/utils/common";

interface Props {
  slug: string;
  label: string;
  initialLanguage?: string;
  syncScroll?: boolean; // 是否启用同步滚动
  isLeft?: boolean; // 是否为左侧面板
  otherPanelRef?: any; // 另一个面板的引用（使用 any 避免循环引用）
}

const props = withDefaults(defineProps<Props>(), {
  syncScroll: false,
  isLeft: true,
});

const { locale, locales, t: $t } = useI18n();
const dictionaryStore = useDictionaryStore();

const scrollContainerRef = ref<HTMLElement | null>(null);
const selectedLanguage = ref(props.initialLanguage || locale.value || "zh");
let syncedTop: number | null = null;
let lastRatio = 0;

// 可用语言列表（包含所有语言）
const availableLocales = computed(() => {
  return locales.value;
});

// 转换为 AppSelect 需要的格式
const languageOptions = computed(() => {
  return availableLocales.value.map((locale) => ({
    code: locale.code,
    name: locale.name,
  }));
});

// 获取文章数据
const {
  data: articleData,
  pending: loading,
  refresh,
  error,
} = useFetch<Result<Article>>(`/api/articles/${props.slug}`, {
  key: "dual-" + props.slug + (props.isLeft ? "-left" : "-right"),
  query: {
    languageCode: selectedLanguage,
  },
  watch: [selectedLanguage],
});

const article = computed(() => {
  if (!articleData.value || articleData.value.c !== 200) {
    return null;
  }
  return articleData.value.d || null;
});

// 获取分类名称
const categoryName = computed(() => {
  if (!article.value?.categorySlug) return "";
  return dictionaryStore.getCategoryName(
    article.value.categorySlug,
    selectedLanguage.value
  );
});

// 获取标签名称数组
const tagNames = computed(() => {
  if (!article.value?.tagSlugs || article.value.tagSlugs.length === 0)
    return [];
  return article.value.tagSlugs.map((tagSlug) =>
    dictionaryStore.getTagName(tagSlug, selectedLanguage.value)
  );
});

const formattedDate = computed(() => {
  if (!article.value?.createdAt) return "";
  return formatDate(article.value.createdAt);
});

function syncScrollToRatio(ratio: number) {
  const pane = scrollContainerRef.value;
  if (!pane || !props.syncScroll || loading.value) return;
  const distance = pane.scrollHeight - pane.clientHeight;
  if (distance <= 0) return;
  lastRatio = Math.min(1, Math.max(0, ratio));
  pane.scrollTop = distance * lastRatio;
  syncedTop = pane.scrollTop;
}

function getScrollRatio() {
  const pane = scrollContainerRef.value;
  if (!pane || pane.scrollHeight <= pane.clientHeight) return 0;
  return Math.max(0, Math.min(1, pane.scrollTop / (pane.scrollHeight - pane.clientHeight)));
}

function handleScroll() {
  const pane = scrollContainerRef.value;
  if (!pane || loading.value || !props.syncScroll || pane.scrollHeight <= pane.clientHeight) return;
  // Ignore only our own scroll event, not the user's next movement.
  if (pane.scrollTop === syncedTop) return;
  syncedTop = null;
  lastRatio = getScrollRatio();
  props.otherPanelRef?.syncScrollToRatio(lastRatio);
}

let observer: ResizeObserver | undefined;
onMounted(() => {
  observer = new ResizeObserver(() => syncScrollToRatio(lastRatio));
  const pane = scrollContainerRef.value;
  if (pane) observer.observe(pane);
  if (pane?.firstElementChild) observer.observe(pane.firstElementChild);
});
onUnmounted(() => observer?.disconnect());

// 暴露方法供父组件调用
defineExpose({
  selectedLanguage,
  syncScrollToRatio,
  getScrollRatio,
  article,
});
</script>
