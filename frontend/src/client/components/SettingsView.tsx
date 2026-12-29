import { AlertCircle, ChevronDown, Info, Loader2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { api } from "../api";
import { I18N } from "../i18n";
import type { ConfigField, ConfigSection, Lang } from "../types";

interface SettingsViewProps {
  mode: "runtime" | "messaging";
  lang: Lang;
  sections: ConfigSection[];
  fields: ConfigField[];
  onSaved: () => Promise<void>;
  onNotify: (msg: string, kind?: "ok" | "error") => void;
}

const RUNTIME_SECTIONS = ["runtime", "web_tools", "diagnostics"];
const MESSAGING_SECTIONS = ["messaging", "voice"];

export function SettingsView({
  mode,
  lang,
  sections,
  fields,
  onSaved,
  onNotify,
}: SettingsViewProps) {
  const t = I18N[lang];
  const allowedIds = mode === "runtime" ? RUNTIME_SECTIONS : MESSAGING_SECTIONS;

  const availableSections = useMemo(() => {
    return allowedIds
      .map((id) => sections.find((s) => s.id === id))
      .filter((s): s is ConfigSection => Boolean(s));
  }, [sections, mode]);

  const [activeSectionId, setActiveSectionId] = useState<string>(allowedIds[0]);
  const [values, setValues] = useState<Record<string, string>>({});
  const [dirtyKeys, setDirtyKeys] = useState<Set<string>>(new Set());
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);

  useEffect(() => {
    setActiveSectionId(allowedIds[0]);
    setShowAdvanced(false);
  }, [mode]);

  const sectionFields = useMemo(
    () => fields.filter((f) => f.section === activeSectionId && f.type !== "api_key_list"),
    [fields, activeSectionId],
  );

  const resetValues = () => {
    const next: Record<string, string> = {};
    for (const f of fields) {
      if (allowedIds.includes(f.section) && f.type !== "api_key_list") {
        next[f.key] = typeof f.value === "string" ? f.value : "";
      }
    }
    setValues(next);
    setDirtyKeys(new Set());
    setErrors([]);
  };

  useEffect(() => {
    resetValues();
  }, [fields, mode]);

  const handleFieldChange = (key: string, val: string) => {
    setValues((prev) => ({ ...prev, [key]: val }));
    setDirtyKeys((prev) => {
      const next = new Set(prev);
      next.add(key);
      return next;
    });
  };

  const handleSave = async () => {
    setSaving(true);
    setErrors([]);
    try {
      const payload: Record<string, unknown> = {};
      for (const key of dirtyKeys) {
        const f = fields.find((item) => item.key === key);
        if (!f || f.locked) continue;
        const raw = values[key] ?? "";
        if (f.secret && raw === "********") continue;
        payload[key] = raw.trim() === "" ? null : raw.trim();
      }
      const res = await api.applyConfig({ values: payload });
      if (!res.applied) {
        setErrors(res.errors || []);
        return;
      }
      await onSaved();
      setDirtyKeys(new Set());
      onNotify(t.common.savedToast, "ok");
    } catch (err) {
      setErrors([err instanceof Error ? err.message : t.common.errorTitle]);
    } finally {
      setSaving(false);
    }
  };

  const basicFields = sectionFields.filter((f) => !f.advanced);
  const advancedFields = sectionFields.filter((f) => f.advanced);

  const renderField = (field: ConfigField) => {
    const val = values[field.key] ?? "";
    const isBool = field.type === "bool" || field.type === "boolean";
    const isSelect = field.type === "select" || field.options.length > 0;
    const isNumber = field.type === "int" || field.type === "float" || field.type === "number";
    const checked = val.toLowerCase() === "true" || val === "1";

    return (
      <div
        key={field.key}
        className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-start justify-between gap-3 sm:gap-6"
      >
        <div className="min-w-0 flex-1">
          <div className="flex items-center flex-wrap gap-x-2 gap-y-0.5">
            <label
              htmlFor={`setting-${field.key}`}
              className="text-sm font-medium text-slate-900 dark:text-slate-100"
            >
              {field.label}
            </label>
            <span className="text-[11px] font-mono text-slate-400 dark:text-slate-500">
              {field.key}
            </span>
            {field.locked && (
              <span className="text-xs text-amber-700 dark:text-amber-400">
                · {t.common.lockedByEnv}
              </span>
            )}
            {field.restart_required && (
              <span className="text-xs text-slate-500 dark:text-slate-400">
                · {t.common.restartNote}
              </span>
            )}
          </div>
          {field.description && (
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed max-w-xl">
              {field.description}
            </p>
          )}
        </div>

        <div className="sm:w-72 shrink-0 flex sm:justify-end">
          {isBool ? (
            <button
              id={`setting-${field.key}`}
              type="button"
              role="switch"
              aria-checked={checked}
              disabled={field.locked}
              onClick={() => handleFieldChange(field.key, checked ? "false" : "true")}
              className="inline-flex items-center gap-2.5 disabled:opacity-50"
            >
              <span className="text-xs text-slate-600 dark:text-slate-400">
                {checked ? t.settings.enabled : t.settings.disabled}
              </span>
              <span
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                  checked
                    ? "bg-emerald-700 dark:bg-emerald-600"
                    : "bg-slate-300 dark:bg-slate-700"
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                    checked ? "translate-x-6" : "translate-x-1"
                  }`}
                />
              </span>
            </button>
          ) : isSelect ? (
            <select
              id={`setting-${field.key}`}
              value={val}
              disabled={field.locked}
              onChange={(e) => handleFieldChange(field.key, e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0E121A] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600/30 disabled:opacity-60"
            >
              {field.nullable && <option value="">{t.common.none}</option>}
              {field.options.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          ) : (
            <input
              id={`setting-${field.key}`}
              type={field.secret ? "password" : isNumber ? "number" : "text"}
              value={val}
              disabled={field.locked}
              placeholder={field.secret ? t.common.maskedHint : ""}
              onChange={(e) => handleFieldChange(field.key, e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0E121A] px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-600/30 disabled:opacity-60"
            />
          )}
        </div>
      </div>
    );
  };

  const tabLabel = (id: string, fallback: string) => {
    const map = t.settings.tabs as Record<string, string>;
    return map[id] || fallback;
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
          {mode === "runtime" ? t.settings.runtimeTitle : t.settings.messagingTitle}
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
          {mode === "runtime" ? t.settings.runtimeSubtitle : t.settings.messagingSubtitle}
        </p>
      </div>

      {mode === "messaging" && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#131720] p-4 flex items-start gap-3 text-sm text-slate-700 dark:text-slate-300">
          <Info className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0 mt-0.5" />
          <p className="leading-relaxed">{t.settings.cloudMessagingNotice}</p>
        </div>
      )}

      {errors.length > 0 && (
        <div className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 p-4 text-sm text-red-700 dark:text-red-300 space-y-1">
          {errors.map((e, i) => (
            <div key={i} className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{e}</span>
            </div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <nav className="lg:col-span-3 flex lg:flex-col gap-1 overflow-x-auto pb-1 lg:pb-0">
          {availableSections.map((sec) => {
            const active = sec.id === activeSectionId;
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => {
                  setActiveSectionId(sec.id);
                  setShowAdvanced(false);
                }}
                className={`text-left px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-900/60"
                    : "text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800/60 border border-transparent"
                }`}
              >
                {tabLabel(sec.id, sec.label)}
              </button>
            );
          })}
        </nav>

        <div className="lg:col-span-9 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131720] overflow-hidden">
          <div className="p-6 divide-y divide-slate-100 dark:divide-slate-800/80">
            {basicFields.length > 0 ? (
              basicFields.map(renderField)
            ) : (
              <div className="py-2 text-sm text-slate-500 dark:text-slate-400">
                {t.common.showAdvanced}
              </div>
            )}

            {advancedFields.length > 0 && (
              <div className="pt-4">
                <button
                  type="button"
                  onClick={() => setShowAdvanced((v) => !v)}
                  className="flex items-center justify-between w-full py-2 text-sm font-medium text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                >
                  <span>
                    {showAdvanced ? t.common.hideAdvanced : t.common.showAdvanced} ({advancedFields.length})
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 transition-transform ${showAdvanced ? "rotate-180" : ""}`}
                  />
                </button>
                {showAdvanced && (
                  <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800/80 divide-y divide-slate-100 dark:divide-slate-800/80">
                    {advancedFields.map(renderField)}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center justify-between gap-3 px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0F131B]">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {dirtyKeys.size > 0 ? t.common.unsavedChanges : t.common.allSaved}
            </span>
            <div className="flex items-center gap-2">
              {dirtyKeys.size > 0 && (
                <button
                  type="button"
                  onClick={resetValues}
                  disabled={saving}
                  className="px-3.5 py-2 text-xs font-medium rounded-lg text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                >
                  {t.common.reset}
                </button>
              )}
              <button
                type="button"
                onClick={handleSave}
                disabled={saving || dirtyKeys.size === 0}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white disabled:opacity-50 transition-colors whitespace-nowrap"
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {saving ? t.common.saving : t.common.save}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
