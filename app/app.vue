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

await callOnce('auth-state', refreshAuthState)

const isLoginPage = computed(() => route.path === '/login')
const showShell = computed(() => Boolean(user.value) && !isLoginPage.value)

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

const userMenuItems = computed<DropdownMenuItem[][]>(() => [[{
  type: 'label',
  label: user.value?.id ?? ''
}], [{
  label: '退出登录',
  icon: 'i-lucide-log-out',
  color: 'error',
  onSelect: () => {
    logout()
  }
}]])
</script>

<template>
  <UApp>
    <div class="min-h-screen">
      <div v-if="showShell" class="min-h-screen">
        <header class="border-b border-default bg-default/75 backdrop-blur">
          <div class="mx-auto flex h-16 max-w-[1600px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
            <div class="flex min-w-0 items-center gap-4">
              <NuxtLink to="/" class="flex min-w-0 items-center gap-3">
                <div class="flex size-9 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                  <UIcon name="i-simple-icons-nuxt" class="size-4" />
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
                <UIcon :name="shellMeta.icon" class="size-4 text-muted" />
                <h1 class="truncate text-lg font-semibold text-highlighted">
                  {{ shellMeta.title }}
                </h1>
              </div>
            </div>

            <div class="flex shrink-0 items-center gap-2">
              <div class="flex min-w-0 items-center gap-2 rounded-lg border border-default bg-elevated/40 px-2.5 py-1.5 lg:hidden">
                <UIcon :name="shellMeta.icon" class="size-4 text-muted" />
                <span class="truncate text-sm font-medium text-highlighted">{{ shellMeta.title }}</span>
              </div>

              <UColorModeButton color="neutral" variant="ghost" />

              <UDropdownMenu :items="userMenuItems" :content="{ align: 'end', sideOffset: 8 }">
                <UButton
                  color="neutral"
                  variant="ghost"
                  :label="user?.id"
                  icon="i-lucide-chevrons-up-down"
                  class="max-w-[220px]"
                >
                </UButton>
              </UDropdownMenu>
            </div>
          </div>
        </header>

        <main class="mx-auto max-w-[1600px] px-4 py-6 sm:px-6 lg:px-8">
          <NuxtPage />
        </main>
      </div>

      <div v-else class="min-h-screen">
        <NuxtPage />
      </div>
    </div>
  </UApp>
</template>
