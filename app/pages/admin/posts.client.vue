<template>
  <div class="posts-workspace min-w-0 space-y-4">
    <!-- 消息提示 -->
    <div v-if="message.text" role="status" class="mx-6 p-3 rounded-lg text-sm" :class="messageClass">
      {{ message.text }}
    </div>

    <header class="flex flex-wrap items-center justify-between gap-3">
      <h1 class="text-xl font-semibold">{{ $t("admin.posts.title") }}
        <span v-if="!listLoading && !listError" class="ml-1 text-sm font-normal tabular-nums text-muted">{{ pagination.total }}</span>
      </h1>
      <div class="post-tools flex flex-wrap items-center gap-2">
        <button @click="showAiGenerationLogsModal = true" class="text-muted hover:underline">
          <ClockIcon />{{ $t("admin.posts.actions.aiGenerationLogs") }}
        </button>
        <button @click="showGenerateArticleModal = true" class="border border-border bg-surface hover:bg-surface-muted">
          <SparklesIcon />{{ $t("admin.posts.actions.generateWithAI") }}
        </button>
        <button @click="startCreate" class="bg-primary-600 text-white hover:bg-primary-700">
          <PlusIcon />{{ $t("admin.posts.actions.create") }}
        </button>
      </div>
    </header>

    <section :aria-label="$t('admin.posts.filters.apply')" class="space-y-3 rounded-xl border border-border bg-surface p-3 md:p-4">
      <div class="flex flex-wrap items-end gap-2">
        <label class="min-w-0 flex-[1_1_15rem] text-sm font-medium">
          {{ $t("common.search") }}
          <input v-model="filters.search" type="search" :placeholder="$t('admin.posts.searchPlaceholder')"
            class="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 font-normal"
            @keyup.enter="!$event.isComposing && loadArticles(1, false)" />
        </label>
        <div class="post-tools flex flex-wrap gap-2">
          <button type="button" class="border border-border hover:bg-surface-muted" @click="loadArticles(1, false)">
            {{ $t("admin.posts.filters.apply") }}
          </button>
          <button type="button" class="text-muted hover:bg-surface-muted" @click="loadArticles(1, false)" :disabled="listLoading">
            <ArrowPathIcon :class="{ 'animate-spin': listLoading }" />{{ $t("common.refresh") }}
          </button>
        </div>
      </div>
      <div v-if="parsedSearchKeywords.length > 1" class="flex flex-wrap gap-1 text-xs text-muted">
        <span v-for="word in parsedSearchKeywords" :key="word" class="rounded bg-surface-muted px-2 py-1 break-all">{{ word }}</span>
      </div>
      <div class="post-filters">
        <div v-for="field in filterFields" :key="field.key" class="flex min-w-0 flex-col justify-end gap-1">
          <span class="text-[.8125rem] text-muted">{{ field.label }}</span>
          <AppSelect v-model="filters[field.key]" :label="field.label" :options="field.options"
            :placeholder="field.options[0]?.label || field.label" />
        </div>
      </div>
    </section>

    <div class="post-list rounded-xl border border-border bg-surface" :aria-busy="listLoading || dictionaryStore.loading">
      <div>
        <div v-if="listLoading || dictionaryStore.loading" role="status" class="space-y-4 p-4">
          <span class="sr-only">{{ $t("common.loading") }}</span>
          <div v-for="i in 3" :key="i" class="flex gap-3" aria-hidden="true">
            <div class="ui-skeleton size-14"></div>
            <div class="flex-1 space-y-3"><div class="ui-skeleton h-5 w-2/3"></div><div class="ui-skeleton h-3 w-1/3"></div></div>
          </div>
        </div>
        <div v-else-if="listError" role="alert" class="py-6 text-center text-sm">
          {{ $t("common.requestFailed") }}
          <button class="ui-link underline" @click="loadArticles(1, false)">{{ $t("common.retry") }}</button>
        </div>

        <!-- 空状态 -->
        <div v-else-if="!articles.length" class="p-6 sm:p-8 text-center text-sm text-muted">
          <DocumentTextIcon class="w-12 h-12 sm:w-16 sm:h-16 mx-auto mb-3 text-muted" />
          <p class="font-medium mb-1">
            {{ filtered ? $t("common.noMatches") : $t("admin.posts.actions.noArticles") }}
          </p>
          <p v-if="!filtered" class="text-xs">{{ $t("admin.posts.actions.createHint") }}</p>
        </div>

        <!-- 文章列表：响应式卡片，手机端纵向堆叠、触控友好 -->
        <div v-else class="divide-y divide-border">
          <article v-for="article in articles" :key="article.id" class="post-row relative isolate flex flex-wrap items-center gap-3 p-3 sm:p-4">
            <div class="flex gap-3 flex-[1_1_21rem] min-w-0">
              <div v-if="article.featuredImage"
                class="flex-shrink-0 w-14 h-14 rounded-lg overflow-hidden bg-surface-muted">
                <img :src="article.featuredImage" :alt="article.title" class="w-full h-full object-cover" />
              </div>
              <div v-else
                class="flex-shrink-0 w-14 h-14 rounded-lg bg-surface-muted flex items-center justify-center">
                <DocumentTextIcon class="w-7 h-7 sm:w-12 sm:h-12 text-gray-400" />
              </div>

              <!-- 文章信息 -->
              <div class="flex-1 min-w-0 flex flex-col gap-1">
                <div class="flex items-start justify-between gap-2">
                  <h3 class="min-w-0 text-base font-semibold">
                    <a :href="getArticleUrl(article)" target="_blank" rel="noopener"
                      :title="$t('common.newWindow')" class="row-preview hover:underline underline-offset-4">
                      <span class="line-clamp-2 [overflow-wrap:anywhere]">{{ article.title }}</span>
                      <span class="sr-only">{{ $t("common.newWindow") }}</span>
                    </a>
                  </h3>
                </div>
                <!-- 状态、分类、日期等：手机端单行可换行 -->
                <div class="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                  <span class="px-2 py-0.5 rounded text-xs font-medium" :class="getStatusClass(article)">
                    {{ formatStatus(article) }}
                  </span>
                  <span v-if="article.categorySlug"
                    class="px-2 py-0.5 rounded text-xs font-medium bg-surface-muted text-foreground">
                    {{ getCategoryName(article) }}
                  </span>
                  <span v-for="tagSlug in (article.tagSlugs || []).slice(0, 3)" :key="tagSlug"
                    class="px-2 py-0.5 rounded text-xs font-medium bg-surface-muted text-muted">
                    {{ getTagName(tagSlug, article.languageCode || "") }}
                  </span>
                  <span v-if="(article.tagSlugs?.length || 0) > 3" class="text-xs text-muted">+{{
                    (article.tagSlugs?.length || 0) - 3 }}</span>
                  <span v-if="article.viewCount !== undefined"
                    class="px-2 py-0.5 rounded text-xs font-medium text-muted flex items-center gap-1">
                    <EyeIcon class="w-3 h-3" />
                    {{ article.viewCount }}
                  </span>
                  <span v-if="article.bookmarkCount !== undefined"
                    class="px-2 py-0.5 rounded text-xs font-medium text-muted flex items-center gap-1">
                    <BookmarkIcon class="w-3 h-3" />
                    {{ article.bookmarkCount }}
                  </span>
                  <span v-if="(article.pinOrder ?? 0) > 0"
                    class="px-2 py-0.5 rounded text-xs font-medium bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 flex items-center gap-1">
                    <ArrowUpCircleIcon class="w-3 h-3" />
                    {{ $t("admin.posts.status.pinned") }}
                  </span>
                  <span class="text-xs text-muted">
                    {{ formatDate(article.updatedAt) }}
                  </span>
                </div>
                <!-- 已具备语言：桌面显示，手机端折叠或隐藏以省空间 -->
                <div v-if="
                  article.availableLanguages &&
                  article.availableLanguages.length > 0
                " class="hidden sm:flex items-center gap-1.5 flex-wrap mt-0.5">
                  <span class="text-xs text-muted">
                    {{ $t("admin.posts.availableLanguages") }}:
                  </span>
                  <span v-for="langCode in article.availableLanguages" :key="langCode"
                    class="px-2 py-0.5 rounded text-xs font-medium bg-surface-muted text-foreground"
                    :title="getLanguageName(langCode)">
                    {{ getLanguageDisplayName(langCode) }}
                  </span>
                </div>
                <p v-if="article.slug" class="text-xs text-muted mt-0.5 truncate hidden sm:block">
                  Slug: {{ article.slug }}
                </p>
              </div>
            </div>

            <div class="row-actions">
              <button type="button" @click="editArticle(article.id)"
                :aria-label="$t('admin.posts.actions.edit')">
                <PencilSquareIcon class="size-4 shrink-0" />
                <span>{{ $t("admin.posts.actions.edit") }}</span>
              </button>
              <button v-if="!article.isPublished" type="button" @click="handlePublish(article)"
                :disabled="publishingArticles.has(article.id)"
                :aria-label="$t('admin.posts.actions.publish')">
                <ArrowUpTrayIcon v-if="!publishingArticles.has(article.id)" class="size-4 shrink-0" />
                <ArrowPathIcon v-else class="size-4 shrink-0 animate-spin" />
                <span>{{ $t("admin.posts.actions.publish") }}</span>
              </button>
              <button type="button" @click="handleTranslate(article)"
                :aria-label="$t('admin.posts.actions.translate')">
                <LanguageIcon v-if="!translatingArticles.has(article.id)" class="size-4 shrink-0" />
                <ArrowPathIcon v-else class="size-4 shrink-0 animate-spin" />
                <span>{{ $t("admin.posts.actions.translate") }}</span>
              </button>
              <button type="button" class="more-toggle" :aria-expanded="expandedRow === article.id"
                @click="expandedRow = expandedRow === article.id ? null : article.id">
                {{ $t("common.moreActions") }} {{ expandedRow === article.id ? "−" : "+" }}
              </button>
              <div class="secondary-actions" :class="{ expanded: expandedRow === article.id }">
                <button type="button" @click="handlePin(article)"
                  :disabled="pinningArticles.has(article.id)"
                  :aria-label="$t('admin.posts.actions.pin')">
                  <ArrowUpCircleIcon v-if="!pinningArticles.has(article.id)" class="size-4 shrink-0" />
                  <ArrowPathIcon v-else class="size-4 shrink-0 animate-spin" />
                  <span>{{ $t("admin.posts.actions.pin") }}</span>
                </button>
                <button v-if="(article.pinOrder ?? 0) > 0" type="button" @click="handleUnpin(article)"
                  :disabled="pinningArticles.has(article.id)"
                  :aria-label="$t('admin.posts.actions.unpin')">
                  <ArrowDownCircleIcon class="size-4 shrink-0" />
                  <span>{{ $t("admin.posts.actions.unpin") }}</span>
                </button>
                <button type="button" @click="openCommentsModal(article)"
                  :aria-label="$t('admin.posts.actions.comments')">
                  <ChatBubbleLeftIcon class="size-4 shrink-0" />
                  <span>{{ $t("admin.posts.actions.comments") }}</span>
                </button>
                <button type="button" @click="handleVisitAnalysis(article)"
                  :aria-label="$t('admin.posts.actions.visitAnalysis')">
                  <ChartBarIcon class="size-4 shrink-0" />
                  <span>{{ $t("admin.posts.actions.visitAnalysis") }}</span>
                </button>
                <button type="button" @click="handleDelete(article)"
                  :disabled="deletingArticles.has(article.id)"
                  :aria-label="$t('admin.posts.actions.delete')">
                  <TrashIcon v-if="!deletingArticles.has(article.id)" class="size-4 shrink-0" />
                  <ArrowPathIcon v-else class="size-4 shrink-0 animate-spin" />
                  <span>{{ $t("admin.posts.actions.delete") }}</span>
                </button>
              </div>
            </div>
          </article>
        </div>

        <!-- 加载更多指示器 -->
        <p v-if="appendError" role="alert" class="py-4 text-center text-sm">
          {{ $t("common.requestFailed") }}
          <button class="ui-link underline" @click="loadArticles(pagination.page + 1, true)">{{ $t("common.retry") }}</button>
        </p>
        <div v-else-if="loadingMore" class="p-8 text-center text-sm text-gray-500">
          <ArrowPathIcon class="w-6 h-6 mx-auto mb-2 animate-spin" />
          <p>
            {{ $t("common.loadMore") }}
          </p>
        </div>
        <div v-else-if="!listError && !listLoading && hasMore && articles.length > 0" ref="loadMoreTrigger" class="h-1"></div>
      </div>
    </div>

      <!-- 删除确认对话框 -->
      <CommonModal v-if="deleteDialog.show" :label="$t('admin.posts.deleteDialog.title')" backdrop-dismiss @dismiss="deleteDialog.show = false">
        <div class="bg-surface text-foreground border border-border rounded-lg shadow-xl p-6 w-full max-w-md"
          @click.stop>
          <div class="flex items-center justify-between mb-4">
            <h3 class="text-lg font-semibold text-foreground">
              {{ $t("admin.posts.deleteDialog.title") }}
            </h3>
            <button type="button" :aria-label="$t('common.toClose')" @click="deleteDialog.show = false" class="text-muted hover:text-foreground">
              <XMarkIcon class="w-5 h-5" />
            </button>
          </div>
          <p v-if="message.type === 'error' && message.text" role="alert" class="my-2 text-sm text-red-700 dark:text-red-300">{{ message.text }}</p>
          <div class="space-y-4">
            <div class="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4">
              <div class="flex items-start gap-3">
                <ExclamationTriangleIcon class="w-5 h-5 text-red-600 dark:text-red-400 flex-shrink-0 mt-0.5" />
                <div class="flex-1">
                  <p class="text-sm font-medium text-red-800 dark:text-red-300 mb-2">
                    {{ $t("admin.posts.deleteDialog.warning") }}
                  </p>
                  <p class="text-xs text-red-700 dark:text-red-400">
                    {{ $t("admin.posts.deleteDialog.warningText") }}
                  </p>
                </div>
              </div>
            </div>
            <div>
              <p class="text-sm text-muted">
                {{ $t("admin.posts.deleteDialog.articleTitle")
                }}<span class="font-medium">{{ deleteDialog.articleTitle }}</span>
              </p>
            </div>
            <div class="flex justify-end gap-2">
              <button type="button" @click="deleteDialog.show = false"
                class="px-4 py-2 rounded-lg border border-border text-foreground hover:bg-surface-muted transition-colors text-sm font-medium">
                {{ $t("admin.posts.deleteDialog.cancel") }}
              </button>
              <button type="button" @click="confirmDelete" :disabled="deletingArticles.has(deleteDialog.articleId)"
                class="px-4 py-2 rounded-lg bg-red-600 text-white hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-sm font-medium flex items-center gap-2">
                <ArrowPathIcon v-if="deletingArticles.has(deleteDialog.articleId)" class="w-4 h-4 animate-spin" />
                {{
                  deletingArticles.has(deleteDialog.articleId)
                    ? $t("admin.posts.deleteDialog.deleting")
                    : $t("admin.posts.deleteDialog.confirm")
                }}
              </button>
            </div>
          </div>
        </div>
      </CommonModal>

      <!-- 翻译确认对话框 -->
      <CommonModal v-if="translateDialog.show" :label="$t('admin.posts.translateDialog.title')" @dismiss="translateDialog.show = false">
        <div class="bg-surface text-foreground border border-border rounded-lg shadow-xl p-6 w-full max-w-lg"
          @click.stop>
          <div class="flex items-center justify-between mb-4">
            <h3 class="text-lg font-semibold text-foreground">
              {{ $t("admin.posts.translateDialog.title") }}
            </h3>
            <button type="button" :aria-label="$t('common.toClose')" @click="translateDialog.show = false" class="text-muted hover:text-foreground">
              <XMarkIcon class="w-5 h-5" />
            </button>
          </div>
          <p v-if="message.type === 'error' && message.text" role="alert" class="my-2 text-sm text-red-700 dark:text-red-300">{{ message.text }}</p>
          <div class="space-y-4">
            <div
              class="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-4">
              <div class="flex items-start gap-3">
                <ExclamationTriangleIcon class="w-5 h-5 text-yellow-600 dark:text-yellow-400 flex-shrink-0 mt-0.5" />
                <div class="flex-1">
                  <p class="text-sm font-medium text-yellow-800 dark:text-yellow-300 mb-2">
                    {{ $t("admin.posts.translateDialog.important") }}
                  </p>
                  <ul class="text-xs text-yellow-700 dark:text-yellow-400 space-y-1 list-disc list-inside">
                    <li>{{ $t("admin.posts.translateDialog.hint1") }}</li>
                    <li>{{ $t("admin.posts.translateDialog.hint2") }}</li>
                    <li>{{ $t("admin.posts.translateDialog.hint3") }}</li>
                  </ul>
                </div>
              </div>
            </div>
            <div>
              <p class="text-sm text-muted mb-4">
                {{ $t("admin.posts.translateDialog.articleTitle")
                }}<span class="font-medium">{{
                  translateDialog.articleTitle
                  }}</span>
              </p>

              <!-- 源语言选择 -->
              <div class="mb-4">
                <label class="block text-sm font-medium text-muted mb-2">
                  {{ $t("admin.posts.translateDialog.sourceLanguage") }}
                  <span class="text-red-500">*</span>
                </label>
                <AppSelect v-model="translateDialog.sourceLanguageCode"
                  :options="translateDialog.availableSourceLanguages" :placeholder="$t('admin.posts.translateDialog.selectSourceLanguage')
                    " />
                <p class="mt-1 text-xs text-muted">
                  {{ $t("admin.posts.translateDialog.sourceLanguageHint") }}
                </p>
              </div>

              <!-- 目标语言选择 -->
              <div>
                <div class="flex items-center justify-between mb-2">
                  <label class="block text-sm font-medium text-muted">
                    {{ $t("admin.posts.translateDialog.targetLanguages") }}
                    <span class="text-red-500">*</span>
                  </label>
                  <div class="flex gap-2">
                    <button type="button" @click="
                      translateDialog.targetLanguageCodes =
                      translateDialog.availableTargetLanguages.map(
                        (l) => l.code
                      )
                      " class="text-xs text-primary-600 hover:underline">
                      {{ $t("admin.posts.translateDialog.selectAll") }}
                    </button>
                    <span class="text-xs text-gray-400">|</span>
                    <button type="button" @click="translateDialog.targetLanguageCodes = []"
                      class="text-xs text-primary-600 hover:underline">
                      {{ $t("admin.posts.translateDialog.deselectAll") }}
                    </button>
                  </div>
                </div>
                <div class="w-full max-h-48 overflow-y-auto border border-border rounded-lg bg-surface p-2 space-y-1">
                  <label v-for="lang in translateDialog.availableTargetLanguages" :key="lang.code"
                    class="flex items-center gap-2 px-2 py-1.5 rounded hover:bg-surface-muted cursor-pointer">
                    <input type="checkbox" :value="lang.code" v-model="translateDialog.targetLanguageCodes"
                      class="w-4 h-4 text-primary-600 border-border rounded focus:ring-primary-500" />
                    <span class="text-sm text-foreground">
                      {{ lang.nativeName || lang.name }} ({{ lang.code }})
                    </span>
                  </label>
                  <p v-if="translateDialog.availableTargetLanguages.length === 0" class="text-xs text-muted px-2 py-1">
                    {{ $t("admin.posts.translateDialog.noTargetLanguages") }}
                  </p>
                </div>
                <p class="mt-1 text-xs text-muted">
                  {{ $t("admin.posts.translateDialog.targetLanguagesHint") }}
                </p>
              </div>

              <!-- 翻译渠道选择 -->
              <div>
                <label class="block text-sm font-medium text-muted mb-2">
                  {{ $t("admin.posts.translateDialog.provider") }}
                </label>
                <AppSelect v-model="translateDialog.providerId" :options="translationProviderOptions" :placeholder="$t('admin.posts.translateDialog.useDefaultProvider')
                  " />
                <p class="mt-1 text-xs text-muted">
                  {{ $t("admin.posts.translateDialog.providerHint") }}
                </p>
              </div>
            </div>
            <div class="flex justify-end gap-2">
              <button type="button" @click="translateDialog.show = false"
                class="px-4 py-2 rounded-lg border border-border text-foreground hover:bg-surface-muted transition-colors text-sm font-medium">
                {{ $t("admin.posts.translateDialog.cancel") }}
              </button>
              <button type="button" @click="confirmTranslate"
                :disabled="translatingArticles.has(translateDialog.articleId)"
                class="px-4 py-2 rounded-lg bg-primary-600 text-white hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-sm font-medium flex items-center gap-2">
                <ArrowPathIcon v-if="translatingArticles.has(translateDialog.articleId)" class="w-4 h-4 animate-spin" />
                {{
                  translatingArticles.has(translateDialog.articleId)
                    ? $t("admin.posts.translateDialog.translating")
                    : $t("admin.posts.translateDialog.confirm")
                }}
              </button>
            </div>
          </div>
        </div>
      </CommonModal>

      <!-- AI生成文章对话框 -->
      <CommonModal v-if="showGenerateArticleModal" :label="$t('admin.posts.generateArticleDialog.title')" @dismiss="showGenerateArticleModal = false">
        <div
          class="bg-surface text-foreground rounded-lg shadow-xl p-6 w-full max-w-2xl mx-4 max-h-[90vh] overflow-y-auto border border-border"
          @click.stop>
          <div class="flex items-center justify-between mb-4">
            <h3 class="text-lg font-semibold text-foreground">
              {{ $t("admin.posts.generateArticleDialog.title") }}
            </h3>
            <button type="button" :aria-label="$t('common.toClose')" @click="showGenerateArticleModal = false"
              class="text-muted hover:text-foreground transition-colors">
              <XMarkIcon class="w-5 h-5" />
            </button>
          </div>

          <form @submit.prevent="generateArticle" class="space-y-4">
            <!-- 文章标题 -->
            <div>
              <label class="block text-sm font-medium text-muted mb-1">
                {{ $t("admin.posts.generateArticleDialog.articleTitle") }}
                <span class="text-red-500">*</span>
              </label>
              <input v-model="generateArticleForm.title" type="text" required
                class="w-full p-1 md:px-3 md:py-2 border border-border rounded-lg bg-surface text-foreground"
                :placeholder="$t('admin.posts.generateArticleDialog.articleTitlePlaceholder')
                  " />
              <p class="mt-1 text-xs text-muted">
                {{ $t("admin.posts.generateArticleDialog.articleTitleHint") }}
              </p>
            </div>

            <!-- 内容要求 -->
            <div>
              <label class="block text-sm font-medium text-muted mb-1">
                {{ $t("admin.posts.generateArticleDialog.contentRequirement") }}
                <span class="text-red-500">*</span>
              </label>
              <textarea v-model="generateArticleForm.contentRequirement" rows="6" required
                class="w-full p-1 md:px-3 md:py-2 border border-border rounded-lg bg-surface text-foreground"
                :placeholder="$t(
                  'admin.posts.generateArticleDialog.contentRequirementPlaceholder'
                )
                  "></textarea>
              <p class="mt-1 text-xs text-muted">
                {{
                  $t("admin.posts.generateArticleDialog.contentRequirementHint")
                }}
              </p>
            </div>

            <!-- 文章语言 -->
            <div>
              <label class="block text-sm font-medium text-muted mb-1">
                {{ $t("admin.posts.generateArticleDialog.language") }}
                <span class="text-red-500">*</span>
              </label>
              <AppSelect v-model="generateArticleForm.languageCode" :options="languageOptions" :placeholder="$t('admin.posts.generateArticleDialog.selectLanguage')
                " />
              <p class="mt-1 text-xs text-muted">
                {{ $t("admin.posts.generateArticleDialog.languageHint") }}
              </p>
            </div>

            <!-- AI服务商选择 -->
            <div>
              <label class="block text-sm font-medium text-muted mb-1">
                {{ $t("admin.posts.generateArticleDialog.aiProvider") }}
              </label>
              <AppSelect v-model="generateArticleForm.providerId" :options="aiProviderOptions" :placeholder="$t('admin.posts.generateArticleDialog.useDefaultProvider')
                " placement="top" />
              <p class="mt-1 text-xs text-muted">
                {{ $t("admin.posts.generateArticleDialog.aiProviderHint") }}
              </p>
            </div>

            <!-- 错误提示 -->
            <div v-if="generateArticleError"
              class="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-3 text-sm text-red-700 dark:text-red-300">
              {{ generateArticleError }}
            </div>

            <!-- 操作按钮 -->
            <div class="flex justify-end gap-2 pt-4">
              <button type="button" @click="showGenerateArticleModal = false"
                class="px-4 py-2 rounded-lg border border-border text-foreground hover:bg-surface-muted transition-colors text-sm font-medium">
                {{ $t("common.cancel") }}
              </button>
              <button type="submit" :disabled="generatingArticle"
                class="px-4 py-2 rounded-lg bg-primary-600 text-white hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-sm font-medium flex items-center gap-2">
                <ArrowPathIcon v-if="generatingArticle" class="w-4 h-4 animate-spin" />
                <SparklesIcon v-else class="w-4 h-4" />
                {{
                  generatingArticle
                    ? $t("admin.posts.generateArticleDialog.generating")
                    : $t("admin.posts.generateArticleDialog.generate")
                }}
              </button>
            </div>
          </form>
        </div>
      </CommonModal>

    <!-- 访问趋势图组件 -->
    <ArticleVisitLine :show="visitAnalysisDialog.show" :article-id="visitAnalysisDialog.articleId"
      :article-title="visitAnalysisDialog.articleTitle" @close="visitAnalysisDialog.show = false" />

    <!-- 文章评论管理弹窗 -->
    <ArticleCommentsModal
      :show="commentsModal.show"
      :article-id="commentsModal.articleId"
      :article-title="commentsModal.articleTitle"
      @close="commentsModal.show = false"
    />

    <!-- AI 生成记录 -->
    <ArticleAiGenerationLogsModal
      :show="showAiGenerationLogsModal"
      @close="showAiGenerationLogsModal = false"
      @reuse="handleReuseAiGenerationLog"
      @edit-article="editArticle"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted, onUnmounted, watch, nextTick } from "vue";
import {
  PlusIcon,
  ArrowPathIcon,
  DocumentTextIcon,
  PencilSquareIcon,
  EyeIcon,
  LanguageIcon,
  XMarkIcon,
  ExclamationTriangleIcon,
  TrashIcon,
  ChartBarIcon,
  SparklesIcon,
  ArrowUpTrayIcon,
  ArrowUpCircleIcon,
  ArrowDownCircleIcon,
  ChatBubbleLeftIcon,
  BookmarkIcon,
  ClockIcon,
} from "@heroicons/vue/24/outline";
import ArticleVisitLine from "~/components/common/ArticleVisitLine.vue";
import ArticleCommentsModal from "~/components/admin/ArticleCommentsModal.vue";
import ArticleAiGenerationLogsModal from "~/components/admin/ArticleAiGenerationLogsModal.vue";
import type { AiGenerationLogItem } from "~/components/admin/ArticleAiGenerationLogsModal.vue";
import { splitSearchKeywords } from "~~/utils/search-keywords";

definePageMeta({
  layout: "admin",
  requiresAuth: true,
  middleware: ["auth", "creator"],
});
const { t, locale } = useI18n();

interface LanguageItem {
  id: string;
  code: string;
  name: string;
  nativeName?: string;
}

interface ArticleItem {
  id: string;
  contentId?: string;
  title: string;
  slug: string;
  featuredImage: string | null;
  status: string;
  isPublished: boolean;
  viewCount?: number;
  bookmarkCount?: number;
  pinOrder?: number;
  updatedAt: string;
  languageCode?: string;
  language?: {
    code: string;
    name: string;
  };
  categorySlug?: string;
  tagSlugs?: string[];
  availableLanguages?: string[]; // 该文章已具备的语言代码列表
}

const router = useRouter();
const localePath = useLocalePath();

const languages = ref<LanguageItem[]>([]);
const articles = ref<ArticleItem[]>([]);
const listLoading = ref(true);
const expandedRow = ref<string | null>(null);
const listError = ref(false);
const appendError = ref(false);
let listVersion = 0;
const loadingMore = ref(false);
const hasMore = ref(true);
const pagination = reactive({
  page: 1,
  pageSize: 10,
  total: 0,
});

const dictionaryStore = useDictionaryStore();

// 标签列表（用于筛选下拉）
interface TagItem {
  id: string;
  slug: string;
  name: string;
  languageCode: string;
}
const tags = ref<TagItem[]>([]);

// 分类列表（用于筛选下拉）
interface CategoryItem {
  id: string;
  slug: string;
  name: string;
  languageCode: string;
}
const categories = ref<CategoryItem[]>([]);

// 翻译服务商列表
interface TranslationProvider {
  id: string;
  name: string;
  provider: string;
  isActive: boolean;
  priority: number;
}

const translationProviders = ref<TranslationProvider[]>([]);
const aiProviders = ref<TranslationProvider[]>([]);

const filters = reactive({
  search: "",
  published: "ALL", // "ALL" | "true" | "false"
  categorySlug: "",
  tagSlug: "",
  sortBy: "createdAt", // "createdAt" | "viewCount" | "updatedAt"
  sortOrder: "desc", // "asc" | "desc"
});

const filtered = computed(() => !!(filters.search.trim() || filters.categorySlug || filters.tagSlug ||
  (filters.published && filters.published !== "ALL")));
const filterFields = computed(() => [
  { key: "published", label: t("common.status"), options: publishedStatusOptions.value },
  { key: "categorySlug", label: t("category.title"), options: categoryOptions.value },
  { key: "tagSlug", label: t("tag.title"), options: tagOptions.value },
  { key: "sortBy", label: t("admin.posts.filters.sortBy"), options: sortByOptions.value },
  { key: "sortOrder", label: t("admin.posts.filters.sortOrder"), options: sortOrderOptions.value },
] as const);

// 消息提示
const message = reactive({
  text: "",
  type: "success" as "success" | "error",
});

const messageClass = computed(() =>
  message.type === "success"
    ? "bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 text-green-700 dark:text-green-300"
    : "bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300"
);

const setMessage = (text: string, type: "success" | "error" = "error") => {
  message.text = text;
  message.type = type;
  setTimeout(() => {
    message.text = "";
  }, 4000);
};

// 翻译相关状态
const translatingArticles = ref<Set<string>>(new Set());
const translateDialog = reactive({
  show: false,
  articleId: "",
  articleTitle: "",
  sourceLanguageCode: "",
  sourceLanguageName: "",
  providerId: "", // 选中的翻译服务商ID，空字符串表示使用系统默认
  targetLanguageCodes: [] as string[], // 选中的目标语言代码列表
  availableSourceLanguages: [] as { value: string; label: string }[], // 可用的源语言列表（文章已具备的语言版本）
  availableTargetLanguages: [] as LanguageItem[], // 可用的目标语言列表（排除源语言）
});

// 删除相关状态
const deletingArticles = ref<Set<string>>(new Set());
const deleteDialog = reactive({
  show: false,
  articleId: "",
  articleTitle: "",
});

// 发布相关状态
const publishingArticles = ref<Set<string>>(new Set());

// 置顶相关状态
const pinningArticles = ref<Set<string>>(new Set());

// 访问趋势分析相关状态
const visitAnalysisDialog = reactive({
  show: false,
  articleId: "",
  articleTitle: "",
});

// 评论管理弹窗
const commentsModal = reactive({
  show: false,
  articleId: "",
  articleTitle: "",
});

// AI生成文章相关状态
const showGenerateArticleModal = ref(false);
const showAiGenerationLogsModal = ref(false);
const generatingArticle = ref(false);
const generateArticleError = ref("");
const generateArticleForm = ref({
  title: "",
  languageCode: "",
  contentRequirement: "",
  providerId: "",
});

// 获取分类名称（使用文章内容的语言代码，如果为空则回退到默认语言）
const getCategoryName = (article: ArticleItem) => {
  if (!article.categorySlug) return "";
  // 如果 languageCode 为空，使用默认语言 "zh"
  const langCode = article.languageCode || "zh";
  return dictionaryStore.getCategoryName(article.categorySlug, langCode);
};

// 获取标签名称（如果 languageCode 为空则回退到默认语言）
const getTagName = (tagSlug: string, languageCode: string) => {
  // 如果 languageCode 为空，使用默认语言 "zh"
  const langCode = languageCode || "zh";
  return dictionaryStore.getTagName(tagSlug, langCode);
};

// 获取语言名称（用于显示）
const getLanguageName = (code: string) => {
  const lang = languages.value.find((l) => l.code === code);
  return lang ? `${lang.name} (${lang.nativeName || lang.code})` : code;
};

// 获取语言显示名称（简短版本，用于标签显示）
const getLanguageDisplayName = (code: string) => {
  const lang = languages.value.find((l) => l.code === code);
  return lang ? lang.nativeName || lang.name || code : code;
};

// 发布状态选项
const publishedStatusOptions = computed(() => [
  { value: "ALL", label: t("admin.posts.filters.allStatus") },
  { value: "false", label: t("admin.posts.filters.draft") },
  { value: "true", label: t("admin.posts.filters.published") },
]);

// 语言选项
const languageOptions = computed(() => {
  return languages.value.map((lang) => ({
    value: lang.code,
    label: `${lang.nativeName || lang.name} (${lang.code})`,
  }));
});

// 排序字段选项
const sortByOptions = computed(() => [
  {
    value: "createdAt",
    label: t("admin.posts.filters.sortOptions.createdAt"),
  },
  {
    value: "viewCount",
    label: t("admin.posts.filters.sortOptions.viewCount"),
  },
  {
    value: "updatedAt",
    label: t("admin.posts.filters.sortOptions.updatedAt"),
  },
]);

// 排序方向选项
const sortOrderOptions = computed(() => [
  {
    value: "desc",
    label: t("admin.posts.filters.sortOrderOptions.desc"),
  },
  {
    value: "asc",
    label: t("admin.posts.filters.sortOrderOptions.asc"),
  },
]);

// 标签筛选选项：按 slug 去重，标签名优先用当前语言的 name
const tagOptions = computed(() => {
  const loc = locale?.value ?? "zh";
  const bySlug = new Map<string, string>();
  for (const tag of tags.value) {
    if (!bySlug.has(tag.slug)) bySlug.set(tag.slug, tag.name);
    else if (tag.languageCode === loc) bySlug.set(tag.slug, tag.name);
  }
  return [
    { value: "", label: t("admin.posts.filters.allTags") },
    ...Array.from(bySlug.entries()).map(([value, label]) => ({ value, label })),
  ].sort((a, b) => (a.label || "").localeCompare(b.label || ""));
});

// 分类筛选选项：按 slug 去重，名称优先用当前语言
const categoryOptions = computed(() => {
  const loc = locale?.value ?? "zh";
  const bySlug = new Map<string, string>();
  for (const cat of categories.value) {
    if (!bySlug.has(cat.slug)) bySlug.set(cat.slug, cat.name);
    else if (cat.languageCode === loc) bySlug.set(cat.slug, cat.name);
  }
  return [
    { value: "", label: t("admin.posts.filters.allCategories") },
    ...Array.from(bySlug.entries()).map(([value, label]) => ({ value, label })),
  ].sort((a, b) => (a.label || "").localeCompare(b.label || ""));
});

// 翻译提供商选项
const translationProviderOptions = computed(() => {
  return translationProviders.value.map((provider) => ({
    value: provider.id,
    label: `${provider.name} (${provider.provider})`,
  }));
});

const aiProviderOptions = computed(() => {
  return aiProviders.value.map((provider) => ({
    value: provider.id,
    label: `${provider.name} (${provider.provider})`,
  }));
});

const getStatusClass = (article: ArticleItem) => {
  if (article.isPublished) {
    return "bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300";
  }
  return "bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300";
};

const loadLanguages = async () => {
  try {
    const response: any = await $fetch("/api/languages");
    if (response?.c === 200) {
      languages.value = Array.isArray(response.d) ? response.d : (response.d?.items || []);
    }
  } catch (error) {
    console.error("加载语言失败", error);
  }
};

const loadTags = async () => {
  try {
    const response: any = await $fetch("/api/creator/tags");
    if (response?.c === 200 && response.d?.items) {
      tags.value = response.d.items;
    }
  } catch (error) {
    console.error("加载标签失败", error);
  }
};

const loadCategories = async () => {
  try {
    const response: any = await $fetch("/api/creator/categories");
    if (response?.c === 200 && response.d?.items) {
      categories.value = response.d.items;
    }
  } catch (error) {
    console.error("加载分类失败", error);
  }
};

/**
 * 将搜索框输入映射为 `/api/creator/articles` 的查询参数。
 * - `id:` / `slug:` 前缀：按 ID 或 slug **精确**筛选（与后端一致）。
 * - 无前缀：一律走 `search`，后端按空格/顿号/逗号拆成多个关键词，对 **标题与 slug** 做不区分大小写的包含匹配，且每个词都必须命中。
 * 不再把「像 slug 的单词」自动当成精确 slug，避免只输英文/拼音时搜不到标题。
 */
function articleListSearchQuery(raw: string): Record<string, string> {
  const input = raw.trim();
  if (!input) return {};

  const idPrefixed = input.match(/^id\s*:\s*(.+)$/i);
  if (idPrefixed?.[1]) return { id: idPrefixed[1].trim() };

  const slugPrefixed = input.match(/^slug\s*:\s*(.+)$/i);
  if (slugPrefixed?.[1]) return { slug: slugPrefixed[1].trim() };

  const looksLikeUuid =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      input
    );
  // Prisma @default(cuid()) 常见形态（勿用「任意 16+ 位字母串」，易与英文单词冲突）
  const looksLikeCuid = /^c[0-9a-z]{24}$/.test(input);
  if (looksLikeUuid || looksLikeCuid) return { id: input };

  return { search: input };
}

const parsedSearchKeywords = computed(() => {
  const query = articleListSearchQuery(filters.search || "");
  if (!query.search) return [];
  return splitSearchKeywords(query.search);
});

const loadArticles = async (page?: number, append: boolean = false) => {
  // 如果指定了 page，使用指定的 page；否则使用当前的 pagination.page
  const targetPage = page !== undefined ? page : pagination.page;

  // 如果是第一页或者是重新加载，显示主加载状态
  if (targetPage === 1 || !append) {
    listLoading.value = true;
    loadingMore.value = false;
  } else {
    // 否则显示加载更多状态
    if (loadingMore.value || listLoading.value) return;
    loadingMore.value = true;
  }

  const version = ++listVersion;
  listError.value = false;
  appendError.value = false;
  if (!append) expandedRow.value = null;
  try {
    const searchQuery = articleListSearchQuery(filters.search || "");

    const query: any = {
      page: targetPage,
      pageSize: pagination.pageSize,
      ...searchQuery,
      languageCode: locale?.value || "zh",
      categorySlug: filters.categorySlug || undefined,
      tagSlug: filters.tagSlug || undefined,
      sortBy: filters.sortBy || "createdAt",
      sortOrder: filters.sortOrder || "desc",
    };

    // 根据 published 筛选
    if (filters.published === "true") {
      query.isPublished = true;
    } else if (filters.published === "false") {
      query.isPublished = false;
    }
    // "ALL" 时不传 isPublished 参数，返回所有状态

    const response: any = await $fetch("/api/creator/articles", { query });

    if (version !== listVersion) return;
    if (response?.c !== 200 || !response.d) throw new Error(response?.m || t("common.requestFailed"));
    if (append) articles.value.push(...response.d.items);
    else articles.value = response.d.items;
    Object.assign(pagination, response.d.pagination);
    hasMore.value = pagination.page < Math.ceil(pagination.total / pagination.pageSize);
  } catch (err: any) {
    if (version !== listVersion) return;
    if (append) appendError.value = true;
    else listError.value = true;
  } finally {
    if (version === listVersion) {
      listLoading.value = false;
      loadingMore.value = false;
    }
  }
};

const startCreate = () => {
  router.push(localePath("/admin/editpost"));
};

const editArticle = (id: string) => {
  router.push(`${localePath("/admin/editpost")}?id=${id}`);
};

const formatDate = (date: string | null) => {
  if (!date) return "-";
  const d = new Date(date);
  const now = new Date();
  const diff = now.getTime() - d.getTime();
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));

  if (days === 0) {
    return t("admin.posts.date.today");
  } else if (days === 1) {
    return t("admin.posts.date.yesterday");
  } else if (days < 7) {
    return t("admin.posts.date.daysAgo", { days });
  } else {
    return d.toLocaleDateString();
  }
};

const formatStatus = (article: ArticleItem) => {
  return article.isPublished
    ? t("admin.posts.status.published")
    : t("admin.posts.status.draft");
};

const getArticleUrl = (article: ArticleItem) => {
  // 获取语言代码，优先使用 languageCode，然后是 language.code
  let langCode = "zh"; // 默认中文
  if (article.languageCode) {
    langCode = article.languageCode;
  } else if (article.language?.code) {
    langCode = article.language.code;
  }

  // 构建文章URL（默认语言zh不需要前缀）
  if (langCode === "zh") {
    return `/post/${article.slug}`;
  }
  return `/${langCode}/post/${article.slug}`;
};

// 加载翻译服务商列表
const loadTranslationProviders = async () => {
  try {
    const response: any = await $fetch("/api/creator/translations");
    if (response?.c === 200) {
      translationProviders.value = (response.d || [])
        .filter((p: TranslationProvider) => p.isActive)
        .sort(
          (a: TranslationProvider, b: TranslationProvider) =>
            b.priority - a.priority
        );
    }
  } catch (error) {
    console.error("加载翻译服务商列表失败:", error);
  }
};

const loadAiProviders = async () => {
  try {
    const response: any = await $fetch("/api/creator/ai-configs");
    if (response?.c === 200) {
      aiProviders.value = (response.d || [])
        .filter((p: TranslationProvider) => p.isActive)
        .sort(
          (a: TranslationProvider, b: TranslationProvider) =>
            b.priority - a.priority
        );
    }
  } catch (error) {
    console.error("加载AI服务商列表失败:", error);
  }
};

// 处理翻译
const handleTranslate = (article: ArticleItem) => {
  // 获取文章已具备的语言版本
  const availableLanguageCodes =
    article.availableLanguages && article.availableLanguages.length > 0
      ? article.availableLanguages
      : article.languageCode
        ? [article.languageCode]
        : [];

  if (availableLanguageCodes.length === 0) {
    setMessage(t("admin.posts.messages.noLanguageVersion"), "error");
    return;
  }

  translateDialog.articleId = article.id;
  translateDialog.articleTitle = article.title;
  translateDialog.providerId = ""; // 重置为默认

  // 构建可用的源语言列表（文章已具备的语言版本）
  translateDialog.availableSourceLanguages = availableLanguageCodes
    .map((code) => {
      const lang = languages.value.find((l) => l.code === code);
      return {
        value: code,
        label: lang ? `${lang.nativeName || lang.name} (${lang.code})` : code,
      };
    })
    .filter((item) => item.value); // 过滤掉无效项

  // 默认使用文章当前语言作为源语言
  const defaultSourceCode =
    article.languageCode || availableLanguageCodes[0] || "";
  translateDialog.sourceLanguageCode = defaultSourceCode;

  // 更新源语言名称和可用目标语言
  updateSourceLanguageAndTargets(defaultSourceCode);

  translateDialog.show = true;
};

// 更新源语言和可用目标语言列表
const updateSourceLanguageAndTargets = (sourceCode: string) => {
  const lang = languages.value.find((l) => l.code === sourceCode);
  translateDialog.sourceLanguageName = lang
    ? `${lang.nativeName || lang.name} (${lang.code})`
    : sourceCode;

  // 计算可用的目标语言：排除源语言本身
  translateDialog.availableTargetLanguages = languages.value.filter(
    (l) => l.code !== sourceCode
  );

  // 如果当前选中的目标语言中包含源语言，则移除
  translateDialog.targetLanguageCodes =
    translateDialog.targetLanguageCodes.filter((code) => code !== sourceCode);

  // 如果目标语言列表为空，默认选中所有可用语言
  if (translateDialog.targetLanguageCodes.length === 0) {
    translateDialog.targetLanguageCodes =
      translateDialog.availableTargetLanguages.map((l) => l.code);
  }
};

// 确认翻译
const confirmTranslate = async () => {
  const articleId = translateDialog.articleId;
  const sourceLanguageCode = translateDialog.sourceLanguageCode;

  if (!articleId || !sourceLanguageCode) {
    return;
  }

  // 验证是否选择了目标语言
  if (
    !translateDialog.targetLanguageCodes ||
    translateDialog.targetLanguageCodes.length === 0
  ) {
    setMessage(t("admin.posts.messages.selectTargetLanguages"), "error");
    return;
  }

  translatingArticles.value.add(articleId);

  try {
    const body: any = {
      sourceLanguageCode,
      targetLanguageCodes: translateDialog.targetLanguageCodes,
    };

    // 如果选择了翻译服务商，传递providerId
    if (translateDialog.providerId) {
      body.providerId = translateDialog.providerId;
    }

    const response: any = await $fetch(
      `/api/creator/articles/${articleId}/translate-all`,
      {
        method: "POST",
        body,
      }
    );

    if (response?.c === 200) {
      translateDialog.show = false;
      setMessage(t("admin.posts.messages.translateStarted"), "success");
      // 刷新列表以更新已存在的语言版本
      await loadArticles(1, false);
    } else {
      setMessage(
        response?.m || t("admin.posts.messages.translateFailed"),
        "error"
      );
    }
  } catch (err: any) {
    setMessage(
      err?.message || t("admin.posts.messages.translateFailed"),
      "error"
    );
  } finally {
    translatingArticles.value.delete(articleId);
  }
};

// 打开评论管理弹窗
const openCommentsModal = (article: ArticleItem) => {
  commentsModal.articleId = article.id;
  commentsModal.articleTitle = article.title;
  commentsModal.show = true;
};

// 处理访问趋势分析
const handleVisitAnalysis = (article: ArticleItem) => {
  visitAnalysisDialog.articleId = article.id;
  visitAnalysisDialog.articleTitle = article.title;
  visitAnalysisDialog.show = true;
};

// 处理发布
const handlePublish = async (article: ArticleItem) => {
  const articleId = article.id;

  if (!articleId) {
    return;
  }

  publishingArticles.value.add(articleId);

  try {
    const response: any = await $fetch(`/api/creator/articles/${articleId}`, {
      method: "PATCH",
      body: {
        isPublished: true,
      },
    });

    if (response?.c === 200) {
      setMessage(t("admin.posts.messages.publishSuccess"), "success");
      // 刷新列表
      await loadArticles(pagination.page, false);
    } else {
      setMessage(
        response?.m || t("admin.posts.messages.publishFailed"),
        "error"
      );
    }
  } catch (err: any) {
    setMessage(
      err?.data?.m || err?.message || t("admin.posts.messages.publishFailed"),
      "error"
    );
  } finally {
    publishingArticles.value.delete(articleId);
  }
};

// 处理置顶
const handlePin = async (article: ArticleItem) => {
  const articleId = article.id;
  if (!articleId) return;

  pinningArticles.value.add(articleId);
  try {
    const response: any = await $fetch(`/api/creator/articles/${articleId}/pin`, {
      method: "POST",
    });
    if (response?.c === 200) {
      setMessage(t("admin.posts.messages.pinSuccess"), "success");
      await loadArticles(pagination.page, false);
    } else {
      setMessage(response?.m || t("admin.posts.messages.pinFailed"), "error");
    }
  } catch (err: any) {
    setMessage(err?.data?.m || err?.message || t("admin.posts.messages.pinFailed"), "error");
  } finally {
    pinningArticles.value.delete(articleId);
  }
};

// 处理取消置顶
const handleUnpin = async (article: ArticleItem) => {
  const articleId = article.id;
  if (!articleId) return;

  pinningArticles.value.add(articleId);
  try {
    const response: any = await $fetch(`/api/creator/articles/${articleId}/unpin`, {
      method: "POST",
    });
    if (response?.c === 200) {
      setMessage(t("admin.posts.messages.unpinSuccess"), "success");
      await loadArticles(pagination.page, false);
    } else {
      setMessage(response?.m || t("admin.posts.messages.unpinFailed"), "error");
    }
  } catch (err: any) {
    setMessage(err?.data?.m || err?.message || t("admin.posts.messages.unpinFailed"), "error");
  } finally {
    pinningArticles.value.delete(articleId);
  }
};

// 处理删除
const handleDelete = (article: ArticleItem) => {
  deleteDialog.articleId = article.id;
  deleteDialog.articleTitle = article.title;
  deleteDialog.show = true;
};

// 确认删除
const confirmDelete = async () => {
  const articleId = deleteDialog.articleId;

  if (!articleId) {
    return;
  }

  deletingArticles.value.add(articleId);

  try {
    const response: any = await $fetch(`/api/creator/articles/${articleId}`, {
      method: "DELETE",
    });

    if (response?.c === 200) {
      deleteDialog.show = false;
      setMessage(t("admin.posts.messages.deleteSuccess"), "success");
      // 刷新列表
      await loadArticles(1, false);
    } else {
      setMessage(
        response?.m || t("admin.posts.messages.deleteFailed"),
        "error"
      );
    }
  } catch (err: any) {
    setMessage(err?.message || t("admin.posts.messages.deleteFailed"), "error");
  } finally {
    deletingArticles.value.delete(articleId);
  }
};

// 复用历史 AI 生成提交参数
const handleReuseAiGenerationLog = (log: AiGenerationLogItem) => {
  generateArticleForm.value = {
    title: log.title,
    languageCode: log.languageCode,
    contentRequirement: log.contentRequirement,
    providerId: log.providerId || "",
  };
  generateArticleError.value = "";
  showGenerateArticleModal.value = true;
};

// AI生成文章
const generateArticle = async () => {
  if (!generateArticleForm.value.title.trim()) {
    generateArticleError.value = t("admin.posts.messages.articleTitleRequired");
    return;
  }

  if (!generateArticleForm.value.languageCode) {
    generateArticleError.value = t("admin.posts.messages.languageRequired");
    return;
  }

  if (!generateArticleForm.value.contentRequirement.trim()) {
    generateArticleError.value = t(
      "admin.posts.messages.contentRequirementRequired"
    );
    return;
  }

  generatingArticle.value = true;
  generateArticleError.value = "";

  try {
    const body: any = {
      title: generateArticleForm.value.title,
      languageCode: generateArticleForm.value.languageCode,
      contentRequirement: generateArticleForm.value.contentRequirement,
    };

    // 如果选择了AI服务商，传递providerId
    if (generateArticleForm.value.providerId) {
      body.providerId = generateArticleForm.value.providerId;
    }

    const response: any = await $fetch(
      "/api/creator/articles/generate-with-ai",
      {
        method: "POST",
        body,
      }
    );

    if (response?.c === 200) {
      setMessage(t("admin.posts.messages.generateSuccess"), "success");
      showGenerateArticleModal.value = false;
      // 重置表单
      generateArticleForm.value = {
        title: "",
        languageCode: "",
        contentRequirement: "",
        providerId: "",
      };
      // 刷新文章列表
      await loadArticles(1, false);
      // 自动跳转到编辑页面
      if (response.d?.id) {
        setTimeout(() => {
          editArticle(response.d.id);
        }, 500);
      }
    } else {
      generateArticleError.value =
        response?.m || t("admin.posts.messages.generateFailed");
    }
  } catch (err: any) {
    console.error("生成文章失败:", err);
    generateArticleError.value =
      err?.data?.m || err?.message || t("admin.posts.messages.generateFailed");
  } finally {
    generatingArticle.value = false;
  }
};

// 无限滚动：使用 Intersection Observer
const loadMoreTrigger = ref<HTMLElement | null>(null);
let observer: IntersectionObserver | null = null;

// 设置无限滚动 observer
const setupInfiniteScroll = () => {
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
        !listError.value && !appendError.value &&
        !loadingMore.value &&
        !listLoading.value
      ) {
        loadArticles(pagination.page + 1, true);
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

// 监听源语言变化，更新目标语言列表
watch(
  () => translateDialog.sourceLanguageCode,
  (newSourceCode) => {
    if (newSourceCode && translateDialog.show) {
      updateSourceLanguageAndTargets(newSourceCode);
    }
  }
);

// 监听筛选条件变化，重新加载第一页
watch(
  () => [
    filters.search,
    filters.published,
    filters.categorySlug,
    filters.tagSlug,
    filters.sortBy,
    filters.sortOrder,
  ],
  () => {
    pagination.page = 1;
    loadArticles(1, false);
  },
  { deep: true }
);

// Observe the actual sentinel after every replace, append or retry, even when the count is unchanged.
watch(loadMoreTrigger, (current, previous) => {
  if (previous) observer?.unobserve(previous);
  if (current) observer?.observe(current);
}, { flush: "post" });

onMounted(async () => {
  console.log("[posts] mounted, start loading data");
  // 确保字典数据已加载（app.vue 中可能还未加载完成）
  await dictionaryStore.loadDictionaries();
  await Promise.all([
    loadLanguages(),
    loadTags(),
    loadCategories(),
    loadArticles(1, false),
    loadTranslationProviders(),
    loadAiProviders(),
  ]);
  // 设置无限滚动
  setupInfiniteScroll();
});

onUnmounted(() => {
  observer?.disconnect();
});
</script>

<style scoped>
.posts-workspace { container-type: inline-size; }
.post-tools button, .row-actions button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: .375rem;
  min-height: 2.5rem;
  padding: .5rem .75rem;
  font-size: .875rem;
  font-weight: 500;
  border-radius: .5rem;
}
.post-tools svg { width: 1rem; height: 1rem; flex-shrink: 0; }
.post-filters { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 7.5rem), 1fr)); gap: .75rem; }
.post-row { overflow-wrap: anywhere; }
.row-preview::after { content: ""; position: absolute; inset: 0; }
.row-preview:hover { color: var(--ui-link); }
.row-actions, .secondary-actions { display: flex; flex-wrap: wrap; align-items: center; gap: .25rem; }
.row-actions { position: relative; width: 100%; }
.row-actions button { padding: .375rem .5rem; font-size: .8125rem; }
.row-actions button:hover { background-color: rgb(var(--color-surface-muted)); text-decoration: underline; }
.row-actions button:disabled { opacity: .6; }
.secondary-actions { display: none; width: 100%; color: rgb(var(--color-muted)); }
.secondary-actions.expanded { display: flex; }
.secondary-actions button:last-child {
  color: #b91c1c;
  border-inline-start: 1px solid rgb(var(--color-border));
  margin-inline-start: .375rem;
}
.dark .secondary-actions button:last-child { color: #fca5a5; }
@container (min-width: 62rem) {
  .row-actions { width: auto; max-width: 58%; justify-content: end; }
  .row-actions .more-toggle { display: none; }
  .secondary-actions { display: flex; width: auto; }
}
@media (min-width: 1024px) and (min-height: 760px) {
  .posts-workspace { display: flex; flex-direction: column; min-height: 0; height: 100%; }
  .posts-workspace > :not(.post-list) { flex-shrink: 0; }
  .post-list { overflow-y: auto; min-height: min(12rem, 100%); }
}
@media (pointer: coarse) {
  .row-actions button, .post-tools button { min-height: 44px; }
}
</style>
