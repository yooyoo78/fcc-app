import { AlertCircle, CheckCircle2, ChevronDown, ExternalLink, Loader2, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "../api";
import { I18N } from "../i18n";
import type {
  ConfigField,
  CredentialProjection,
  CredentialRowError,
  Lang,
  LocalStatusResponse,
  ProviderStatus,
} from "../types";
import {
  ApiKeyListEditor,
  projectionToRows,
  rowsToSubmission,
  type EditableKeyRow,
} from "./ApiKeyListEditor";
import { Drawer } from "./Overlay";

interface ProviderDrawerProps {
  lang: Lang;
  provider: ProviderStatus | null;
  fields: ConfigField[];
  onClose: () => void;
  onSaved: () => Promise<void>;
  onNotify: (msg: string, kind?: "ok" | "error") => void;
}

export function ProviderDrawer({
  lang,
  provider,
  fields,
  onClose,
  onSaved,
  onNotify,
}: ProviderDrawerProps) {
  const t = I18N[lang];
  const [keyRowsByField, setKeyRowsByField] = useState<Record<string, EditableKeyRow[]>>({});
  const [values, setValues] = useState<Record<string, string>>({});
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [localStatus, setLocalStatus] = useState<LocalStatusResponse | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [rowErrors, setRowErrors] = useState<CredentialRowError[]>([]);

  const providerFields = provider
    ? fields.filter((f) => provider.settings_keys.includes(f.key))
    : [];
  const keyFields = providerFields.filter((f) => f.type === "api_key_list");
  const basicFields = providerFields.filter((f) => f.type !== "api_key_list" && !f.advanced);
  const advancedFields = providerFields.filter((f) => f.type !== "api_key_list" && f.advanced);

  useEffect(() => {
    if (!provider) return;
    const nextKeys: Record<string, EditableKeyRow[]> = {};
    const nextVals: Record<string, string> = {};
    for (const f of providerFields) {
      if (f.type === "api_key_list") {
        nextKeys[f.key] = projectionToRows(f.value as CredentialProjection | null);
      } else {
        nextVals[f.key] = typeof f.value === "string" ? f.value : "";
      }
    }
    setKeyRowsByField(nextKeys);
    setValues(nextVals);
    setErrors([]);
    setRowErrors([]);
    setTestResult(null);
    setLocalStatus(null);
    setShowAdvanced(false);

    if (provider.kind === "local") {
      api
        .checkLocalProvider(provider.provider_id)
        .then(setLocalStatus)
        .catch(() => setLocalStatus(null));
    }
  }, [provider?.provider_id]);

  if (!provider) return null;

  const handleSave = async () => {
    setSaving(true);
    setErrors([]);
    setRowErrors([]);
    try {
      const payload: Record<string, unknown> = {};
      for (const f of keyFields) {
        if (f.locked) continue;
        const proj = f.value as CredentialProjection | null;
        payload[f.key] = rowsToSubmission(proj?.revision ?? null, keyRowsByField[f.key] ?? []);
      }
      for (const f of [...basicFields, ...advancedFields]) {
        if (f.locked) continue;
        const raw = values[f.key] ?? "";
        if (f.secret && raw === "********") continue;
        payload[f.key] = raw.trim() === "" ? null : raw.trim();
      }
      const res = await api.applyConfig({ values: payload });
      if (!res.applied) {
        setErrors(res.errors || []);
        setRowErrors(res.credential_row_errors || []);
        return;
      }
      await onSaved();
      onNotify(t.common.savedToast, "ok");
      onClose();
    } catch (err) {
      setErrors([err instanceof Error ? err.message : t.common.errorTitle]);
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await api.testProvider(provider.provider_id);
      if (res.ok) {
        setTestResult({
          ok: true,
          message: t.common.modelsFound(res.models?.length ?? 0),
        });
      } else {
        setTestResult({
          ok: false,
          message: res.message || t.common.errorTitle,
        });
      }
    } catch (err) {
      setTestResult({
        ok: false,
        message: err instanceof Error ? err.message : t.common.errorTitle,
      });
    } finally {
      setTesting(false);
    }
  };

  const statusText =
    provider.kind === "connected_account"
      ? t.common.disconnected
      : provider.status === "configured"
        ? t.common.configured
        : provider.status === "missing_key"
          ? t.common.missingKey
          : provider.status === "missing_url"
            ? t.common.missingUrl
            : t.common.missingConfig;

  return (
    <Drawer
      open={Boolean(provider)}
      onClose={onClose}
      closeLabel={t.common.close}
      title={provider.display_name}
      subtitle={
        <span>
          {provider.provider_id}
          <span className="mx-1.5 opacity-50">·</span>
          <span
            className={
              provider.status === "configured"
                ? "text-emerald-700 dark:text-emerald-400 font-medium"
                : "text-slate-500 dark:text-slate-400"
            }
          >
            {statusText}
          </span>
        </span>
      }
      headerLeading={
        provider.logo_filename ? (
          <div className="w-10 h-10 rounded-lg border border-slate-200 dark:border-slate-700 bg-white flex items-center justify-center p-1.5 shrink-0">
            <img
              src={`/admin_static/providers/${provider.logo_filename}`}
              alt=""
              className="w-full h-full object-contain"
              referrerPolicy="no-referrer"
            />
          </div>
        ) : undefined
      }
      footer={
        <>
          <div className="flex items-center gap-2">
            {provider.kind !== "connected_account" && (
              <button
                type="button"
                onClick={handleTest}
                disabled={testing || saving}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap"
              >
                {testing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5" />
                )}
                {testing ? t.common.testing : t.common.testConnection}
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium rounded-lg text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              {t.common.cancel}
            </button>
            {provider.kind !== "connected_account" && (
              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white disabled:opacity-50 transition-colors whitespace-nowrap"
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {saving ? t.common.saving : t.common.save}
              </button>
            )}
          </div>
        </>
      }
    >
      {provider.website_url && (
        <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
          <span className="text-xs text-slate-500 dark:text-slate-400 truncate">
            {provider.website_url}
          </span>
          <a
            href={provider.website_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline whitespace-nowrap shrink-0"
          >
            {t.providers.openSite}
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      )}

      {errors.length > 0 && (
        <div className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 p-3.5 text-sm text-red-700 dark:text-red-300 space-y-1">
          {errors.map((err, i) => (
            <div key={i} className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{err}</span>
            </div>
          ))}
        </div>
      )}

      {testResult && (
        <div
          className={`rounded-lg border p-3.5 text-sm flex items-start gap-2 ${
            testResult.ok
              ? "border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300"
              : "border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300"
          }`}
        >
          {testResult.ok ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <span>{testResult.message}</span>
        </div>
      )}

      {provider.kind === "local" && localStatus && (
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0E121A] px-4 py-3 text-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="font-medium text-slate-700 dark:text-slate-300">
              {t.providers.localCheck}
            </span>
            <span
              className={`text-xs font-medium ${
                localStatus.status === "reachable"
                  ? "text-emerald-700 dark:text-emerald-400"
                  : "text-amber-700 dark:text-amber-400"
              }`}
            >
              {localStatus.label}
              {localStatus.latency_ms !== null ? ` · ${localStatus.latency_ms} ms` : ""}
            </span>
          </div>
          {localStatus.message && (
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{localStatus.message}</p>
          )}
        </div>
      )}

      {provider.kind === "connected_account" ? (
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0E121A] p-4 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          {t.providers.connectedAccountNote}
        </div>
      ) : (
        <>
          {keyFields.map((field) => (
            <div key={field.key} className="space-y-2">
              <ApiKeyListEditor
                lang={lang}
                rows={keyRowsByField[field.key] ?? []}
                locked={field.locked}
                rowErrors={rowErrors.filter((e) => e.key === field.key)}
                onChange={(nextRows) =>
                  setKeyRowsByField((prev) => ({ ...prev, [field.key]: nextRows }))
                }
              />
              {field.description && (
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {field.description}
                </p>
              )}
            </div>
          ))}

          {basicFields.length > 0 && (
            <div className="space-y-4">
              {basicFields.map((field) => (
                <div key={field.key} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor={`drawer-${field.key}`}
                      className="text-sm font-medium text-slate-800 dark:text-slate-200"
                    >
                      {field.label}
                    </label>
                    {field.locked && (
                      <span className="text-xs text-amber-700 dark:text-amber-400">
                        {t.common.lockedByEnv}
                      </span>
                    )}
                  </div>
                  <input
                    id={`drawer-${field.key}`}
                    type={field.secret ? "password" : "text"}
                    value={values[field.key] ?? ""}
                    disabled={field.locked}
                    onChange={(e) =>
                      setValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                    }
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0E121A] px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600/30 dark:focus:ring-emerald-500/30 disabled:opacity-60"
                  />
                  {field.description && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                      {field.description}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}

          {advancedFields.length > 0 && (
            <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setShowAdvanced((v) => !v)}
                className="flex items-center justify-between w-full py-2 text-sm font-medium text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
              >
                <span>{t.providers.proxyTitle}</span>
                <ChevronDown
                  className={`w-4 h-4 transition-transform ${showAdvanced ? "rotate-180" : ""}`}
                />
              </button>
              {showAdvanced && (
                <div className="mt-3 space-y-4">
                  {advancedFields.map((field) => (
                    <div key={field.key} className="space-y-1.5">
                      <label
                        htmlFor={`drawer-${field.key}`}
                        className="text-sm font-medium text-slate-800 dark:text-slate-200"
                      >
                        {field.label}
                      </label>
                      <input
                        id={`drawer-${field.key}`}
                        type={field.secret ? "password" : "text"}
                        value={values[field.key] ?? ""}
                        disabled={field.locked}
                        placeholder={field.secret ? t.common.maskedHint : ""}
                        onChange={(e) =>
                          setValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                        }
                        className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0E121A] px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600/30 dark:focus:ring-emerald-500/30 disabled:opacity-60"
                      />
                      {field.description && (
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {field.description}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </Drawer>
  );
}
