<script setup lang="ts">
import type { TableColumn } from "@nuxt/ui";
import type { EnvironmentRecord, EnvironmentSecret, SessionUser } from "~~/shared/types";

const { refreshAuthState } = useAuthState();
const sessionUser = await refreshAuthState();

if (!sessionUser) {
  await navigateTo("/login");
} else if (sessionUser.role !== "user") {
  await navigateTo("/admin/users");
}

const user = computed<SessionUser | null>(() =>
  sessionUser?.role === "user" ? sessionUser : null,
);
const environments = ref<EnvironmentRecord[]>([]);
const maxPerUser = ref(4);
const pending = ref(false);
const actionPending = ref("");
const errorMessage = ref("");
const dialogSecret = ref<{
  title: string;
  payload: {
    name: string;
    password?: string;
    connectString?: string;
    jdbcUrl?: string;
    sqlplusCommand?: string;
  };
} | null>(null);
const confirmAction = ref<{ type: "delete" | "reset" | "password"; schema: string } | null>(null);

const canCreate = computed(() => environments.value.length < maxPerUser.value);
const confirmOpen = computed({
  get: () => Boolean(confirmAction.value),
  set: (value: boolean) => {
    if (!value) {
      confirmAction.value = null;
    }
  },
});

const summaryCards = computed(() => [
  {
    label: "环境数量",
    value: `${environments.value.length}/${maxPerUser.value}`,
    icon: "i-lucide-database",
  },
  {
    label: "每个环境",
    value: environments.value[0] ? `${environments.value[0].quotaMb}MB` : "50MB",
    icon: "i-lucide-hard-drive",
  },
  {
    label: "当前账号",
    value: user.value?.id ?? "-",
    icon: "i-lucide-user-round",
  },
]);

const columns: TableColumn<EnvironmentRecord>[] = [
  {
    accessorKey: "schema",
    header: "Schema",
  },
  {
    accessorKey: "status",
    header: "状态",
  },
  {
    accessorKey: "createdAt",
    header: "创建时间",
  },
  {
    id: "connection",
    header: "连接",
  },
  {
    id: "actions",
    header: "操作",
  },
];

function buildSqlplusCommand(schema: string, connectString: string, password?: string) {
  return `sqlplus ${schema}/${password ?? "<password>"}@${connectString}`;
}

async function loadEnvironments() {
  pending.value = true;
  errorMessage.value = "";

  try {
    const response = await $fetch<{ environments: EnvironmentRecord[]; maxPerUser: number }>(
      "/api/envs",
    );
    environments.value = response.environments;
    maxPerUser.value = response.maxPerUser;
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : "加载环境失败";
  } finally {
    pending.value = false;
  }
}

if (user.value) {
  await loadEnvironments();
}

function formatDate(value: string | null) {
  if (!value) {
    return "未知";
  }

  return new Intl.DateTimeFormat("zh-CN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function openConfirm(type: "delete" | "reset", schema: string) {
  confirmAction.value = { type, schema };
}

function openConnection(environment: EnvironmentRecord) {
  dialogSecret.value = {
    title: "连接信息",
    payload: {
      name: environment.schema,
      connectString: environment.connectString,
      jdbcUrl: environment.jdbcUrl,
      sqlplusCommand: buildSqlplusCommand(environment.schema, environment.connectString),
    },
  };
}

async function createEnvironment() {
  actionPending.value = "create";
  errorMessage.value = "";

  try {
    const response = await $fetch<EnvironmentSecret>("/api/envs", { method: "POST" });
    dialogSecret.value = {
      title: "Oracle 凭据",
      payload: {
        name: response.schema,
        password: response.password,
        connectString: response.connectString,
        jdbcUrl: response.jdbcUrl,
        sqlplusCommand: buildSqlplusCommand(
          response.schema,
          response.connectString,
          response.password,
        ),
      },
    };
    await loadEnvironments();
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : "创建环境失败";
  } finally {
    actionPending.value = "";
  }
}

async function deleteEnvironment(schema: string) {
  actionPending.value = `delete:${schema}`;
  errorMessage.value = "";

  try {
    await $fetch(`/api/envs/${schema}`, { method: "DELETE" });
    await loadEnvironments();
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : "删除环境失败";
  } finally {
    actionPending.value = "";
  }
}

async function executeResetPassword(schema: string) {
  actionPending.value = `password:${schema}`;
  errorMessage.value = "";

  try {
    const response = await $fetch<EnvironmentSecret>(`/api/envs/${schema}/password`, {
      method: "POST",
    });
    dialogSecret.value = {
      title: "Oracle 凭据",
      payload: {
        name: response.schema,
        password: response.password,
        connectString: response.connectString,
        jdbcUrl: response.jdbcUrl,
        sqlplusCommand: buildSqlplusCommand(
          response.schema,
          response.connectString,
          response.password,
        ),
      },
    };
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : "重置密码失败";
  } finally {
    actionPending.value = "";
  }
}

async function resetEnvironment(schema: string) {
  actionPending.value = `reset:${schema}`;
  errorMessage.value = "";

  try {
    const response = await $fetch<EnvironmentSecret>(`/api/envs/${schema}/reset`, {
      method: "POST",
    });
    dialogSecret.value = {
      title: "Oracle 凭据",
      payload: {
        name: response.schema,
        password: response.password,
        connectString: response.connectString,
        jdbcUrl: response.jdbcUrl,
        sqlplusCommand: buildSqlplusCommand(
          response.schema,
          response.connectString,
          response.password,
        ),
      },
    };
    await loadEnvironments();
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : "重置环境失败";
  } finally {
    actionPending.value = "";
  }
}

async function submitConfirmAction() {
  if (!confirmAction.value) {
    return;
  }

  const { type, schema } = confirmAction.value;
  confirmAction.value = null;

  if (type === "delete") {
    await deleteEnvironment(schema);
  } else if (type === "reset") {
    await resetEnvironment(schema);
  } else {
    await executeResetPassword(schema);
  }
}
</script>

<template>
  <div v-if="user" class="space-y-6">
    <div class="grid gap-4 md:grid-cols-3">
      <UCard v-for="card in summaryCards" :key="card.label" variant="subtle">
        <div class="flex items-start justify-between gap-4">
          <div>
            <p class="text-sm text-zinc-500 dark:text-zinc-400">
              {{ card.label }}
            </p>
            <p class="mt-2 break-all text-2xl font-semibold text-zinc-950 dark:text-zinc-50">
              {{ card.value }}
            </p>
          </div>

          <div
            class="flex h-11 w-11 items-center justify-center rounded-lg bg-primary/10 text-primary"
          >
            <UIcon :name="card.icon" class="size-5" />
          </div>
        </div>
      </UCard>
    </div>

    <UAlert
      v-if="errorMessage"
      color="error"
      variant="soft"
      icon="i-lucide-circle-alert"
      :description="errorMessage"
    />

    <UCard class="ring-default">
      <template #header>
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 class="text-lg font-semibold text-zinc-950 dark:text-zinc-50">我的环境</h2>
          </div>

          <div class="flex flex-wrap gap-2">
            <UButton
              color="primary"
              icon="i-lucide-plus"
              :loading="actionPending === 'create'"
              :disabled="pending || !canCreate"
              @click="createEnvironment"
            >
              创建环境
            </UButton>
            <UButton
              color="neutral"
              variant="soft"
              icon="i-lucide-refresh-cw"
              :loading="pending"
              @click="loadEnvironments"
            >
              刷新
            </UButton>
          </div>
        </div>
      </template>

      <UTable :data="environments" :columns="columns" :loading="pending" empty="当前还没有环境">
        <template #schema-cell="{ row }">
          <div>
            <p class="font-mono text-sm text-slate-950 dark:text-white">
              {{ row.original.schema }}
            </p>
            <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">
              quota {{ row.original.quotaMb }}MB
            </p>
          </div>
        </template>

        <template #status-cell="{ row }">
          <UBadge
            :color="row.original.status.includes('LOCK') ? 'warning' : 'success'"
            variant="soft"
          >
            {{ row.original.status }}
          </UBadge>
        </template>

        <template #createdAt-cell="{ row }">
          <span class="text-sm text-slate-600 dark:text-slate-300">
            {{ formatDate(row.original.createdAt) }}
          </span>
        </template>

        <template #connection-cell="{ row }">
          <UButton
            size="sm"
            color="neutral"
            variant="soft"
            icon="i-lucide-plug-zap"
            @click="openConnection(row.original)"
          >
            查看连接
          </UButton>
        </template>

        <template #actions-cell="{ row }">
          <div class="flex flex-wrap gap-2">
            <UButton
              size="sm"
              color="neutral"
              variant="soft"
              :loading="actionPending === `password:${row.original.schema}`"
              @click="confirmAction = { type: 'password', schema: row.original.schema }"
            >
              重置密码
            </UButton>
            <UButton
              size="sm"
              color="primary"
              variant="soft"
              :loading="actionPending === `reset:${row.original.schema}`"
              @click="openConfirm('reset', row.original.schema)"
            >
              重置环境
            </UButton>
            <UButton
              size="sm"
              color="error"
              variant="soft"
              :loading="actionPending === `delete:${row.original.schema}`"
              @click="openConfirm('delete', row.original.schema)"
            >
              删除
            </UButton>
          </div>
        </template>
      </UTable>
    </UCard>

    <UModal
      v-model:open="confirmOpen"
      :title="
        confirmAction?.type === 'delete'
          ? '删除环境'
          : confirmAction?.type === 'reset'
            ? '重置环境'
            : '重置密码'
      "
      :description="
        confirmAction
          ? `${confirmAction.schema}${confirmAction.type === 'delete' ? ' 将被直接删除。' : confirmAction.type === 'reset' ? ' 会被按同名 schema 重建。' : ' 会生成一条新的 Oracle 密码。'}`
          : ''
      "
    >
      <template #body>
        <UAlert
          color="warning"
          variant="soft"
          icon="i-lucide-triangle-alert"
          :description="
            confirmAction?.type === 'delete'
              ? '这会直接执行 DROP USER ... CASCADE。'
              : confirmAction?.type === 'reset'
                ? '现有对象会被清空并重新创建。'
                : '新密码只会在成功后展示一次。'
          "
        />
      </template>

      <template #footer>
        <div class="flex w-full justify-end gap-3">
          <UButton color="neutral" variant="soft" @click="confirmOpen = false"> 取消 </UButton>
          <UButton color="error" @click="submitConfirmAction">
            {{
              confirmAction?.type === "delete"
                ? "确认删除"
                : confirmAction?.type === "reset"
                  ? "确认重置"
                  : "确认重置密码"
            }}
          </UButton>
        </div>
      </template>
    </UModal>

    <SecretDialog
      :open="Boolean(dialogSecret)"
      :title="dialogSecret?.title ?? 'Oracle 凭据'"
      :secret="dialogSecret?.payload ?? null"
      @close="dialogSecret = null"
    />
  </div>
</template>
