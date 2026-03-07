import type { SessionUser } from "~~/shared/types";

export function useAuthState() {
  const user = useState<SessionUser | null>("auth:user", () => null);

  async function refreshAuthState() {
    try {
      user.value = await $fetch<SessionUser>("/api/auth/me");
    } catch {
      user.value = null;
    }

    return user.value;
  }

  async function login(payload: { id: string; password: string }) {
    user.value = await $fetch<SessionUser>("/api/auth/login", {
      method: "POST",
      body: payload,
    });

    return user.value;
  }

  async function logout() {
    try {
      await $fetch("/api/auth/logout", { method: "POST" });
    } finally {
      user.value = null;
      await navigateTo("/login");
    }
  }

  return {
    user,
    login,
    logout,
    refreshAuthState,
  };
}
