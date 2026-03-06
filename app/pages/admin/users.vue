<script setup lang="ts">
import type { CsvImportSummary, PlatformPasswordReset, PlatformUser } from '~~/shared/types'

const { refreshAuthState } = useAuthState()
const user = await refreshAuthState()

if (!user) {
  await navigateTo('/login')
}
else if (user.role !== 'admin') {
  await navigateTo('/envs')
}

const users = ref<PlatformUser[]>([])
const importSummary = ref<CsvImportSummary | null>(null)
const errorMessage = ref('')
const pending = ref(false)
const selectedFile = ref<File | null>(null)
const passwordSecret = ref<PlatformPasswordReset | null>(null)

async function loadUsers() {
  pending.value = true
  errorMessage.value = ''

  try {
    const response = await $fetch<{ users: PlatformUser[] }>('/api/admin/users')
    users.value = response.users
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '加载用户失败'
  }
  finally {
    pending.value = false
  }
}

if (user?.role === 'admin') {
  await loadUsers()
}

function onFileChange(event: Event) {
  const input = event.target as HTMLInputElement
  selectedFile.value = input.files?.[0] ?? null
}

async function importCsv() {
  if (!selectedFile.value) {
    errorMessage.value = '请先选择 CSV 文件'
    return
  }

  pending.value = true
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
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '导入失败'
  }
  finally {
    pending.value = false
  }
}

async function resetPassword(id: string) {
  try {
    passwordSecret.value = await $fetch<PlatformPasswordReset>(`/api/admin/users/${id}/reset-password`, {
      method: 'POST'
    })
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '重置密码失败'
  }
}
</script>

<template>
  <div v-if="user?.role === 'admin'" class="space-y-6">
    <section class="grid gap-4 lg:grid-cols-[0.9fr_1.1fr]">
      <div class="rounded-[2rem] border border-white/70 bg-white/90 p-6 shadow-sm shadow-slate-200/70">
        <p class="text-xs font-semibold uppercase tracking-[0.28em] text-amber-600">
          CSV 导入
        </p>
        <h2 class="mt-3 text-2xl font-semibold tracking-tight text-slate-950">
          导入普通用户
        </h2>
        <p class="mt-3 text-sm leading-6 text-slate-600">
          CSV 只支持 `id,password` 两列。重复 `id` 会报错，已存在用户会覆盖平台密码，不会删除未出现在 CSV 中的用户。
        </p>

        <div class="mt-6 rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-4 py-5">
          <input
            type="file"
            accept=".csv,text/csv"
            class="block w-full text-sm text-slate-600 file:mr-4 file:rounded-full file:border-0 file:bg-slate-900 file:px-4 file:py-2 file:text-sm file:font-medium file:text-white"
            @change="onFileChange"
          >
        </div>

        <div class="mt-6 flex flex-wrap gap-3">
          <UButton color="primary" :loading="pending" @click="importCsv">
            上传并导入
          </UButton>
          <UButton color="neutral" variant="soft" :loading="pending" @click="loadUsers">
            刷新用户
          </UButton>
        </div>
      </div>

      <div class="rounded-[2rem] border border-slate-200 bg-slate-950 p-6 text-white shadow-xl shadow-slate-300/40">
        <p class="text-xs font-semibold uppercase tracking-[0.28em] text-amber-300">
          规则
        </p>
        <ul class="mt-4 space-y-3 text-sm leading-6 text-slate-300">
          <li>管理员账号只通过环境变量初始化，不允许经由 CSV 导入。</li>
          <li>普通用户登录账号就是学号或实验账号 ID，只允许小写字母和数字。</li>
          <li>管理员页面只管理平台用户，不创建也不操作 Oracle 环境。</li>
        </ul>

        <div v-if="importSummary" class="mt-6 rounded-2xl border border-emerald-400/20 bg-emerald-500/10 px-4 py-4">
          <p class="text-sm font-medium text-emerald-200">
            最近一次导入完成
          </p>
          <p class="mt-2 text-sm text-emerald-100">
            共 {{ importSummary.total }} 行，新增 {{ importSummary.created }} 个用户，更新 {{ importSummary.updated }} 个用户。
          </p>
        </div>
      </div>
    </section>

    <p v-if="errorMessage" class="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
      {{ errorMessage }}
    </p>

    <section class="overflow-hidden rounded-[2rem] border border-white/70 bg-white/90 shadow-sm shadow-slate-200/70">
      <div class="border-b border-slate-200 px-6 py-4">
        <h2 class="text-lg font-semibold text-slate-950">
          平台用户
        </h2>
      </div>

      <div class="overflow-x-auto">
        <table class="min-w-full divide-y divide-slate-200 text-sm">
          <thead class="bg-slate-50">
            <tr class="text-left text-slate-500">
              <th class="px-6 py-3 font-medium">ID</th>
              <th class="px-6 py-3 font-medium">角色</th>
              <th class="px-6 py-3 font-medium">创建时间</th>
              <th class="px-6 py-3 font-medium">操作</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            <tr v-for="row in users" :key="row.id">
              <td class="px-6 py-4 font-mono text-slate-950">
                {{ row.id }}
              </td>
              <td class="px-6 py-4">
                <span
                  class="inline-flex rounded-full px-3 py-1 text-xs font-medium"
                  :class="row.role === 'admin' ? 'bg-slate-900 text-white' : 'bg-amber-50 text-amber-700'"
                >
                  {{ row.role }}
                </span>
              </td>
              <td class="px-6 py-4 text-slate-600">
                {{ row.createdAt }}
              </td>
              <td class="px-6 py-4">
                <UButton
                  size="sm"
                  color="primary"
                  variant="soft"
                  :disabled="row.role === 'admin'"
                  @click="resetPassword(row.id)"
                >
                  重置平台密码
                </UButton>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <SecretDialog
      :open="Boolean(passwordSecret)"
      title="平台登录密码"
      :secret="passwordSecret ? { name: passwordSecret.id, password: passwordSecret.password } : null"
      @close="passwordSecret = null"
    />
  </div>
</template>
