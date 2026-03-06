<script setup lang="ts">
import type { EnvironmentRecord, EnvironmentSecret, SessionUser } from '~~/shared/types'

const { refreshAuthState } = useAuthState()
const sessionUser = await refreshAuthState()

if (!sessionUser) {
  await navigateTo('/login')
}
else if (sessionUser.role !== 'user') {
  await navigateTo('/admin/users')
}

const user = computed<SessionUser | null>(() => sessionUser?.role === 'user' ? sessionUser : null)
const environments = ref<EnvironmentRecord[]>([])
const maxPerUser = ref(4)
const pending = ref(false)
const errorMessage = ref('')
const secret = ref<EnvironmentSecret | null>(null)

async function loadEnvironments() {
  pending.value = true
  errorMessage.value = ''

  try {
    const response = await $fetch<{ environments: EnvironmentRecord[], maxPerUser: number }>('/api/envs')
    environments.value = response.environments
    maxPerUser.value = response.maxPerUser
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '加载环境失败'
  }
  finally {
    pending.value = false
  }
}

if (user.value) {
  await loadEnvironments()
}

async function createEnvironment() {
  try {
    const response = await $fetch<EnvironmentSecret>('/api/envs', {
      method: 'POST'
    })

    secret.value = response
    await loadEnvironments()
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '创建环境失败'
  }
}

async function deleteEnvironment(schema: string) {
  if (!window.confirm(`确认删除环境 ${schema}？该操作会直接执行 DROP USER ... CASCADE。`)) {
    return
  }

  try {
    await $fetch(`/api/envs/${schema}`, {
      method: 'DELETE'
    })

    await loadEnvironments()
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '删除环境失败'
  }
}

async function resetPassword(schema: string) {
  try {
    const response = await $fetch<EnvironmentSecret>(`/api/envs/${schema}/password`, {
      method: 'POST'
    })

    secret.value = response
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '重置密码失败'
  }
}

async function resetEnvironment(schema: string) {
  if (!window.confirm(`确认重置环境 ${schema}？现有对象会被删除并按同名 schema 重建。`)) {
    return
  }

  try {
    const response = await $fetch<EnvironmentSecret>(`/api/envs/${schema}/reset`, {
      method: 'POST'
    })

    secret.value = response
    await loadEnvironments()
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '重置环境失败'
  }
}
</script>

<template>
  <div v-if="user" class="space-y-6">
    <section class="grid gap-4 lg:grid-cols-[0.9fr_1.1fr]">
      <div class="rounded-[2rem] border border-white/70 bg-white/90 p-6 shadow-sm shadow-slate-200/70">
        <p class="text-xs font-semibold uppercase tracking-[0.28em] text-amber-600">
          当前账号
        </p>
        <h2 class="mt-3 text-2xl font-semibold tracking-tight text-slate-950">
          {{ user.id }}
        </h2>
        <p class="mt-3 text-sm leading-6 text-slate-600">
          你最多可以拥有 {{ maxPerUser }} 个实验环境。环境信息直接从 Oracle 查询，平台不会额外存储 schema 元数据。
        </p>

        <div class="mt-6 flex flex-wrap gap-3">
          <UButton
            color="primary"
            icon="i-lucide-plus"
            :disabled="pending || environments.length >= maxPerUser"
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
            刷新列表
          </UButton>
        </div>
      </div>

      <div class="rounded-[2rem] border border-slate-200 bg-slate-950 p-6 text-white shadow-xl shadow-slate-300/40">
        <p class="text-xs font-semibold uppercase tracking-[0.28em] text-amber-300">
          连接说明
        </p>
        <h2 class="mt-3 text-2xl font-semibold tracking-tight">
          Oracle 密码只在操作完成后显示一次
        </h2>
        <ul class="mt-5 space-y-3 text-sm leading-6 text-slate-300">
          <li>创建环境后会返回 schema 名和初始密码。</li>
          <li>重置密码不会改变 schema 名，只会生成一条新密码。</li>
          <li>重置环境会删除旧 schema，再使用同名 schema 重建。</li>
        </ul>
      </div>
    </section>

    <p v-if="errorMessage" class="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
      {{ errorMessage }}
    </p>

    <section class="overflow-hidden rounded-[2rem] border border-white/70 bg-white/90 shadow-sm shadow-slate-200/70">
      <div class="border-b border-slate-200 px-6 py-4">
        <h2 class="text-lg font-semibold text-slate-950">
          我的环境
        </h2>
      </div>

      <div v-if="environments.length === 0" class="px-6 py-12 text-center text-sm text-slate-500">
        当前还没有环境，可以先创建一个 schema。
      </div>

      <div v-else class="overflow-x-auto">
        <table class="min-w-full divide-y divide-slate-200 text-sm">
          <thead class="bg-slate-50">
            <tr class="text-left text-slate-500">
              <th class="px-6 py-3 font-medium">Schema</th>
              <th class="px-6 py-3 font-medium">状态</th>
              <th class="px-6 py-3 font-medium">创建时间</th>
              <th class="px-6 py-3 font-medium">连接串</th>
              <th class="px-6 py-3 font-medium">操作</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            <tr v-for="environment in environments" :key="environment.schema" class="align-top">
              <td class="px-6 py-4">
                <p class="font-mono text-slate-950">
                  {{ environment.schema }}
                </p>
                <p class="mt-1 text-xs text-slate-500">
                  quota {{ environment.quotaMb }}MB
                </p>
              </td>
              <td class="px-6 py-4">
                <span class="inline-flex rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">
                  {{ environment.status }}
                </span>
              </td>
              <td class="px-6 py-4 text-slate-600">
                {{ environment.createdAt ?? '未知' }}
              </td>
              <td class="px-6 py-4">
                <p class="font-mono text-xs text-slate-700">
                  {{ environment.connectString }}
                </p>
                <p class="mt-1 max-w-md break-all font-mono text-xs text-slate-500">
                  {{ environment.jdbcUrl }}
                </p>
              </td>
              <td class="px-6 py-4">
                <div class="flex flex-wrap gap-2">
                  <UButton size="sm" color="neutral" variant="soft" @click="resetPassword(environment.schema)">
                    重置密码
                  </UButton>
                  <UButton size="sm" color="primary" variant="soft" @click="resetEnvironment(environment.schema)">
                    重置环境
                  </UButton>
                  <UButton size="sm" color="error" variant="soft" @click="deleteEnvironment(environment.schema)">
                    删除
                  </UButton>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <SecretDialog
      :open="Boolean(secret)"
      title="Oracle 凭据"
      :secret="secret ? {
        name: secret.schema,
        password: secret.password,
        connectString: secret.connectString,
        jdbcUrl: secret.jdbcUrl
      } : null"
      @close="secret = null"
    />
  </div>
</template>
