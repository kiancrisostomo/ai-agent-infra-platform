import { apiFetch, setTokens } from "./client";
import type { AuthTokens, LoginRequest, User } from "@/types";

export async function login(email: string, password: string): Promise<AuthTokens> {
  const tokens = await apiFetch<AuthTokens>("/api/v1/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
  setTokens(tokens.access_token, tokens.refresh_token);
  return tokens;
}

export async function register(
  email: string,
  password: string,
  full_name: string,
): Promise<User> {
  return apiFetch<User>("/api/v1/auth/register", {
    method: "POST",
    body: JSON.stringify({ email, password, full_name }),
  });
}

export async function getMe(): Promise<User> {
  return apiFetch<User>("/api/v1/auth/me");
}

export async function createApiKey(name: string) {
  return apiFetch("/api/v1/auth/api-keys", {
    method: "POST",
    body: JSON.stringify({ name }),
  });
}

export async function listApiKeys() {
  return apiFetch<unknown[]>("/api/v1/auth/api-keys");
}

export async function revokeApiKey(keyId: string) {
  return apiFetch(`/api/v1/auth/api-keys/${keyId}`, { method: "DELETE" });
}
