<script setup lang="ts">
import type { TableColumn } from '@nuxt/ui'
import type { CsvImportSummary, PlatformPasswordReset, PlatformUser } from '~~/shared/types'

const { refreshAuthState } = useAuthState()
const user = await refreshAuthState()

if (!user) {
  await navigateTo('/login')
} else if (user.role !== 'admin') {
  await navigateTo('/envs')
}

const users = ref<PlatformUser[]>([])
const importSummary = ref<CsvImportSummary | null>(null)
const errorMessage = ref('')
const loading = ref(false)
const actionPending = ref('')
const selectedFile = ref<File | null>(null)
const passwordSecret = ref<PlatformPasswordReset | null>(null)

const createForm = reactive({
  id: '',
  password: ''
})

const editForm = reactive({
  id: '',
  password: ''
})

const editUserId = ref<string | null>(null)
const deleteUserId = ref<string | null>(null)

const editOpen = computed({
  get: () => Boolean(editUserId.value),
  set: (value: boolean) => {
    if (!value) {
      editUserId.value = null
      editForm.id = ''
      editForm.password = ''
    }
  }
})

const deleteOpen = computed({
  get: () => Boolean(deleteUserId.value),
  set: (value: boolean) => {
    if (!value) {
      deleteUserId.value = null
    }
  }
})

const adminUserCount = computed(() => users.value.filter(item => item.role === 'admin').length)
const regularUserCount = computed(() => users.value.filter(item => item.role === 'user').length)

const columns: TableColumn<PlatformUser>[] = [
  {
    accessorKey: 'id',
    header: 'ID'
  },
  {
    accessorKey: 'role',
    header: '角色'
  },
  {
    accessorKey: 'createdAt',
    header: '创建时间'
  },
  {
    id: 'actions',
    header: '操作'
  }
]

async function loadUsers() {
  loading.value = true
  errorMessage.value = ''

  try {
    const response = await $fetch<{ users: PlatformUser[] }>('/api/admin/users')
    users.value = response.users
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '加载用户失败'
  } finally {
    loading.value = false
  }
}

if (user?.role === 'admin') {
  await loadUsers()
}

async function createUser() {
  actionPending.value = 'create'
  errorMessage.value = ''

  try {
    await $fetch('/api/admin/users', {
      method: 'POST',
      body: {
        id: createForm.id.trim(),
        password: createForm.password
      }
    })

    createForm.id = ''
    createForm.password = ''
    await loadUsers()
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '创建用户失败'
  } finally {
    actionPending.value = ''
  }
}

async function importCsv() {
  if (!selectedFile.value) {
    errorMessage.value = '请先选择 CSV 文件'
    return
  }

  actionPending.value = 'import'
  errorMessage.value = ''

  try {
    const formData = new FormData()
    formData.append('file', selectedFile.value)

    importSummary.value = await $fetch<CsvImportSummary>('/api/admin/users/import', {
      method: 'POST',
      body: formData
    })

    selectedFile.value = null
    await loadUsers()
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '导入失败'
  } finally {
    actionPending.value = ''
  }
}

function openEdit(userId: string) {
  editUserId.value = userId
  editForm.id = userId
  editForm.password = ''
}

async function submitEdit() {
  if (!editUserId.value) {
    return
  }

  actionPending.value = `edit:${editUserId.value}`
  errorMessage.value = ''

  try {
    await $fetch(`/api/admin/users/${editUserId.value}`, {
      method: 'PATCH',
      body: {
        password: editForm.password
      }
    })

    editOpen.value = false
    await loadUsers()
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '更新用户失败'
  } finally {
    actionPending.value = ''
  }
}

async function resetPassword(id: string) {
  actionPending.value = `reset:${id}`
  errorMessage.value = ''

  try {
    passwordSecret.value = await $fetch<PlatformPasswordReset>(`/api/admin/users/${id}/reset-password`, {
      method: 'POST'
    })
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '重置密码失败'
  } finally {
    actionPending.value = ''
  }
}

async function deleteUser() {
  if (!deleteUserId.value) {
    return
  }

  actionPending.value = `delete:${deleteUserId.value}`
  errorMessage.value = ''

  try {
    await $fetch(`/api/admin/users/${deleteUserId.value}`, {
      method: 'DELETE'
    })

    deleteOpen.value = false
    await loadUsers()
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '删除用户失败'
  } finally {
    actionPending.value = ''
  }
}
</script>

<template>
  <div
    v-if="user?.role === 'admin'"
    class="space-y-6"
  >
    <div class="grid gap-4 md:grid-cols-3">
      <UCard variant="subtle">
        <div class="flex items-start justify-between gap-4">
          <div>
            <p class="text-sm text-zinc-500 dark:text-zinc-400">
              普通用户
            </p>
            <p class="mt-2 text-2xl font-semibold text-zinc-950 dark:text-zinc-50">
              {{ regularUserCount }}
            </p>
          </div>

          <div class="flex h-11 w-11 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <UIcon
              name="i-lucide-users-round"
              class="size-5"
            />
          </div>
        </div>
      </UCard>

      <UCard variant="subtle">
        <div class="flex items-start justify-between gap-4">
          <div>
            <p class="text-sm text-zinc-500 dark:text-zinc-400">
              管理员
            </p>
            <p class="mt-2 text-2xl font-semibold text-zinc-950 dark:text-zinc-50">
              {{ adminUserCount }}
            </p>
          </div>

          <div class="flex h-11 w-11 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <UIcon
              name="i-lucide-shield-check"
              class="size-5"
            />
          </div>
        </div>
      </UCard>

      <UCard variant="subtle">
        <div class="flex items-start justify-between gap-4">
          <div>
            <p class="text-sm text-zinc-500 dark:text-zinc-400">
              最近导入
            </p>
            <p class="mt-3 text-sm text-zinc-950 dark:text-zinc-50">
              {{ importSummary ? `新增 ${importSummary.created}，更新 ${importSummary.updated}` : '暂无记录' }}
            </p>
          </div>

          <div class="flex h-11 w-11 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <UIcon
              name="i-lucide-upload"
              class="size-5"
            />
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

    <div class="grid gap-6 xl:grid-cols-[380px_minmax(0,1fr)]">
      <div class="space-y-6">
        <UCard>
          <template #header>
            <div>
              <h2 class="text-lg font-semibold text-zinc-950 dark:text-zinc-50">
                新建用户
              </h2>
            </div>
          </template>

          <div class="space-y-4">
            <div>
              <label class="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">用户 ID</label>
              <UInput
                v-model="createForm.id"
                placeholder="例如 202302811503"
              />
            </div>

            <div>
              <label class="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">初始密码</label>
              <UInput
                v-model="createForm.password"
                type="password"
                placeholder="输入平台密码"
              />
            </div>
          </div>

          <template #footer>
            <UButton
              color="primary"
              icon="i-lucide-user-plus"
              :loading="actionPending === 'create'"
              @click="createUser"
            >
              创建用户
            </UButton>
          </template>
        </UCard>

        <UCard>
          <template #header>
            <div>
              <h2 class="text-lg font-semibold text-zinc-950 dark:text-zinc-50">
                批量导入
              </h2>
            </div>
          </template>

          <div class="space-y-4">
            <UFileUpload
              v-model="selectedFile"
              accept=".csv,text/csv"
              label="选择 CSV 文件"
            />
          </div>

          <template #footer>
            <div class="flex flex-wrap gap-2">
              <UButton
                color="primary"
                icon="i-lucide-upload"
                :loading="actionPending === 'import'"
                @click="importCsv"
              >
                上传并导入
              </UButton>
            </div>
          </template>
        </UCard>
      </div>

      <UCard>
        <template #header>
          <div class="flex items-center justify-between gap-3">
            <h2 class="text-lg font-semibold text-zinc-950 dark:text-zinc-50">
              平台用户
            </h2>

            <UButton
              color="neutral"
              variant="soft"
              icon="i-lucide-refresh-cw"
              :loading="loading"
              @click="loadUsers"
            >
              刷新
            </UButton>
          </div>
        </template>

        <UTable
          :data="users"
          :columns="columns"
          :loading="loading"
          empty="当前没有平台用户"
        >
          <template #id-cell="{ row }">
            <span class="font-mono text-sm text-slate-950 dark:text-white">
              {{ row.original.id }}
            </span>
          </template>

          <template #role-cell="{ row }">
            <UBadge
              :color="row.original.role === 'admin' ? 'neutral' : 'success'"
              variant="soft"
            >
              {{ row.original.role }}
            </UBadge>
          </template>

          <template #createdAt-cell="{ row }">
            <span class="text-sm text-slate-600 dark:text-slate-300">
              {{ row.original.createdAt }}
            </span>
          </template>

          <template #actions-cell="{ row }">
            <div class="flex flex-wrap gap-2">
              <UButton
                size="sm"
                color="neutral"
                variant="soft"
                :disabled="row.original.role === 'admin'"
                :loading="actionPending === `edit:${row.original.id}`"
                @click="openEdit(row.original.id)"
              >
                编辑
              </UButton>
              <UButton
                size="sm"
                color="primary"
                variant="soft"
                :disabled="row.original.role === 'admin'"
                :loading="actionPending === `reset:${row.original.id}`"
                @click="resetPassword(row.original.id)"
              >
                重置密码
              </UButton>
              <UButton
                size="sm"
                color="error"
                variant="soft"
                :disabled="row.original.role === 'admin'"
                :loading="actionPending === `delete:${row.original.id}`"
                @click="deleteUserId = row.original.id"
              >
                删除
              </UButton>
            </div>
          </template>
        </UTable>
      </UCard>
    </div>

    <UModal
      v-model:open="editOpen"
      title="编辑用户"
      :description="editUserId ? `更新 ${editUserId} 的平台密码。` : ''"
    >
      <template #body>
        <div class="space-y-4">
          <div>
            <label class="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">用户 ID</label>
            <UInput
              v-model="editForm.id"
              disabled
            />
          </div>

          <div>
            <label class="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">新密码</label>
            <UInput
              v-model="editForm.password"
              type="password"
              placeholder="输入新平台密码"
            />
          </div>
        </div>
      </template>

      <template #footer>
        <div class="flex w-full justify-end gap-3">
          <UButton
            color="neutral"
            variant="soft"
            @click="editOpen = false"
          >
            取消
          </UButton>
          <UButton
            color="primary"
            :loading="Boolean(editUserId) && actionPending === `edit:${editUserId}`"
            @click="submitEdit"
          >
            保存
          </UButton>
        </div>
      </template>
    </UModal>

    <UModal
      v-model:open="deleteOpen"
      title="删除用户"
      :description="deleteUserId ? `${deleteUserId} 将从平台中删除，并级联删除该用户的所有 Oracle 环境。` : ''"
    >
      <template #body>
        <UAlert
          color="warning"
          variant="soft"
          icon="i-lucide-triangle-alert"
          description="该用户的平台会话会失效，已有 schema 也会一起删除。"
        />
      </template>

      <template #footer>
        <div class="flex w-full justify-end gap-3">
          <UButton
            color="neutral"
            variant="soft"
            @click="deleteOpen = false"
          >
            取消
          </UButton>
          <UButton
            color="error"
            :loading="Boolean(deleteUserId) && actionPending === `delete:${deleteUserId}`"
            @click="deleteUser"
          >
            确认删除
          </UButton>
        </div>
      </template>
    </UModal>

    <SecretDialog
      :open="Boolean(passwordSecret)"
      title="平台登录密码"
      :secret="passwordSecret ? { name: passwordSecret.id, password: passwordSecret.password } : null"
      @close="passwordSecret = null"
    />
  </div>
</template>
