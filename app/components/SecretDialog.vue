<script setup lang="ts">
interface SecretPayload {
  name: string
  password: string
  connectString?: string
  jdbcUrl?: string
}

const props = defineProps<{
  open: boolean
  title: string
  secret: SecretPayload | null
}>()

const emit = defineEmits<{
  close: []
}>()

const canRender = computed(() => props.open && props.secret)
</script>

<template>
  <div
    v-if="canRender"
    class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 px-4 py-6 backdrop-blur-sm"
    @click.self="emit('close')"
  >
    <div class="w-full max-w-2xl rounded-3xl border border-white/70 bg-white p-6 shadow-2xl shadow-slate-950/20">
      <div class="flex items-start justify-between gap-4">
        <div>
          <p class="text-xs font-semibold uppercase tracking-[0.28em] text-amber-600">
            一次性凭据
          </p>
          <h3 class="mt-2 text-xl font-semibold tracking-tight text-slate-950">
            {{ title }}
          </h3>
        </div>

        <button
          type="button"
          class="rounded-full border border-slate-200 p-2 text-slate-500 transition hover:border-slate-300 hover:text-slate-900"
          @click="emit('close')"
        >
          <UIcon name="i-lucide-x" class="h-4 w-4" />
        </button>
      </div>

      <p class="mt-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
        密码只会显示这一次，关闭后平台不会再保存明文。
      </p>

      <dl class="mt-6 space-y-4">
        <div class="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
          <dt class="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">
            用户名 / Schema
          </dt>
          <dd class="mt-2 font-mono text-sm text-slate-950">
            {{ secret?.name }}
          </dd>
        </div>

        <div class="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
          <dt class="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">
            密码
          </dt>
          <dd class="mt-2 font-mono text-sm text-slate-950">
            {{ secret?.password }}
          </dd>
        </div>

        <div
          v-if="secret?.connectString"
          class="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3"
        >
          <dt class="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">
            Connect String
          </dt>
          <dd class="mt-2 font-mono text-sm text-slate-950">
            {{ secret?.connectString }}
          </dd>
        </div>

        <div
          v-if="secret?.jdbcUrl"
          class="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3"
        >
          <dt class="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">
            JDBC URL
          </dt>
          <dd class="mt-2 break-all font-mono text-sm text-slate-950">
            {{ secret?.jdbcUrl }}
          </dd>
        </div>
      </dl>

      <div class="mt-6 flex justify-end">
        <UButton color="primary" @click="emit('close')">
          我已记录
        </UButton>
      </div>
    </div>
  </div>
</template>
