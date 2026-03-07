<script setup lang="ts">
interface SecretPayload {
  name: string;
  password?: string;
  connectString?: string;
  jdbcUrl?: string;
  sqlplusCommand?: string;
}

const props = defineProps<{
  open: boolean;
  title: string;
  secret: SecretPayload | null;
}>();

const emit = defineEmits<{
  close: [];
}>();

const copiedKey = ref<string | null>(null);
const selectedKey = ref<string | null>(null);
const hasPassword = computed(() => Boolean(props.secret?.password));
const valueRefs = ref<Record<string, HTMLElement | null>>({});
const manualCopyRef = ref<HTMLTextAreaElement | null>(null);

const secretItems = computed(() => {
  if (!props.secret) {
    return [];
  }

  return [
    { key: "name", label: "用户名 / Schema", value: props.secret.name },
    { key: "password", label: "密码", value: props.secret.password },
    { key: "connectString", label: "Connect String", value: props.secret.connectString },
    { key: "jdbcUrl", label: "JDBC URL", value: props.secret.jdbcUrl },
    { key: "sqlplusCommand", label: "SQL*Plus", value: props.secret.sqlplusCommand },
  ].filter((item) => Boolean(item.value));
});

function setValueRef(key: string, element: unknown) {
  valueRefs.value[key] = element instanceof HTMLElement ? element : null;
}

function bindValueRef(key: string) {
  return (element: unknown) => {
    setValueRef(key, element);
  };
}

function markActionState(key: string, state: "copied" | "selected") {
  copiedKey.value = state === "copied" ? key : null;
  selectedKey.value = state === "selected" ? key : null;

  window.setTimeout(() => {
    if (copiedKey.value === key) {
      copiedKey.value = null;
    }

    if (selectedKey.value === key) {
      selectedKey.value = null;
    }
  }, 2000);
}

function selectElementText(element: HTMLElement) {
  const selection = window.getSelection();

  if (!selection) {
    return false;
  }

  const range = document.createRange();
  range.selectNodeContents(element);
  selection.removeAllRanges();
  selection.addRange(range);
  return true;
}

function selectTextForManualCopy(key: string, value: string) {
  const target = valueRefs.value[key];

  if (target && selectElementText(target)) {
    target.scrollIntoView({ block: "nearest" });
    markActionState(key, "selected");
    return true;
  }

  if (!manualCopyRef.value) {
    return false;
  }

  manualCopyRef.value.value = value;
  manualCopyRef.value.focus();
  manualCopyRef.value.select();
  manualCopyRef.value.setSelectionRange(0, value.length);
  markActionState(key, "selected");
  return true;
}

function fallbackCopyText(value: string) {
  if (!document) {
    return false;
  }

  const textarea = document.createElement("textarea");
  textarea.value = value;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.top = "-9999px";
  textarea.style.left = "-9999px";

  document.body.appendChild(textarea);
  textarea.select();
  textarea.setSelectionRange(0, textarea.value.length);

  try {
    return document.execCommand("copy");
  } finally {
    document.body.removeChild(textarea);
  }
}

async function copyValue(key: string, value?: string) {
  if (!value) {
    return;
  }

  selectedKey.value = null;
  let copied = false;

  if (navigator?.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(value);
      copied = true;
    } catch {
      copied = fallbackCopyText(value);

      if (!copied && !selectTextForManualCopy(key, value)) {
        return;
      }
    }
  } else {
    copied = fallbackCopyText(value);

    if (!copied && !selectTextForManualCopy(key, value)) {
      return;
    }
  }

  if (copied) {
    markActionState(key, "copied");
  }
}
</script>

<template>
  <UModal
    :open="open"
    :dismissible="true"
    :title="title"
    @update:open="(value) => !value && emit('close')"
  >
    <template #body>
      <div class="space-y-4">
        <textarea ref="manualCopyRef" class="sr-only" aria-hidden="true" tabindex="-1" />

        <UAlert
          :color="hasPassword ? 'warning' : 'primary'"
          variant="soft"
          :icon="hasPassword ? 'i-lucide-triangle-alert' : 'i-lucide-plug-zap'"
          :title="hasPassword ? '一次性凭据' : '连接信息'"
          :description="
            hasPassword
              ? '请立即复制并保存，关闭后平台不会再次显示明文密码。'
              : '支持直接复制 SQL*Plus 登录命令；若浏览器拦截，会自动帮你选中文本。'
          "
        />

        <UCard v-for="item in secretItems" :key="item.key" variant="subtle">
          <div class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div class="min-w-0">
              <p class="text-xs uppercase tracking-[0.22em] text-slate-500 dark:text-slate-400">
                {{ item.label }}
              </p>
              <p
                :ref="bindValueRef(item.key)"
                class="mt-2 break-all font-mono text-sm text-slate-950 dark:text-white"
              >
                {{ item.value }}
              </p>
            </div>

            <UButton
              size="sm"
              color="neutral"
              variant="soft"
              icon="i-lucide-copy"
              class="shrink-0 self-start whitespace-nowrap"
              @click="copyValue(item.key, item.value)"
            >
              {{ copiedKey === item.key ? "已复制" : selectedKey === item.key ? "已选中" : "复制" }}
            </UButton>
          </div>
        </UCard>
      </div>
    </template>

    <template #footer>
      <div class="flex w-full justify-end gap-3">
        <UButton
          color="neutral"
          variant="soft"
          @click="
            copyValue('all', secretItems.map((item) => `${item.label}: ${item.value}`).join('\n'))
          "
        >
          {{
            copiedKey === "all" ? "已复制全部" : selectedKey === "all" ? "已选中全部" : "复制全部"
          }}
        </UButton>
        <UButton color="primary" @click="emit('close')"> 我已保存 </UButton>
      </div>
    </template>
  </UModal>
</template>
