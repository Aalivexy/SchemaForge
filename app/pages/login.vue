<script setup lang="ts">
const { user, login, refreshAuthState } = useAuthState()

const existingUser = await refreshAuthState()

if (existingUser) {
  await navigateTo(existingUser.role === 'admin' ? '/admin/users' : '/envs')
}

const form = reactive({
  id: '',
  password: ''
})

const pending = ref(false)
const errorMessage = ref('')
const rememberPassword = ref(false)

const LOGIN_STORAGE_KEY = 'schemaforge:login'

onMounted(() => {
  const raw = localStorage.getItem(LOGIN_STORAGE_KEY)

  if (!raw) {
    return
  }

  try {
    const saved = JSON.parse(raw) as { id?: string, password?: string, rememberPassword?: boolean }

    if (saved.rememberPassword) {
      form.id = saved.id ?? ''
      form.password = saved.password ?? ''
      rememberPassword.value = true
    }
  } catch {
    localStorage.removeItem(LOGIN_STORAGE_KEY)
  }
})

async function submit() {
  pending.value = true
  errorMessage.value = ''

  try {
    const sessionUser = await login({
      id: form.id.trim(),
      password: form.password
    })

    if (rememberPassword.value) {
      localStorage.setItem(LOGIN_STORAGE_KEY, JSON.stringify({
        id: form.id.trim(),
        password: form.password,
        rememberPassword: true
      }))
    } else {
      localStorage.removeItem(LOGIN_STORAGE_KEY)
    }

    await navigateTo(sessionUser.role === 'admin' ? '/admin/users' : '/envs')
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '登录失败'
  } finally {
    pending.value = false
  }
}
</script>

<template>
  <div class="mx-auto flex min-h-screen w-full max-w-md items-center px-4 py-10 sm:px-6">
    <form
      class="w-full"
      @submit.prevent="submit"
    >
      <UCard>
        <template #header>
          <div class="space-y-5">
            <div class="flex items-center justify-between gap-3">
              <div class="flex items-center gap-3">
                <div class="flex h-10 w-10 items-center justify-center rounded-md bg-primary/10 text-primary">
                  <UIcon
                    name="i-simple-icons-nuxt"
                    class="h-4 w-4"
                  />
                </div>

                <div>
                  <p class="text-base font-semibold text-zinc-950 dark:text-zinc-50">
                    SchemaForge
                  </p>
                  <p class="text-sm text-zinc-500 dark:text-zinc-400">
                    Oracle XE 11g 实验环境管理平台
                  </p>
                </div>
              </div>

              <UColorModeButton
                color="neutral"
                variant="ghost"
              />
            </div>

            <div>
              <p class="text-sm font-medium text-zinc-500 dark:text-zinc-400">
                登录
              </p>
              <h2 class="mt-1 text-2xl font-semibold text-zinc-950 dark:text-zinc-50">
                进入平台
              </h2>
            </div>
          </div>
        </template>

        <div class="space-y-5">
          <div>
            <label class="mb-2 block text-sm font-medium text-zinc-700 dark:text-zinc-300">学号 / ID</label>
            <UInput
              v-model="form.id"
              size="lg"
              icon="i-lucide-user-round"
              autocomplete="username"
              placeholder="例如 abc123"
              class="w-full"
            />
          </div>

          <div>
            <label class="mb-2 block text-sm font-medium text-zinc-700 dark:text-zinc-300">平台密码</label>
            <UInput
              v-model="form.password"
              size="lg"
              type="password"
              icon="i-lucide-key-round"
              autocomplete="current-password"
              placeholder="输入平台密码"
              class="w-full"
            />
          </div>

          <UCheckbox
            v-model="rememberPassword"
            label="记住密码"
          />

          <UAlert
            v-if="errorMessage"
            color="error"
            variant="soft"
            icon="i-lucide-circle-alert"
            :description="errorMessage"
          />
        </div>

        <template #footer>
          <UButton
            type="submit"
            color="primary"
            class="w-full justify-center"
            size="lg"
            :loading="pending"
          >
            登录
          </UButton>
        </template>
      </UCard>
    </form>
  </div>
</template>
