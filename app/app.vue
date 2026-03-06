<script setup lang="ts">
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

const shellTitle = computed(() => {
  if (route.path.startsWith('/admin')) {
    return '用户管理'
  }

  if (route.path.startsWith('/envs')) {
    return '我的环境'
  }

  return 'SchemaForge'
})
</script>

<template>
  <UApp>
    <div class="min-h-screen">
      <header class="border-b border-slate-200/70 bg-white/80 backdrop-blur">
        <div class="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <div>
            <NuxtLink to="/" class="text-lg font-semibold tracking-tight text-slate-950">
              SchemaForge
            </NuxtLink>
            <p class="text-sm text-slate-500">
              Oracle XE 11g 实验环境管理平台
            </p>
          </div>

          <div class="flex items-center gap-3">
            <div v-if="user" class="hidden text-right sm:block">
              <p class="text-sm font-medium text-slate-900">
                {{ user.id }}
              </p>
              <p class="text-xs uppercase tracking-[0.24em] text-slate-500">
                {{ user.role }}
              </p>
            </div>

            <UButton
              v-if="user"
              color="neutral"
              variant="ghost"
              icon="i-lucide-log-out"
              @click="logout"
            >
              退出
            </UButton>
          </div>
        </div>
      </header>

      <main class="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div v-if="route.path !== '/login'" class="mb-8 rounded-3xl border border-white/70 bg-white/85 p-6 shadow-sm shadow-slate-200/70 backdrop-blur">
          <p class="text-xs font-semibold uppercase tracking-[0.3em] text-amber-600">
            {{ shellTitle }}
          </p>
          <h1 class="mt-3 text-3xl font-semibold tracking-tight text-slate-950">
            {{ shellTitle }}
          </h1>
        </div>

        <NuxtPage />
      </main>

      <footer class="border-t border-slate-200/70 bg-white/70">
        <div class="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-4 text-sm text-slate-500 sm:px-6 lg:px-8">
          <p>Nuxt + Nuxt UI + Drizzle/SQLite + Oracle Thick Mode</p>
          <p>© {{ new Date().getFullYear() }} SchemaForge</p>
        </div>
      </footer>
    </div>
  </UApp>
</template>
