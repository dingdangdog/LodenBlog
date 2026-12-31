<template>
  <div ref="selectContainer" class="relative w-full min-w-0" @keydown="onKey"
    @focusout="onFocusOut">
    <button type="button" ref="triggerButton" role="combobox" :disabled="disabled"
      :aria-expanded="isOpen" :aria-controls="isOpen ? listId : undefined"
      :aria-activedescendant="isOpen && !searchable ? activeId : undefined"
      :aria-label="label ? label + ' · ' + displayText : displayText" :aria-required="required"
      :title="displayText" @click="isOpen ? closeDropdown() : openDropdown()"
      class="ui-select-trigger flex w-full items-center justify-between gap-1 rounded-lg border bg-surface px-3 py-2 text-left text-sm text-foreground disabled:opacity-50"
      :class="{ 'pr-12': hasValue && allowClear }">
      <span class="truncate" :class="{ 'text-muted': !selectedOption }">{{ displayText }}</span>
      <ChevronUpDownIcon class="w-4 h-4 shrink-0 text-muted" aria-hidden="true" />
    </button>
    <button v-if="hasValue && allowClear" type="button" @click.stop="clearSelection" :disabled="disabled"
      :aria-label="$t('common.clearField', { field: label || placeholder || displayText })"
      class="ui-select-clear absolute inset-y-0 right-0 grid w-10 place-items-center rounded-lg text-muted hover:bg-surface-muted">
      <XMarkIcon class="h-4 w-4" />
    </button>

    <div v-if="isOpen" ref="dropdownMenu" popover="manual" :style="position"
      class="fixed inset-auto z-[100] m-0 flex flex-col overflow-hidden rounded-lg border border-border bg-surface text-foreground shadow-lg">
      <div v-if="searchable" class="relative shrink-0 border-b border-border p-2">
        <MagnifyingGlassIcon class="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
        <input ref="searchInputRef" v-model="searchQuery" type="text" role="combobox"
          :aria-label="$t('common.search')" :placeholder="$t('common.search')"
          :aria-controls="listId" aria-expanded="true" :aria-activedescendant="activeId"
          class="w-full pl-8 pr-2 py-1.5 rounded border border-border bg-transparent text-sm" />
      </div>
      <ul :id="listId" role="listbox" :aria-label="label || displayText" class="min-h-0 overflow-auto overscroll-contain py-1 text-sm">
        <li v-for="(option, index) in filteredOptions" :key="index" :id="listId + '-' + index"
          role="option" :aria-selected="isSelected(option)"
          class="ui-select-option relative cursor-pointer select-none py-2 pl-3 pr-8 [overflow-wrap:anywhere]"
          :class="{ 'ui-selected': isSelected(option), 'ring-2 ring-inset ring-current': highlightedIndex === index }"
          @mousedown.prevent @click="selectOption(option)" @mousemove="highlightedIndex = index">
          {{ getOptionLabel(option) }}
          <CheckIcon v-if="isSelected(option)" class="absolute right-2 top-2.5 h-4 w-4" />
        </li>
        <li v-if="!filteredOptions.length" role="presentation" class="px-3 py-2 text-sm text-muted">
          {{ searchQuery ? $t("common.noResults") : $t("common.noOptions") }}
        </li>
      </ul>
    </div>
  </div>
</template>

<script setup lang="ts">
import {
  ChevronUpDownIcon,
  CheckIcon,
  XMarkIcon,
  MagnifyingGlassIcon,
} from "@heroicons/vue/24/outline";

export interface SelectOption {
  value: string | number | null;
  label: string;
  disabled?: boolean;
}

export interface Props {
  modelValue?: string | number | null;
  options?: SelectOption[] | Array<Record<string, any>>;
  optionValue?: string; // 当 options 是对象数组时，指定 value 字段名
  optionLabel?: string; // 当 options 是对象数组时，指定 label 字段名
  label?: string;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  allowClear?: boolean; // 是否允许清空选择
  placement?: "top" | "bottom"; // 下拉菜单弹出方向
  searchable?: boolean; // 是否启用搜索功能
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: null,
  options: () => [],
  optionValue: "value",
  optionLabel: "label",
  placeholder: "",
  disabled: false,
  required: false,
  allowClear: true,
  placement: "bottom",
  searchable: false,
});

const emit = defineEmits<{
  "update:modelValue": [value: string | number | null];
  change: [value: string | number | null];
}>();

const isOpen = ref(false);
const highlightedIndex = ref(-1);
const { t } = useI18n();
const listId = useId();
const position = ref<Record<string, string>>({});
const activeId = computed(() => filteredOptions.value[highlightedIndex.value] ? listId + "-" + highlightedIndex.value : undefined);
const selectContainer = ref<HTMLElement | null>(null);
const triggerButton = ref<HTMLButtonElement | null>(null);
const dropdownMenu = ref<HTMLElement | null>(null);
const searchInputRef = ref<HTMLInputElement | null>(null);
const searchQuery = ref("");

// 获取选项的值
const getOptionValue = (
  option: SelectOption | Record<string, any>
): string | number | null => {
  if (typeof option === "object" && option !== null) {
    if ("value" in option) {
      return option.value;
    }
    return option[props.optionValue] ?? null;
  }
  return null;
};

// 获取选项的标签
const getOptionLabel = (option: SelectOption | Record<string, any>): string => {
  if (typeof option === "object" && option !== null) {
    if ("label" in option) {
      return option.label;
    }
    return option[props.optionLabel] ?? String(option[props.optionValue] ?? "");
  }
  return String(option);
};

// 判断选项是否被选中
const isSelected = (option: SelectOption | Record<string, any>): boolean => {
  const optionValue = getOptionValue(option);
  return props.modelValue === optionValue;
};

// 获取当前选中的选项
const selectedOption = computed(() => {
  if (props.modelValue === null || props.modelValue === "") {
    return null;
  }
  return (
    props.options.find((opt) => getOptionValue(opt) === props.modelValue) ||
    null
  );
});

// 显示文本
const displayText = computed(() => {
  if (props.modelValue === null || props.modelValue === "") {
    return props.placeholder || t("common.chooseOption");
  }
  if (selectedOption.value) {
    return getOptionLabel(selectedOption.value);
  }
  return props.placeholder || t("common.chooseOption");
});

// 是否有值
const hasValue = computed(() => {
  return props.modelValue !== null && props.modelValue !== "";
});

// 过滤后的选项列表
const filteredOptions = computed(() => {
  if (!props.searchable || !searchQuery.value.trim()) {
    return props.options;
  }
  const query = searchQuery.value.toLowerCase().trim();
  return props.options.filter((option) => {
    const label = getOptionLabel(option).toLowerCase();
    return label.includes(query);
  });
});

function clearSelection() {
  if (props.disabled) return;
  closeDropdown(true);
  emit("update:modelValue", null);
  emit("change", null);
}

// The native popover stays inside a modal's focus scope but escapes scroll clipping.
function placeMenu() {
  const trigger = triggerButton.value;
  if (!trigger || !isOpen.value) return;
  const rect = trigger.getBoundingClientRect();
  const width = Math.min(window.innerWidth - 16, Math.max(rect.width, 160));
  const above = rect.top - 12;
  const below = window.innerHeight - rect.bottom - 12;
  const top = props.placement === "top" ? above >= 180 || above > below : below < 180 && above > below;
  position.value = {
    left: Math.max(8, Math.min(rect.left, window.innerWidth - width - 8)) + "px",
    width: width + "px",
    top: top ? "auto" : rect.bottom + 4 + "px",
    bottom: top ? window.innerHeight - rect.top + 4 + "px" : "auto",
    maxHeight: Math.max(0, Math.min(300, top ? above : below)) + "px",
  };
}

async function openDropdown() {
  if (props.disabled || isOpen.value) return;
  searchQuery.value = "";
  isOpen.value = true;
  highlightedIndex.value = Math.max(0, props.options.findIndex(isSelected));
  placeMenu();
  await nextTick();
  if (!isOpen.value) return;
  dropdownMenu.value?.showPopover?.();
  searchInputRef.value?.focus({ preventScroll: true });
  scrollToHighlighted();
}

function closeDropdown(restore = false) {
  isOpen.value = false;
  if (restore) triggerButton.value?.focus({ preventScroll: true });
}

function selectOption(option: SelectOption | Record<string, any>) {
  const value = getOptionValue(option);
  if (value === null) return;
  closeDropdown(true);
  emit("update:modelValue", value);
  emit("change", value);
}

function scrollToHighlighted() {
  nextTick(() => {
    if (isOpen.value && activeId.value) {
      document.getElementById(activeId.value)?.scrollIntoView({ block: "nearest", behavior: "instant" });
    }
  });
}

function onFocusOut(event: FocusEvent) {
  if (event.relatedTarget && !selectContainer.value?.contains(event.relatedTarget as Node)) closeDropdown();
}

function onKey(event: KeyboardEvent) {
  if (event.isComposing || props.disabled) return;
  const key = event.key;
  if (key === "Tab") {
    closeDropdown();
    return;
  }
  if (event.target !== triggerButton.value && event.target !== searchInputRef.value) return;
  if (key === "ArrowDown" || key === "ArrowUp") {
    event.preventDefault();
    if (!isOpen.value) return void openDropdown();
    const last = filteredOptions.value.length - 1;
    highlightedIndex.value = Math.max(0, Math.min(last, highlightedIndex.value + (key === "ArrowDown" ? 1 : -1)));
    scrollToHighlighted();
  } else if (isOpen.value && key === "Escape") {
    event.preventDefault();
    event.stopPropagation();
    closeDropdown(true);
  } else if (isOpen.value && (key === "Enter" || (key === " " && event.target === triggerButton.value))) {
    event.preventDefault();
    const option = filteredOptions.value[highlightedIndex.value];
    if (option) selectOption(option);
  }
}

watch(searchQuery, () => {
  highlightedIndex.value = 0;
  scrollToHighlighted();
}, { flush: "sync" });
watch(() => props.disabled, disabled => { if (disabled) closeDropdown(); });

// 点击外部关闭
const handleClickOutside = (event: MouseEvent) => {
  if (
    selectContainer.value &&
    !selectContainer.value.contains(event.target as Node)
  ) {
    closeDropdown();
  }
};

watch(isOpen, (open, _, onCleanup) => {
  if (!open) return;
  document.addEventListener("pointerdown", handleClickOutside, true);
  window.addEventListener("resize", placeMenu);
  window.addEventListener("scroll", placeMenu, true);
  onCleanup(() => {
    document.removeEventListener("pointerdown", handleClickOutside, true);
    window.removeEventListener("resize", placeMenu);
    window.removeEventListener("scroll", placeMenu, true);
  });
});

// 暴露方法供父组件调用
defineExpose({
  focus: () => {
    triggerButton.value?.focus();
  },
  blur: () => {
    triggerButton.value?.blur();
  },
});
</script>
