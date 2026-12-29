export type Lang = "th" | "en";

export type ViewId =
  | "overview"
  | "providers"
  | "models"
  | "runtime"
  | "messaging"
  | "integrations"
  | "code"
  | "guide";

export interface ConfigOption {
  value: string;
  label: string;
}

export interface ConfigSection {
  id: string;
  label: string;
  description: string;
  advanced: boolean;
}

export interface CredentialProjectionEntry {
  reference: number;
}

export interface CredentialProjection {
  revision: string | null;
  entries: CredentialProjectionEntry[];
}

export interface CredentialSubmissionEntry {
  retain?: number;
  value?: string;
}

export interface CredentialSubmission {
  revision: string | null;
  entries: CredentialSubmissionEntry[];
}

export interface ConfigField {
  key: string;
  label: string;
  section: string;
  type: string;
  value: string | CredentialProjection | null;
  configured: boolean;
  source: "process" | "managed_env" | "default";
  locked: boolean;
  nullable: boolean;
  secret: boolean;
  advanced: boolean;
  restart_required: boolean;
  session_sensitive: boolean;
  options: ConfigOption[];
  description: string;
}

export interface ProviderStatus {
  provider_id: string;
  display_name: string;
  website_url?: string;
  logo_filename?: string;
  kind: "remote" | "local" | "connected_account" | "custom";
  status: string;
  label?: string;
  base_url?: string;
  configuration_keys?: string[];
  missing_configuration_keys?: string[];
  settings_keys: string[];
  api_format?: "openai_chat" | "openai_responses" | "anthropic_messages";
  reasoning_format?: string;
  model_ids?: string[];
  api_keys?: CredentialProjection;
}

export interface CustomProvider {
  provider_id: string;
  display_name: string;
  base_url: string;
  api_keys: CredentialProjection;
  api_format: "openai_chat" | "openai_responses" | "anthropic_messages";
  reasoning_format: string;
  reasoning_history_format: string;
  model_ids: string[];
}

export interface AdminConfigResponse {
  sections: ConfigSection[];
  fields: ConfigField[];
  paths: { managed: string };
  provider_status: ProviderStatus[];
  custom_providers: CustomProvider[];
  custom_providers_locked: boolean;
  custom_reasoning_formats: Record<string, string[]>;
}

export interface AdminStatusResponse {
  status: string;
  instance_id: string;
  startup: {
    generation_id: number;
    catalog_revision: number;
    catalog: string;
    catalog_file: string;
    providers: Record<string, string>;
    code: { state: string };
    messaging: { state: string; message?: string; warning?: string };
    integrations: Record<string, { state: string; message?: string }>;
  };
  host: string;
  port: number;
  model: string;
  provider: string;
  pending_fields: string[];
  provider_status: ProviderStatus[];
  cached_models: Record<string, string[]>;
}

export interface ModelsResponse {
  models: string[];
  model_labels: Record<string, string>;
  failed_providers: string[];
}

export interface CredentialRowError {
  key: string;
  index: number;
  message: string;
  provider_id?: string;
}

export interface ApplyResponse {
  applied: boolean;
  valid: boolean;
  errors: string[];
  credential_row_errors?: CredentialRowError[];
  credential_checks?: Array<{
    key: string;
    index: number;
    status: string;
    message: string;
    provider_id?: string;
  }>;
  env_preview?: string;
  path?: string;
  pending_fields?: string[];
  custom_provider_id?: string | null;
  restart?: {
    required: boolean;
    automatic: boolean;
    admin_url: string | null;
    fields: string[];
  };
}

export interface LocalStatusResponse {
  provider_id: string;
  status: "reachable" | "offline" | "missing_url";
  label: string;
  base_url: string;
  status_code?: number;
  probe_path?: string;
  latency_ms: number | null;
  message?: string;
  error_type: string | null;
}

export interface ProviderTestResponse {
  provider_id: string;
  ok: boolean;
  models?: string[];
  message?: string;
}

export interface IntegrationStatus {
  connected?: boolean;
  completed?: boolean;
  disconnect_pending?: boolean;
  paths: Record<string, string>;
  update?: { state: string; message?: string } | null;
}

export interface CodeSession {
  id: string;
  cwd: string;
  model: string;
  reasoning_effort: string | null;
  mode: string;
  harness: string;
  title: string;
  context_used_tokens: number;
  revision: number;
  status: string;
  error: string | null;
  created_at: number;
  updated_at: number;
  provider_id: string;
  model_name: string;
}

export interface CodeItem {
  id: string;
  session_id: string;
  sequence: number;
  run_id: string;
  kind: string;
  title: string | null;
  text: string;
  detail: unknown;
  complete: boolean;
  html: string | null;
}

export interface CodeRun {
  id: string;
  session_id: string;
  text: string;
  model: string;
  reasoning_effort: string | null;
  mode: string;
  ordinal: number;
  status: string;
  stop_requested: boolean;
  error: string | null;
  created_at: number;
  finished_at: number | null;
}

export interface CodeBootstrapResponse {
  available: boolean;
  message: string;
  storage: { state: string };
  epoch: string;
  models: Array<{ id: string; label: string; provider_id: string; model_id: string }>;
  default_model: string;
}

export interface CodeDetailResponse {
  session: CodeSession;
  run: CodeRun | null;
  runs: CodeRun[];
  items: CodeItem[];
  epoch: string;
  version: number;
  cursor: number;
}

export interface ModelFallbackEntry {
  model: string;
  reasoning?: string;
  api_key_number?: number;
}
