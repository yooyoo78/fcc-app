import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Loader2,
  Plus,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { api } from "../api";
import { I18N } from "../i18n";
import type {
  ConfigField,
  Lang,
  ModelFallbackEntry,
  ModelsResponse,
} from "../types";
import { ModelSelect } from "./ModelSelect";

interface ModelRoutingViewProps {
  lang: Lang;
  fields: ConfigField[];
  models: ModelsResponse;
  onRefreshModels: () => Promise<void>;
  onSaved: () => Promise<void>;
  onNotify: (msg: string, kind?: "ok" | "error") => void;
}

type RoutingTab = "default" | "overrides" | "fallbacks";

const TIER_PAIRS: Array<{ label: string; modelKey: string; reasoningKey: string }> = [
  { label: "Claude Fable", modelKey: "MODEL_FABLE", reasoningKey: "REASONING_FABLE" },
  { label: "Claude Opus", modelKey: "MODEL_OPUS", reasoningKey: "REASONING_OPUS" },
  { label: "Claude Sonnet", modelKey: "MODEL_SONNET", reasoningKey: "REASONING_SONNET" },
  { label: "Claude Haiku", modelKey: "MODEL_HAIKU", reasoningKey: "REASONING_HAIKU" },
];

const MANAGED_KEYS = [
  "MODEL",
  "REASONING_POLICY",
  "MODEL_FABLE",
  "REASONING_FABLE",
  "MODEL_OPUS",
  "REASONING_OPUS",
  "MODEL_SONNET",
  "REASONING_SONNET",
  "MODEL_HAIKU",
  "REASONING_HAIKU",
  "MODEL_FALLBACKS",
];

function parseFallbacks(raw: string | null | undefined): ModelFallbackEntry[] {
  if (!raw || !raw.trim()) return [];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed
        .filter((item): item is ModelFallbackEntry => Boolean(item && typeof item === "object"))
        .map((item) => ({
          model: typeof item.model === "string" ? item.model : "",
          reasoning: typeof item.reasoning === "string" ? item.reasoning : "",
          api_key_number:
            typeof item.api_key_number === "number" && item.api_key_number >= 1
              ? item.api_key_number
              : undefined,
        }));
    }
  } catch {
    // Try comma-separated fallback format
  }
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((model) => ({ model }));
}

export function ModelRoutingView({
  lang,
  fields,
  models,
  onRefreshModels,
  onSaved,
  onNotify,
}: ModelRoutingViewProps) {
  const t = I18N[lang];
  const [tab, setTab] = useState<RoutingTab>("default");
  const [values, setValues] = useState<Record<string, string>>({});
  const [fallbacks, setFallbacks] = useState<ModelFallbackEntry[]>([]);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);

  const fieldMap = useMemo(
    () => new Map(fields.map((f) => [f.key, f])),
    [fields],
  );

  const resetFromFields = () => {
    const next: Record<string, string> = {};
    for (const key of MANAGED_KEYS) {
      if (key === "MODEL_FALLBACKS") continue;
      const f = fieldMap.get(key);
      next[key] = typeof f?.value === "string" ? f.value : "";
    }
    setValues(next);
    const fbField = fieldMap.get("MODEL_FALLBACKS");
    setFallbacks(parseFallbacks(typeof fbField?.value === "string" ? fbField.value : ""));
    setDirty(false);
    setErrors([]);
  };

  useEffect(() => {
    resetFromFields();
  }, [fields]);

  const reasoningOptions = useMemo(() => {
    const f = fieldMap.get("REASONING_POLICY");
    if (f && f.options.length > 0) return f.options;
    return [
      { value: "off", label: "off" },
      { value: "minimal", label: "minimal" },
      { value: "low", label: "low" },
      { value: "medium", label: "medium" },
      { value: "high", label: "high" },
      { value: "max", label: "max" },
      { value: "client", label: "client" },
    ];
  }, [fieldMap]);

  const updateValue = (key: string, val: string) => {
    setValues((prev) => ({ ...prev, [key]: val }));
    setDirty(true);
  };

  const updateFallback = (index: number, patch: Partial<ModelFallbackEntry>) => {
    setFallbacks((prev) => prev.map((row, i) => (i === index ? { ...row, ...patch } : row)));
    setDirty(true);
  };

  const moveFallback = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    setFallbacks((prev) => {
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(target, 0, item);
      return copy;
    });
    setDirty(true);
  };

  const removeFallback = (index: number) => {
    setFallbacks((prev) => prev.filter((_, i) => i !== index));
    setDirty(true);
  };

  const handleSave = async () => {
    setSaving(true);
    setErrors([]);
    try {
      const payload: Record<string, unknown> = {};
      for (const key of MANAGED_KEYS) {
        const f = fieldMap.get(key);
        if (f?.locked) continue;
        if (key === "MODEL_FALLBACKS") {
          const clean = fallbacks
            .filter((r) => r.model.trim())
            .map((r) => ({
              model: r.model.trim(),
              ...(r.reasoning ? { reasoning: r.reasoning } : {}),
              ...(r.api_key_number && r.api_key_number >= 1
                ? { api_key_number: r.api_key_number }
                : {}),
            }));
          payload[key] = clean.length > 0 ? JSON.stringify(clean) : null;
        } else {
          const val = (values[key] ?? "").trim();
          payload[key] = val === "" ? null : val;
        }
      }
      const res = await api.applyConfig({ values: payload });
      if (!res.applied) {
        setErrors(res.errors || []);
        return;
      }
      await onSaved();
      setDirty(false);
      onNotify(t.common.savedToast, "ok");
    } catch (err) {
      setErrors([err instanceof Error ? err.message : t.common.errorTitle]);
    } finally {
      setSaving(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefreshModels();
    } finally {
      setRefreshing(false);
    }
  };

  const tabs: Array<{ id: RoutingTab; label: string }> = [
    { id: "default", label: t.models.tabs.default },
    { id: "overrides", label: t.models.tabs.overrides },
    { id: "fallbacks", label: t.models.tabs.fallbacks },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            {t.models.title}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
            {t.models.subtitle}
          </p>
        </div>
        <button
          type="button"
          onClick={handleRefresh}
          disabled={refreshing}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131720] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
          {refreshing ? t.common.refreshing : t.models.refreshCatalog}
        </button>
      </div>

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
        {/* Side list sub-navigation */}
        <nav className="lg:col-span-3 flex lg:flex-col gap-1 overflow-x-auto pb-1 lg:pb-0">
          {tabs.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`text-left px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-900/60"
                    : "text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800/60 border border-transparent"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Active tab panel */}
        <div className="lg:col-span-9 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131720] overflow-hidden">
          <div className="p-6 space-y-6">
            {tab === "default" && (
              <>
                <div>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    {t.models.defaultModelHeading}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {t.models.catalogHint}
                  </p>
                </div>

                <div className="space-y-5">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="routing-default-model"
                      className="text-sm font-medium text-slate-800 dark:text-slate-200"
                    >
                      Default Model (MODEL)
                    </label>
                    <ModelSelect
                      id="routing-default-model"
                      value={values.MODEL ?? ""}
                      onChange={(v) => updateValue("MODEL", v)}
                      models={models.models}
                      modelLabels={models.model_labels}
                      placeholder={t.models.selectModelPlaceholder}
                      disabled={fieldMap.get("MODEL")?.locked}
                      clearLabel={t.common.clear}
                    />
                    {fieldMap.get("MODEL")?.description && (
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {fieldMap.get("MODEL")?.description}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5 max-w-sm">
                    <label
                      htmlFor="routing-default-reasoning"
                      className="text-sm font-medium text-slate-800 dark:text-slate-200"
                    >
                      Reasoning Policy (REASONING_POLICY)
                    </label>
                    <select
                      id="routing-default-reasoning"
                      value={values.REASONING_POLICY ?? ""}
                      disabled={fieldMap.get("REASONING_POLICY")?.locked}
                      onChange={(e) => updateValue("REASONING_POLICY", e.target.value)}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0E121A] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600/30 disabled:opacity-60"
                    >
                      <option value="">{t.common.none}</option>
                      {reasoningOptions.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </>
            )}

            {tab === "overrides" && (
              <>
                <div>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    {t.models.overridesHeading}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {t.models.catalogHint}
                  </p>
                </div>

                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {TIER_PAIRS.map((tier) => (
                    <div
                      key={tier.modelKey}
                      className="py-4 first:pt-0 last:pb-0 grid grid-cols-1 md:grid-cols-12 gap-4 items-end"
                    >
                      <div className="md:col-span-8 space-y-1.5">
                        <label
                          htmlFor={`override-${tier.modelKey}`}
                          className="text-sm font-medium text-slate-800 dark:text-slate-200"
                        >
                          {tier.label}
                          <span className="ml-2 text-xs font-mono font-normal text-slate-400">
                            {tier.modelKey}
                          </span>
                        </label>
                        <ModelSelect
                          id={`override-${tier.modelKey}`}
                          value={values[tier.modelKey] ?? ""}
                          onChange={(v) => updateValue(tier.modelKey, v)}
                          models={models.models}
                          modelLabels={models.model_labels}
                          placeholder={t.models.selectModelPlaceholder}
                          allowClear
                          clearLabel={t.common.clear}
                          disabled={fieldMap.get(tier.modelKey)?.locked}
                        />
                      </div>
                      <div className="md:col-span-4 space-y-1.5">
                        <label
                          htmlFor={`override-${tier.reasoningKey}`}
                          className="text-xs font-medium text-slate-600 dark:text-slate-400"
                        >
                          {t.models.fallbackEffort}
                        </label>
                        <select
                          id={`override-${tier.reasoningKey}`}
                          value={values[tier.reasoningKey] ?? ""}
                          disabled={fieldMap.get(tier.reasoningKey)?.locked}
                          onChange={(e) => updateValue(tier.reasoningKey, e.target.value)}
                          className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0E121A] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600/30 disabled:opacity-60"
                        >
                          <option value="">{t.common.defaultSource}</option>
                          {reasoningOptions.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}

            {tab === "fallbacks" && (
              <>
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                      {t.models.fallbacksHeading}
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {t.models.catalogHint}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setFallbacks((prev) => [...prev, { model: "" }]);
                      setDirty(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {t.models.addFallback}
                  </button>
                </div>

                {fallbacks.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                    {t.models.fallbacksEmpty}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {fallbacks.map((row, idx) => (
                      <div
                        key={idx}
                        className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-[#0E121A] p-3.5 grid grid-cols-1 md:grid-cols-12 gap-3 items-center"
                      >
                        <div className="md:col-span-6">
                          <ModelSelect
                            value={row.model}
                            onChange={(v) => updateFallback(idx, { model: v })}
                            models={models.models}
                            modelLabels={models.model_labels}
                            placeholder={t.models.selectModelPlaceholder}
                            clearLabel={t.common.clear}
                          />
                        </div>
                        <div className="md:col-span-2">
                          <select
                            value={row.reasoning ?? ""}
                            onChange={(e) => updateFallback(idx, { reasoning: e.target.value })}
                            aria-label={t.models.fallbackEffort}
                            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131720] px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
                          >
                            <option value="">{t.models.fallbackEffort}</option>
                            {reasoningOptions.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="md:col-span-2">
                          <input
                            type="number"
                            min={1}
                            placeholder={t.models.fallbackKey}
                            value={row.api_key_number ?? ""}
                            onChange={(e) => {
                              const num = Number.parseInt(e.target.value, 10);
                              updateFallback(idx, {
                                api_key_number: Number.isFinite(num) && num >= 1 ? num : undefined,
                              });
                            }}
                            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131720] px-2.5 py-2 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
                          />
                        </div>
                        <div className="md:col-span-2 flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => moveFallback(idx, -1)}
                            disabled={idx === 0}
                            aria-label={t.common.moveUp}
                            className="p-1.5 rounded text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-800 disabled:opacity-30"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveFallback(idx, 1)}
                            disabled={idx === fallbacks.length - 1}
                            aria-label={t.common.moveDown}
                            className="p-1.5 rounded text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-800 disabled:opacity-30"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeFallback(idx)}
                            aria-label={t.common.remove}
                            className="p-1.5 rounded text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>

          {/* Save bar */}
          <div className="flex items-center justify-between gap-3 px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0F131B]">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {dirty ? t.common.unsavedChanges : t.common.allSaved}
            </span>
            <div className="flex items-center gap-2">
              {dirty && (
                <button
                  type="button"
                  onClick={resetFromFields}
                  disabled={saving}
                  className="px-3.5 py-2 text-xs font-medium rounded-lg text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                >
                  {t.common.reset}
                </button>
              )}
              <button
                type="button"
                onClick={handleSave}
                disabled={saving || !dirty}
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
