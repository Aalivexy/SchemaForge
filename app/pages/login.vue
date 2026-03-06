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

async function submit() {
  pending.value = true
  errorMessage.value = ''

  try {
    const sessionUser = await login({
      id: form.id.trim(),
      password: form.password
    })

    await navigateTo(sessionUser.role === 'admin' ? '/admin/users' : '/envs')
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '登录失败'
  }
  finally {
    pending.value = false
  }
}
</script>

<template>
  <div class="mx-auto grid min-h-[70vh] max-w-6xl gap-8 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
    <section class="rounded-[2rem] border border-white/70 bg-white/90 p-8 shadow-lg shadow-slate-200/70 backdrop-blur">
      <p class="text-xs font-semibold uppercase tracking-[0.32em] text-amber-600">
        Oracle XE 11g
      </p>
      <h1 class="mt-4 max-w-2xl text-4xl font-semibold tracking-tight text-slate-950 sm:text-5xl">
        为数据库实验课准备的自助 schema 管理平台
      </h1>
      <p class="mt-6 max-w-2xl text-base leading-7 text-slate-600">
        平台账号直接使用学号登录。普通用户管理自己的 Oracle 环境，管理员负责导入用户和重置平台密码。
      </p>

      <div class="mt-8 grid gap-4 sm:grid-cols-3">
        <div class="rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <p class="text-sm font-medium text-slate-900">
            Oracle 环境
          </p>
          <p class="mt-2 text-sm leading-6 text-slate-600">
            每个环境都是独立 schema，默认可持久使用。
          </p>
        </div>

        <div class="rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <p class="text-sm font-medium text-slate-900">
            额度控制
          </p>
          <p class="mt-2 text-sm leading-6 text-slate-600">
            单环境 quota 默认 50MB，避免单用户占满实例空间。
          </p>
        </div>

        <div class="rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <p class="text-sm font-medium text-slate-900">
            一次性密码
          </p>
          <p class="mt-2 text-sm leading-6 text-slate-600">
            Oracle 密码只在创建和重置时显示一次，平台不保存明文。
          </p>
        </div>
      </div>
    </section>

    <section class="rounded-[2rem] border border-slate-200/80 bg-slate-950 p-8 text-white shadow-2xl shadow-amber-200/30">
      <p class="text-xs font-semibold uppercase tracking-[0.3em] text-amber-300">
        登录
      </p>
      <h2 class="mt-4 text-2xl font-semibold tracking-tight">
        使用学号和平台密码进入
      </h2>

      <form class="mt-8 space-y-5" @submit.prevent="submit">
        <label class="block">
          <span class="text-sm text-slate-300">学号 / ID</span>
          <input
            v-model="form.id"
            type="text"
            autocomplete="username"
            class="mt-2 w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-base text-white outline-none transition placeholder:text-slate-500 focus:border-amber-300"
            placeholder="例如 abc123"
          >
        </label>

        <label class="block">
          <span class="text-sm text-slate-300">平台密码</span>
          <input
            v-model="form.password"
            type="password"
            autocomplete="current-password"
            class="mt-2 w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-base text-white outline-none transition placeholder:text-slate-500 focus:border-amber-300"
            placeholder="输入平台密码"
          >
        </label>

        <p v-if="errorMessage" class="rounded-2xl border border-rose-400/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          {{ errorMessage }}
        </p>

        <UButton
          type="submit"
          color="primary"
          class="w-full justify-center"
          size="xl"
          :loading="pending"
        >
          登录
        </UButton>
      </form>

      <p v-if="user" class="mt-4 text-sm text-slate-400">
        当前会话用户：{{ user.id }}
      </p>
    </section>
  </div>
</template>
