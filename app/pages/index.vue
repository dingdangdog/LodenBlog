<template>
  <div class="mx-auto max-w-7xl gap-8 px-4 py-5 md:px-6 md:py-8 lg:flex">
    <aside v-if="categories.length || tags.length" class="mb-5 shrink-0 lg:w-56">
      <div class="flex flex-wrap gap-3 lg:sticky lg:top-24 lg:block lg:max-h-[calc(100dvh-7rem)] lg:space-y-7 lg:overflow-y-auto">
        <section v-for="group in groups" :key="group.type" class="min-w-0 flex-1">
          <div class="mb-2 flex items-center justify-between gap-2">
            <h2 class="hidden font-semibold lg:block">{{ group.title }}</h2>
            <button type="button" class="ui-touch flex flex-1 items-center justify-between rounded-lg bg-surface-muted px-3 py-2 text-sm lg:hidden"
              :aria-expanded="expanded === group.type" :aria-controls="group.type"
              @click="expanded = expanded === group.type ? '' : group.type">
              {{ group.title }}<ChevronRightIcon class="h-4 w-4 shrink-0" :class="{ 'rotate-90': expanded === group.type }" />
            </button>
            <NuxtLink v-if="group.items[0]" :to="localePath('/' + group.type + '/' + group.items[0].slug)"
              class="hidden rounded-lg p-2 text-muted hover:bg-surface-muted lg:block"
              :aria-label="group.items[0].name" :title="group.items[0].name">
              <ChevronRightIcon class="size-4" />
            </NuxtLink>
          </div>
          <ul :id="group.type" class="max-h-[35dvh] overflow-y-auto lg:block" :class="{ hidden: expanded !== group.type }">
            <li v-for="item in group.items" :key="item.slug">
              <NuxtLink :to="localePath('/' + group.type + '/' + item.slug)"
                class="ui-touch flex items-center justify-between gap-2 rounded-lg px-2 py-2 text-sm hover:bg-surface-muted">
                <span v-if="'icon' in item && item.icon">{{ item.icon }}</span>
                <span v-if="item.color" class="size-2 shrink-0 rounded-full" :style="{ backgroundColor: item.color }"></span>
                <span class="min-w-0 flex-1 [overflow-wrap:anywhere]">{{ item.name }}</span>
                <span class="tabular-nums text-muted">{{ item.count }}</span>
              </NuxtLink>
            </li>
          </ul>
        </section>
      </div>
    </aside>

    <div class="min-w-0 flex-1">
      <h1 class="border-b border-border pb-3 text-xl font-semibold">{{ $t("common.articleList") }}</h1>
      <p v-if="loadError || (articlesData && articlesData.c !== 200)" role="alert" class="py-8 text-center">
        {{ $t("common.requestFailed") }}
        <button class="ui-link underline" @click="refresh()">{{ $t("common.retry") }}</button>
      </p>
      <div v-else-if="loading" role="status" class="text-center py-8 text-muted">
        <ArrowPathIcon class="w-8 h-8 mx-auto mb-2 animate-spin" />
        <p>{{ $t("common.loading") }}</p>
      </div>
      <div
        v-else-if="articles && articles.length > 0"
        class="min-w-0"
      >
        <CommonArticleCard
          v-for="article in articles"
          :key="article.id"
          :article="article"
          :category-name="
            article.categorySlug
              ? getCategoryName(article.categorySlug)
              : undefined
          "
          :tag-names="article.tagSlugs?.map((tagSlug: string) => getTagName(tagSlug)) || []"
        />
      </div>
      <div v-else class="text-center py-12 text-muted">
        <DocumentTextIcon
          class="w-12 h-12 mx-auto mb-3 text-muted"
        />
        <p class="font-medium">{{ $t("article.noArticles") }}</p>
      </div>

      <!-- 加载更多指示器 -->
      <p v-if="appendFailed" role="alert" class="py-5 text-center">
        {{ $t("common.requestFailed") }}
        <button class="ui-link underline" @click="loadArticles(currentPage + 1, true)">{{ $t("common.retry") }}</button>
      </p>
      <div v-else-if="loadingMore" class="text-center py-8 text-muted">
        <ArrowPathIcon class="w-6 h-6 mx-auto mb-2 animate-spin" />
        <p>{{ $t("common.loadMore") }}</p>
      </div>
      <div
        v-else-if="hasMore && articles.length > 0"
        ref="loadMoreTrigger"
        class="h-1"
      ></div>
    </div>
  </div>
</template>

<script setup lang="ts">
import {
  ArrowPathIcon,
  DocumentTextIcon,
  ChevronRightIcon,
} from "@heroicons/vue/24/outline";

definePageMeta({
  requiresAuth: false, // 公开页面，首页
});

const { locale, t } = useI18n();
const localePath = useLocalePath();

// 获取当前语言代码（支持 SSR）
const languageCode = computed(() => locale.value || "zh");

const dictionaryStore = useDictionaryStore();

// SSR: 使用 await useFetch 加载字典数据，确保 SSR 时也能加载
const { data: dictionariesData } = await useFetch<{
  c: number;
  d: {
    categories: Record<string, Record<string, any>>;
    tags: Record<string, Record<string, any>>;
  };
}>("/api/dictionaries");

const pageSize = 10;

const appendFailed = ref(false);
const expanded = ref("");
// SSR: 使用 await useFetch 加载第一页文章数据
const { data: articlesData, pending: loading, error: loadError, refresh } = await useFetch<{
  c: number;
  m: string;
  d: { articles: any[]; pagination: any };
}>("/api/articles", {
  query: computed(() => ({
    languageCode: languageCode.value,
    page: 1,
    pageSize,
  })),
});


// SSR: 使用 await useFetch 加载分类和标签统计数据
const { data: categoryCountsData } = await useFetch<{
  c: number;
  d: Record<string, number>;
}>("/api/categories/counts", {
  query: computed(() => ({
    languageCode: languageCode.value,
  })),
});

const { data: tagCountsData } = await useFetch<{
  c: number;
  d: Record<string, number>;
}>("/api/tags/counts", {
  query: computed(() => ({
    languageCode: languageCode.value,
  })),
});

// 处理文章数据
const allArticles = ref<any[]>([]);
const currentPage = ref(1);
const hasMore = ref(true);
const loadingMore = ref(false);

// 从 SSR 数据中提取文章列表
watchEffect(() => {
  if (
    articlesData.value &&
    articlesData.value.c === 200 &&
    articlesData.value.d
  ) {
    allArticles.value = articlesData.value.d.articles || [];
    const pagination = articlesData.value.d.pagination;
    if (pagination) {
      currentPage.value = pagination.page || 1;
      hasMore.value = pagination.page < pagination.totalPages;
    }
  }
});

const articles = computed(() => allArticles.value);

// 处理分类和标签数据
const categories = computed(() => {
  // 优先使用 SSR 加载的字典数据，否则使用 store
  const dictData =
    dictionariesData.value?.c === 200 && dictionariesData.value.d
      ? dictionariesData.value.d
      : null;

  let currentCategories: Array<{
    slug: string;
    name: string;
    icon?: string;
    color?: string;
  }> = [];

  if (dictData) {
    // 从 SSR 数据中获取分类
    const allSlugs = new Set<string>();
    Object.values(dictData.categories || {}).forEach((langCategories) => {
      if (langCategories) {
        Object.keys(langCategories).forEach((slug) => allSlugs.add(slug));
      }
    });

    currentCategories = Array.from(allSlugs).map((slug) => {
      const currentLangData = dictData.categories[languageCode.value]?.[slug];
      const defaultLangData = dictData.categories["zh"]?.[slug];
      const data = currentLangData || defaultLangData || { name: slug };

      return {
        slug,
        name: data.name || slug,
        icon: data.icon,
        color: data.color,
      };
    });
  } else {
    // 回退到使用 store
    currentCategories = dictionaryStore.getCategoriesByLanguage(
      languageCode.value
    );
  }

  const categoryCounts =
    categoryCountsData.value?.c === 200 ? categoryCountsData.value.d || {} : {};

  return currentCategories
    .map((cat) => ({
      slug: cat.slug,
      name: cat.name,
      icon: cat.icon || undefined,
      color: cat.color || undefined,
      count: categoryCounts[cat.slug] || 0,
    }))
    .filter((cat) => cat.count > 0)
    .sort((a, b) => b.count - a.count);
});

const tags = computed(() => {
  // 优先使用 SSR 加载的字典数据，否则使用 store
  const dictData =
    dictionariesData.value?.c === 200 && dictionariesData.value.d
      ? dictionariesData.value.d
      : null;

  let currentTags: Array<{ slug: string; name: string; color?: string }> = [];

  if (dictData) {
    // 从 SSR 数据中获取标签
    const allSlugs = new Set<string>();
    Object.values(dictData.tags || {}).forEach((langTags) => {
      if (langTags) {
        Object.keys(langTags).forEach((slug) => allSlugs.add(slug));
      }
    });

    currentTags = Array.from(allSlugs).map((slug) => {
      const currentLangData = dictData.tags[languageCode.value]?.[slug];
      const defaultLangData = dictData.tags["zh"]?.[slug];
      const data = currentLangData || defaultLangData || { name: slug };

      return {
        slug,
        name: data.name || slug,
        color: data.color,
      };
    });
  } else {
    // 回退到使用 store
    currentTags = dictionaryStore.getTagsByLanguage(languageCode.value);
  }

  const tagCounts =
    tagCountsData.value?.c === 200 ? tagCountsData.value.d || {} : {};

  return currentTags
    .map((tag) => ({
      slug: tag.slug,
      name: tag.name,
      color: tag.color || undefined,
      count: tagCounts[tag.slug] || 0,
    }))
    .filter((tag) => tag.count > 0)
    .sort((a, b) => b.count - a.count);
});

const groups = computed(() => [
  { type: "category", title: t("category.sidebar.title"), items: categories.value },
  { type: "tag", title: t("tag.sidebar.title"), items: tags.value },
].filter(group => group.items.length));

watch(languageCode, () => { appendFailed.value = false; });

// 客户端加载更多文章（用于无限滚动）
const loadArticles = async (page: number, append: boolean = false) => {
  if (loadingMore.value || loading.value) return;

  const language = languageCode.value;
  appendFailed.value = false;
  loadingMore.value = true;

  try {
    const result = await $fetch<{
      c: number;
      m: string;
      d: { articles: any[]; pagination: any };
    }>("/api/articles", {
      query: {
        languageCode: languageCode.value,
        page,
        pageSize,
      },
    });

    if (language !== languageCode.value) return;
    if (result.c === 200 && result.d) {
      if (append) {
        allArticles.value.push(...result.d.articles);
      } else {
        allArticles.value = result.d.articles;
      }

      const pagination = result.d.pagination;
      hasMore.value = pagination.page < pagination.totalPages;
      currentPage.value = pagination.page;
    } else appendFailed.value = true;
  } catch (error) {
    if (language === languageCode.value) appendFailed.value = true;
  } finally {
    loadingMore.value = false;
    // 数据加载完成后，重新设置 observer
    if (hasMore.value && articles.value.length > 0) {
      nextTick(() => {
        if (loadMoreTrigger.value && observer) {
          observer.disconnect();
          observer.observe(loadMoreTrigger.value);
        }
      });
    }
  }
};

// 无限滚动：使用 Intersection Observer（仅在客户端）
const loadMoreTrigger = ref<HTMLElement | null>(null);
let observer: IntersectionObserver | null = null;

// 设置无限滚动 observer
const setupInfiniteScroll = () => {
  if (process.server) return;

  // 先断开旧的 observer
  if (observer) {
    observer.disconnect();
  }

  // 创建新的 observer
  observer = new IntersectionObserver(
    (entries) => {
      if (
        entries[0]?.isIntersecting &&
        hasMore.value &&
        !appendFailed.value &&
        !loadingMore.value &&
        !loading.value
      ) {
        loadArticles(currentPage.value + 1, true);
      }
    },
    {
      rootMargin: "100px",
    }
  );

  // 在下一个 tick 观察 trigger 元素
  nextTick(() => {
    if (loadMoreTrigger.value && hasMore.value && articles.value.length > 0) {
      observer?.observe(loadMoreTrigger.value);
    }
  });
};

onMounted(() => {
  // 设置无限滚动（仅在客户端）
  setupInfiniteScroll();
});

onUnmounted(() => {
  if (observer) {
    observer.disconnect();
  }
});

// 监听数据变化，重新设置 observer
watch([hasMore, () => articles.value.length], () => {
  if (process.client && hasMore.value && articles.value.length > 0) {
    nextTick(() => {
      if (loadMoreTrigger.value && observer) {
        observer.disconnect();
        observer.observe(loadMoreTrigger.value);
      }
    });
  }
});

// 获取分类名称
const getCategoryName = (categorySlug: string) => {
  const currentLang = languageCode.value;
  return dictionaryStore.getCategoryName(categorySlug, currentLang);
};

// 获取标签名称
const getTagName = (tagSlug: string) => {
  const currentLang = languageCode.value;
  return dictionaryStore.getTagName(tagSlug, currentLang);
};

</script>
