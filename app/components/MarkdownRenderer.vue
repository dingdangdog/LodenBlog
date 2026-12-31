<template>
  <!-- 渲染前显示原始 markdown 文本和渲染中提示 -->
  <div v-if="loading" class="markdown-preview-placeholder">
    <div class="text-center mb-4">
      <div class="inline-flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400">
        <ArrowPathIcon class="animate-spin h-4 w-4" />
        <span>{{ $t("common.rendering") }}</span>
      </div>
    </div>
    <pre v-show="false" class="markdown-raw-text">{{ content || "" }}</pre>
  </div>

  <!-- 渲染完成后显示 markdown 渲染结果 -->
  <div v-else ref="previewContainerRef" class="relative">
    <aside v-if="shouldShowCatalog" class="catalog-rail hidden xl:block"
      :aria-label="$t('article.toc')">
      <div
        class="catalog-panel sticky top-24 border-l border-border text-foreground">
        <div class="px-4 py-3 border-b border-border text-sm font-semibold">
          {{ $t("article.toc") }}
        </div>
        <div v-catalog-keys class="catalog-scroll-area overflow-y-auto" @keydown="onCatalogKey">
          <MdCatalog :editorId="id" :scrollElement="scrollElement" :theme="editorTheme"
            :offset-top="96" :on-click="goToHeading" />
        </div>
      </div>
    </aside>

    <!-- 移动端目录按钮 -->
    <div v-if="shouldShowCatalog" class="catalog-toolbar sticky z-30 mb-4 bg-background py-1 xl:hidden">
      <button type="button" aria-haspopup="dialog" :aria-expanded="isMobileCatalogOpen"
        class="ui-touch inline-flex items-center gap-2 rounded-lg border border-border bg-surface text-foreground px-3 py-2 hover:bg-surface-muted"
        @click="isMobileCatalogOpen = true" :aria-label="$t('article.openToc')">
        <Bars3Icon class="w-5 h-5" />
        <span class="text-sm font-medium">{{ $t("article.toc") }}</span>
      </button>
    </div>

    <!-- 移动端目录抽屉 -->
    <CommonModal v-if="shouldShowCatalog && isMobileCatalogOpen" class="toc-dialog"
      :label="$t('article.toc')" backdrop-dismiss @dismiss="closeMobileCatalog">
      <aside
        class="absolute right-0 top-0 h-full w-[86vw] max-w-sm bg-surface text-foreground border-l border-border shadow-2xl flex flex-col">
        <div class="px-4 py-3 border-b border-border flex items-center justify-between">
          <span class="text-sm font-semibold">{{ $t("article.toc") }}</span>
          <button type="button"
            class="p-1 rounded-md text-muted hover:text-foreground hover:bg-surface-muted transition-colors"
            @click="closeMobileCatalog" :aria-label="$t('article.closeToc')">
            <XMarkIcon class="w-5 h-5" />
          </button>
        </div>
        <div v-catalog-keys class="flex-1 overflow-y-auto px-2 py-2" @keydown="onCatalogKey">
          <MdCatalog :editorId="id" :scrollElement="scrollElement" :theme="editorTheme"
            :offset-top="96" :on-click="goToHeading" />
        </div>
      </aside>
    </CommonModal>

    <MdPreview :id="id" :modelValue="previewContent" preview-theme="github" code-theme="github" :theme="editorTheme"
      @onRemount="handlePreviewRemount" />
  </div>
</template>

<script setup lang="ts">
import { MdPreview, MdCatalog } from "md-editor-v3";
import { useThemeStore } from "~/stores/theme";
import { ArrowPathIcon, Bars3Icon, XMarkIcon } from "@heroicons/vue/24/outline";
import {
  ARTICLE_ADS_CLASS,
  ARTICLE_ADS_PLACEHOLDER_HTML,
} from "~/composables/useArticleAds";

import "md-editor-v3/lib/preview.css";
import "~/assets/css/fix-md-preview.css";

const { t: $t } = useI18n();

const props = withDefaults(
  defineProps<{
    content?: string | null;
    showCatalog?: boolean;
    /** 开启时会在正文中插入 .article-ads 占位并渲染广告（需配置 runtimeConfig.public.adsClient/adsSlot） */
    enableInArticleAds?: boolean;
  }>(),
  {
    showCatalog: false,
    enableInArticleAds: false,
  },
);

const loading = ref(true);
const themeStore = useThemeStore();
const editorTheme = computed(() => (themeStore.isDark ? "dark" : "light"));

const id = "preview-" + useId();
const scrollElement = ref<HTMLElement>();
const isMobileCatalogOpen = ref(false);
const previewContainerRef = ref<HTMLElement | null>(null);

/** 若启用文内广告且正文中尚无占位，则注入一个 .article-ads 占位（在 <!-- more --> 后或第 2 段后） */
function injectArticleAdsPlaceholder(raw: string): string {
  if (!raw || raw.includes(ARTICLE_ADS_CLASS)) return raw;
  const placeholder = `\n\n${ARTICLE_ADS_PLACEHOLDER_HTML}\n\n`;
  if (raw.includes("<!-- more -->")) {
    return raw.replace(/(\s*<!--\s*more\s*-->)\s*/i, `$1${placeholder}`);
  }
  const blocks = raw.split(/\n\n+/);
  if (blocks.length <= 2) return raw + placeholder;
  blocks.splice(2, 0, ARTICLE_ADS_PLACEHOLDER_HTML);
  return blocks.join("\n\n");
}

const previewContent = computed(() => {
  const raw = props.content || "";
  if (props.enableInArticleAds) {
    return injectArticleAdsPlaceholder(raw);
  }
  return raw;
});

const hasHeadings = computed(() => {
  const markdown = props.content || "";
  return (
    /^#{1,6}\s+.+$/m.test(markdown) || /^.+\n(?:=+|-+)\s*$/m.test(markdown)
  );
});

const shouldShowCatalog = computed(() => {
  return !!props.showCatalog && hasHeadings.value;
});

const closeMobileCatalog = () => {
  isMobileCatalogOpen.value = false;
};

// MdCatalog renders nested divs and stops click propagation on each entry.
const catalogObservers = new WeakMap<HTMLElement, MutationObserver>();
const vCatalogKeys = {
  mounted(container: HTMLElement) {
    const enhance = () => {
      container.querySelectorAll<HTMLElement>(".md-editor-catalog-link > span").forEach(label => {
        label.tabIndex = 0;
        label.setAttribute("role", "button");
      });
    };
    enhance();
    const observer = new MutationObserver(enhance);
    observer.observe(container, { childList: true, subtree: true });
    catalogObservers.set(container, observer);
  },
  unmounted(container: HTMLElement) {
    catalogObservers.get(container)?.disconnect();
    catalogObservers.delete(container);
  },
};

function onCatalogKey(event: KeyboardEvent) {
  if (event.key !== "Enter" && event.key !== " ") return;
  const label = event.target as HTMLElement;
  if (!label.matches(".md-editor-catalog-link > span")) return;
  event.preventDefault();
  label.click();
}

async function goToHeading(event: MouseEvent, item: { index: number }) {
  const headings = previewContainerRef.value?.querySelectorAll<HTMLElement>(
    ".md-editor-preview :is(h1,h2,h3,h4,h5,h6)",
  );
  // Catalog indexes are one-based. Scope the lookup to this preview, even for duplicate titles.
  const heading = headings?.[item.index - 1];
  if (!heading) return;
  event.preventDefault();
  closeMobileCatalog();
  await nextTick();
  heading.tabIndex = -1;
  heading.focus({ preventScroll: true });
  heading.scrollIntoView({
    block: "start",
    behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
  });
}

const { scheduleRender, observeAndRender, isEnabled: adsEnabled } =
  useArticleAds();

let stopAdsObserver: (() => void) | undefined;

function stopArticleAdsObserver() {
  stopAdsObserver?.();
  stopAdsObserver = undefined;
}

function canRenderArticleAds() {
  return process.client && props.enableInArticleAds && adsEnabled.value;
}

function startArticleAdsObserver() {
  stopArticleAdsObserver();
  if (!canRenderArticleAds() || !previewContainerRef.value) return;
  stopAdsObserver = observeAndRender(previewContainerRef);
}

function runArticleAds() {
  if (!canRenderArticleAds()) return;
  scheduleRender(previewContainerRef);
}

/** MdPreview 把 HTML 挂进 DOM 之后再灌广告，对应 Vanblog 在页面变化后调用 show_ads */
function handlePreviewRemount() {
  runArticleAds();
}

onMounted(() => {
  scrollElement.value = document.documentElement;
  // 使用 nextTick 确保在下一个渲染周期完成后再隐藏加载状态
  nextTick(() => {
    loading.value = false;
  });
});

watch(
  () =>
    [
      props.content,
      props.enableInArticleAds,
      loading.value,
      adsEnabled.value,
    ] as const,
  () => {
    if (loading.value) {
      stopArticleAdsObserver();
      return;
    }
    startArticleAdsObserver();
    runArticleAds();
  },
  { flush: "post" },
);

watch(
  () => shouldShowCatalog.value,
  (visible) => {
    if (!visible) {
      isMobileCatalogOpen.value = false;
    }
  },
);

onMounted(() => {
  const wide = window.matchMedia("(min-width: 1280px)");
  const closeOnWide = () => { if (wide.matches) closeMobileCatalog(); };
  wide.addEventListener("change", closeOnWide);
  onUnmounted(() => wide.removeEventListener("change", closeOnWide));
});

onBeforeUnmount(stopArticleAdsObserver);
</script>

<style scoped>
/* 强制覆盖 md-editor 的背景颜色 */
.md-editor {
  background-color: transparent !important;
}

/* Markdown 原始文本样式 */
.markdown-preview-placeholder {
  padding: 1rem;
}

.markdown-raw-text {
  font-family:
    "Monaco", "Menlo", "Ubuntu Mono", "Consolas", "source-code-pro", monospace;
  font-size: 0.875rem;
  line-height: 1.6;
  color: #374151;
  background-color: #f9fafb;
  padding: 1rem;
  border-radius: 0.5rem;
  border: 1px solid #e5e7eb;
  overflow-x: auto;
  white-space: pre-wrap;
  word-wrap: break-word;
}

.catalog-toolbar {
  top: var(--ui-header-height);
  transition: top .3s ease-in-out;
}
:global(body:has(.site-header.-translate-y-full) .catalog-toolbar) {
  top: 0;
}

.catalog-rail {
  position: absolute;
  inset-block: 0;
  left: calc(100% + 2rem);
  width: 14rem;
}
:global(.ui-modal.toc-dialog[open]) {
  padding: 0;
  justify-content: flex-end;
  align-items: stretch;
}
:deep(.md-editor-preview-wrapper) { padding: 0; }
:deep(.md-editor-preview) {
  color: rgb(var(--color-foreground));
  font-size: 1.125rem;
  line-height: 1.85;
  overflow-wrap: anywhere;
}
:deep(.md-editor-preview p), :deep(.md-editor-preview li) {
  font-size: inherit;
  line-height: inherit;
  color: inherit;
}
:deep(.md-editor-preview :is(h1,h2,h3,h4,h5,h6)) {
  color: inherit;
  scroll-margin-top: calc(var(--ui-header-height) + 4.5rem);
}
:deep(.md-editor-preview a) { color: var(--ui-link); text-decoration: underline; text-underline-offset: .2em; }
:deep(.md-editor-preview table), :deep(.md-editor-preview pre) {
  max-width: 100%;
  overflow-x: auto;
}
:deep(.md-editor-preview table) { display: block; }
@media (max-width: 799px) {
  :deep(.md-editor-preview) { font-size: 1.0625rem; line-height: 1.8; }
}
.catalog-panel {
  max-height: calc(100vh - 7rem);
}

.catalog-scroll-area {
  max-height: calc(100vh - 10rem);
}

:deep(.md-editor-catalog) {
  color: inherit;
  background-color: transparent;
  font-size: 0.875rem;
  padding: 0.5rem 0.75rem 0.75rem;
}

:deep(.md-editor-catalog-link) {
  border-radius: 0.375rem;
  transition:
    background-color 0.2s ease,
    color 0.2s ease;
}

:deep(.md-editor-catalog-link:hover) {
  background-color: var(--md-bk-color-outstand);
}

:deep(.md-editor-catalog-link > span) {
  display: block;
  padding-block: .375rem;
  overflow-wrap: anywhere;
  color: inherit;
}

:deep(.md-editor-catalog-active > span) {
  font-weight: 600;
}

:deep(.md-editor-catalog-indicator) {
  background-color: rgb(var(--color-primary-600) / 1);
}

.dark .markdown-raw-text {
  color: #d1d5db;
  background-color: #1f2937;
  border-color: #374151;
}
</style>
