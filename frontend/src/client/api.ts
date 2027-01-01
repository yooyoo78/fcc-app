import type {
  AdminConfigResponse,
  AdminStatusResponse,
  ApplyResponse,
  CodeBootstrapResponse,
  CodeDetailResponse,
  CodeRun,
  CodeSession,
  IntegrationStatus,
  LocalStatusResponse,
  ModelsResponse,
  ProviderTestResponse,
} from "./types";

export const API_BASE = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");
const ADMIN_TOKEN_KEY = "fcc-admin-6e0u3UzIPz8NsnYS8ppvJaIUm6mtiBGluagrEnYROH4";

export function getAdminToken(): string | null {
  try {
    const token = localStorage.getItem(ADMIN_TOKEN_KEY);
    return token ? token.trim() || null : null;
  } catch {
    return null;
  }
}

export function setAdminToken(token: string | null): void {
  try {
    if (token && token.trim()) {
      localStorage.setItem(ADMIN_TOKEN_KEY, token.trim());
    } else {
      localStorage.removeItem(ADMIN_TOKEN_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const token = getAdminToken();
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  const url = path.startsWith("http") ? path : `${API_BASE}${path}`;
  const response = await fetch(url, {
    ...options,
    cache: "no-store",
    headers,
  });
  if (!response.ok) {
    let detail = "";
    try {
      const payload = (await response.json()) as { detail?: string; error?: { message?: string } };
      detail = payload.detail || payload.error?.message || "";
    } catch {
      // Fallback to HTTP status text
    }
    const err = new Error(detail || `${response.status} ${response.statusText}`) as Error & {
      status?: number;
    };
    err.status = response.status;
    throw err;
  }
  return (await response.json()) as T;
}

export const api = {
  getConfig: () => request<AdminConfigResponse>("/admin/api/config"),
  applyConfig: (payload: {
    values?: Record<string, unknown>;
    custom_provider?: Record<string, unknown> | null;
  }) =>
    request<ApplyResponse>("/admin/api/config/apply", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  getStatus: () => request<AdminStatusResponse>("/admin/api/status"),
  getModels: () => request<ModelsResponse>("/admin/api/models"),
  refreshModels: () => request<ModelsResponse>("/admin/api/models/refresh", { method: "POST" }),
  checkLocalProvider: (providerId: string) =>
    request<LocalStatusResponse>(`/admin/api/providers/${encodeURIComponent(providerId)}/local-status`),
  testProvider: (providerId: string) =>
    request<ProviderTestResponse>(`/admin/api/providers/${encodeURIComponent(providerId)}/test`, {
      method: "POST",
      body: "{}",
    }),
  getIntegration: (id: string) =>
    request<IntegrationStatus>(`/admin/api/integrations/${encodeURIComponent(id)}`),
  runIntegrationAction: (id: string, action: "connect" | "disconnect" | "complete" | "refresh") =>
    request<IntegrationStatus>(`/admin/api/integrations/${encodeURIComponent(id)}/${action}`, {
      method: "POST",
    }),
  codeBootstrap: () => request<CodeBootstrapResponse>("/admin/api/code/bootstrap"),
  listCodeSessions: (query = "") =>
    request<{ sessions: CodeSession[]; epoch: string; cursor: number }>(
      `/admin/api/code/sessions?query=${encodeURIComponent(query)}&limit=25`,
    ),
  createCodeSession: (sessionId: string, cwd: string) =>
    request<CodeSession>("/admin/api/code/sessions", {
      method: "POST",
      body: JSON.stringify({ session_id: sessionId, cwd, harness: "codex" }),
    }),
  getCodeSession: (sessionId: string) =>
    request<CodeDetailResponse>(`/admin/api/code/sessions/${encodeURIComponent(sessionId)}`),
  updateCodeSession: (
    sessionId: string,
    payload: { expected_revision: number; title?: string; model?: string; reasoning_effort?: string | null },
  ) =>
    request<CodeSession>(`/admin/api/code/sessions/${encodeURIComponent(sessionId)}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  deleteCodeSession: (sessionId: string, expectedRevision: number) =>
    request<{ deleted: boolean }>(
      `/admin/api/code/sessions/${encodeURIComponent(sessionId)}?expected_revision=${expectedRevision}`,
      { method: "DELETE" },
    ),
  sendCodeTurn: (sessionId: string, operationId: string, expectedRevision: number, expectedEpoch: string, text: string) =>
    request<CodeRun>(`/admin/api/code/sessions/${encodeURIComponent(sessionId)}/turns`, {
      method: "POST",
      body: JSON.stringify({
        operation_id: operationId,
        expected_revision: expectedRevision,
        expected_epoch: expectedEpoch,
        text,
      }),
    }),
};
