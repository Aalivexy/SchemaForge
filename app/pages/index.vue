<script setup lang="ts">
const { refreshAuthState } = useAuthState();

const user = await refreshAuthState();

if (!user) {
  await navigateTo("/login");
} else if (user.role === "admin") {
  await navigateTo("/admin/users");
} else {
  await navigateTo("/envs");
}
</script>

<template>
  <div />
</template>
