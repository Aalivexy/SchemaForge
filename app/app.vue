<script setup lang="ts">
import type { DropdownMenuItem } from '@nuxt/ui'
import { useAuthState } from '~/composables/useAuthState'

const runtimeConfig = useRuntimeConfig()

useHead({
  meta: [
    { name: 'viewport', content: 'width=device-width, initial-scale=1' }
  ],
  link: [
    { rel: 'icon', href: '/favicon.ico' }
  ],
  htmlAttrs: {
    lang: 'zh-CN'
  }
})

const title = runtimeConfig.public.appName
const description = 'SchemaForge 是面向 Oracle XE 11g 的自助数据库实验环境管理平台。'

useSeoMeta({
  title,
  description,
  ogTitle: title,
  ogDescription: description,
  twitterCard: 'summary_large_image'
})

const route = useRoute()
const { user, refreshAuthState, logout } = useAuthState()
const LOGIN_STORAGE_KEY = 'schemaforge:login'

await callOnce('auth-state', refreshAuthState)

const isLoginPage = computed(() => route.path === '/login')
const showShell = computed(() => Boolean(user.value) && !isLoginPage.value)
const canChangeOwnPassword = computed(() => Boolean(user.value))
const passwordModalOpen = ref(false)
const passwordPending = ref(false)
const passwordError = ref('')
const passwordForm = reactive({
  currentPassword: '',
  newPassword: '',
  confirmPassword: ''
})

const shellMeta = computed(() => {
  if (route.path.startsWith('/admin')) {
    return {
      title: '平台用户',
      icon: 'i-lucide-users-round'
    }
  }

  return {
    title: '我的环境',
    icon: 'i-lucide-database'
  }
})

function resetPasswordForm() {
  passwordError.value = ''
  passwordPending.value = false
  passwordForm.currentPassword = ''
  passwordForm.newPassword = ''
  passwordForm.confirmPassword = ''
}

function openPasswordModal() {
  resetPasswordForm()
  passwordModalOpen.value = true
}

function syncRememberedPassword(nextPassword: string) {
  if (!import.meta.client || !user.value) {
    return
  }

  const raw = localStorage.getItem(LOGIN_STORAGE_KEY)

  if (!raw) {
    return
  }

  try {
    const saved = JSON.parse(raw) as { id?: string, password?: string, rememberPassword?: boolean }

    if (saved.rememberPassword && saved.id === user.value.id) {
      localStorage.setItem(LOGIN_STORAGE_KEY, JSON.stringify({
        ...saved,
        password: nextPassword,
        rememberPassword: true
      }))
    }
  } catch {
    localStorage.removeItem(LOGIN_STORAGE_KEY)
  }
}

async function submitOwnPasswordChange() {
  passwordError.value = ''

  if (passwordForm.newPassword.length < 6) {
    passwordError.value = '新密码至少需要 6 位'
    return
  }

  if (passwordForm.newPassword !== passwordForm.confirmPassword) {
    passwordError.value = '两次输入的新密码不一致'
    return
  }

  passwordPending.value = true

  try {
    await $fetch('/api/auth/password', {
      method: 'POST',
      body: {
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword
      }
    })

    syncRememberedPassword(passwordForm.newPassword)
    passwordModalOpen.value = false
    resetPasswordForm()
  } catch (error) {
    passwordError.value = error instanceof Error ? error.message : '修改密码失败'
  } finally {
    passwordPending.value = false
  }
}

const userMenuItems = computed<DropdownMenuItem[][]>(() => {
  const actions: DropdownMenuItem[] = []

  if (canChangeOwnPassword.value) {
    actions.push({
      label: '修改密码',
      icon: 'i-lucide-key-round',
      onSelect: () => {
        openPasswordModal()
      }
    })
  }

  actions.push({
    label: '退出登录',
    icon: 'i-lucide-log-out',
    color: 'error',
    onSelect: () => {
      logout()
    }
  })

  return [[{
    type: 'label',
    label: user.value?.id ?? ''
  }], actions]
})
</script>

<template>
  <UApp>
    <div class="min-h-screen">
      <div
        v-if="showShell"
        class="min-h-screen"
      >
        <header class="border-b border-default bg-default/75 backdrop-blur">
          <div class="mx-auto flex h-16 max-w-[1600px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
            <div class="flex min-w-0 items-center gap-4">
              <NuxtLink
                to="/"
                class="flex min-w-0 items-center gap-3"
              >
                <div class="flex size-9 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                  <UIcon
                    name="i-simple-icons-nuxt"
                    class="size-4"
                  />
                </div>

                <div class="min-w-0">
                  <p class="truncate text-sm font-semibold text-highlighted">
                    SchemaForge
                  </p>
                  <p class="truncate text-xs text-muted">
                    Oracle XE 11g
                  </p>
                </div>
              </NuxtLink>

              <div class="hidden h-6 w-px bg-default lg:block" />

              <div class="hidden min-w-0 items-center gap-2 lg:flex">
                <UIcon
                  :name="shellMeta.icon"
                  class="size-4 text-muted"
                />
                <h1 class="truncate text-lg font-semibold text-highlighted">
                  {{ shellMeta.title }}
                </h1>
              </div>
            </div>

            <div class="flex shrink-0 items-center gap-2">
              <div class="flex min-w-0 items-center gap-2 rounded-lg border border-default bg-elevated/40 px-2.5 py-1.5 lg:hidden">
                <UIcon
                  :name="shellMeta.icon"
                  class="size-4 text-muted"
                />
                <span class="truncate text-sm font-medium text-highlighted">{{ shellMeta.title }}</span>
              </div>

              <UColorModeButton
                color="neutral"
                variant="ghost"
              />

              <UDropdownMenu
                :items="userMenuItems"
                :content="{ align: 'end', sideOffset: 8 }"
              >
                <UButton
                  color="neutral"
                  variant="ghost"
                  :label="user?.id"
                  icon="i-lucide-chevrons-up-down"
                  class="max-w-[220px]"
                />
              </UDropdownMenu>
            </div>
          </div>
        </header>

        <main class="mx-auto max-w-[1600px] px-4 py-6 sm:px-6 lg:px-8">
          <NuxtPage />
        </main>

        <UModal
          v-model:open="passwordModalOpen"
          title="修改平台密码"
          description="仅修改当前平台账号密码，不影响 Oracle 环境密码。"
        >
          <template #body>
            <div class="space-y-4">
              <div>
                <label class="mb-2 block text-sm font-medium text-zinc-700 dark:text-zinc-300">当前密码</label>
                <UInput
                  v-model="passwordForm.currentPassword"
                  type="password"
                  autocomplete="current-password"
                  icon="i-lucide-lock-keyhole"
                  class="w-full"
                />
              </div>

              <div>
                <label class="mb-2 block text-sm font-medium text-zinc-700 dark:text-zinc-300">新密码</label>
                <UInput
                  v-model="passwordForm.newPassword"
                  type="password"
                  autocomplete="new-password"
                  icon="i-lucide-key-round"
                  class="w-full"
                />
              </div>

              <div>
                <label class="mb-2 block text-sm font-medium text-zinc-700 dark:text-zinc-300">确认新密码</label>
                <UInput
                  v-model="passwordForm.confirmPassword"
                  type="password"
                  autocomplete="new-password"
                  icon="i-lucide-check-check"
                  class="w-full"
                  @keydown.enter="submitOwnPasswordChange"
                />
              </div>

              <UAlert
                v-if="passwordError"
                color="error"
                variant="soft"
                icon="i-lucide-circle-alert"
                :description="passwordError"
              />
            </div>
          </template>

          <template #footer>
            <div class="flex w-full justify-end gap-3">
              <UButton
                color="neutral"
                variant="soft"
                @click="passwordModalOpen = false"
              >
                取消
              </UButton>
              <UButton
                :loading="passwordPending"
                @click="submitOwnPasswordChange"
              >
                保存新密码
              </UButton>
            </div>
          </template>
        </UModal>
      </div>

      <div
        v-else
        class="min-h-screen"
      >
        <NuxtPage />
      </div>
    </div>
  </UApp>
</template>
