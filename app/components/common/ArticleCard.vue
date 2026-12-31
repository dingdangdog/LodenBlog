<template>
  <article class="article-row relative isolate flex min-w-0 items-start gap-4 border-b border-border py-5 md:gap-6 md:py-6">
    <div class="min-w-0 flex-1 space-y-2.5 [overflow-wrap:anywhere]">
      <h2 class="text-lg font-semibold leading-snug md:text-[1.375rem]">
        <NuxtLink :to="articlePath" class="article-title text-foreground hover:underline underline-offset-4">
          <CommonArticleAccessBadge :access-type="article.accessType" class="mr-2 align-middle" />
          {{ article.title }}
        </NuxtLink>
      </h2>
      <p v-if="article.excerpt" class="line-clamp-2 text-sm leading-relaxed text-muted md:text-base">
        {{ article.excerpt }}
      </p>
      <div class="flex flex-wrap items-center gap-x-3 gap-y-2 text-[.8125rem] text-muted">
        <CommonArticleAuthor v-if="article.author" :author="article.author" />
        <span>{{ formatDate(article.publishedAt || article.createdAt) }}</span>
        <span v-if="article.viewCount && article.viewCount > 0">{{ article.viewCount }} {{ $t("article.viewsCount") }}</span>
        <NuxtLink v-if="article.categorySlug && categoryName" :to="localePath('/category/' + article.categorySlug)"
          class="ui-link font-medium">{{ categoryName }}</NuxtLink>
        <NuxtLink v-for="(tagName, index) in tagNames" :key="article.tagSlugs?.[index]"
          :to="localePath('/tag/' + article.tagSlugs?.[index])" class="hover:underline underline-offset-4">#{{ tagName }}</NuxtLink>
      </div>
    </div>
    <img v-if="article.featuredImage" :src="article.featuredImage" alt=""
      class="h-[72px] w-24 shrink-0 rounded-lg object-cover md:h-[104px] md:w-[168px]" />
  </article>
</template>

<script setup lang="ts">
import { formatDate } from "~/utils/common";

interface ArticleAuthor {
  id: string;
  name: string;
  avatar?: string;
  username: string;
  creatorKey?: string;
}

interface Article {
  id: string;
  title: string;
  slug: string;
  excerpt?: string;
  featuredImage?: string;
  publishedAt?: string | null;
  createdAt: string;
  viewCount?: number;
  categorySlug?: string | null;
  tagSlugs?: string[];
  accessType?: string;
  author?: ArticleAuthor | null;
}

interface Props {
  article: Article;
  categoryName?: string;
  tagNames?: string[];
}

const props = defineProps<Props>();

const localePath = useLocalePath();

const articlePath = computed(() => {
  return localePath(`/post/${props.article.slug}`);
});
</script>

<style scoped>
.article-title::after { content: ""; position: absolute; inset: 0; }
.article-row :deep(a:not(.article-title)) { position: relative; z-index: 1; padding-block: 3px; }
.article-title:is(:hover,:focus-visible) { color: var(--ui-link); }
@media (max-width: 379px) {
  .article-row { flex-direction: column; }
  .article-row > img { width: 100%; height: 8rem; }
}
</style>
