import {
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  Circle,
  Copy,
  Layers,
  ShieldCheck,
} from "lucide-react";
import { useMemo, useState } from "react";
import { I18N } from "../i18n";
import type {
  AdminConfigResponse,
  AdminStatusResponse,
  Lang,
  ModelsResponse,
  ProviderStatus,
  ViewId,
} from "../types";

interface OverviewViewProps {
  lang: Lang;
  config: AdminConfigResponse;
  status: AdminStatusResponse | null;
  models: ModelsResponse;
  onNavigate: (view: ViewId) => void;
  onOpenProvider: (provider: ProviderStatus) => void;
  onNotify: (msg: string, kind?: "ok" | "error") => void;
}

const POPULAR_IDS = [
  "nvidia_nim",
  "open_router",
  "groq",
  "deepseek",
  "anthropic",
  "openai",
  "gemini",
  "ollama",
];

export function OverviewView({
  lang,
  config,
  status,
  models,
  onNavigate,
  onOpenProvider,
  onNotify,
}: OverviewViewProps) {
  const t = I18N[lang];
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const origin = typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";

  const configuredProviders = useMemo(
    () => config.provider_status.filter((p) => p.status === "configured"),
    [config.provider_status],
  );

  const activeModel = useMemo(() => {
    const f = config.fields.find((item) => item.key === "MODEL");
    return (typeof f?.value === "string" && f.value) || status?.model || "";
  }, [config.fields, status?.model]);

  const authRequired = useMemo(() => {
    const f = config.fields.find((item) => item.key === "REQUIRE_API_KEY");
    return typeof f?.value === "string" && f.value.toLowerCase() === "true";
  }, [config.fields]);

  const popularProviders = useMemo(() => {
    const byId = new Map(config.provider_status.map((p) => [p.provider_id, p]));
    return POPULAR_IDS.map((id) => byId.get(id)).filter((p): p is ProviderStatus => Boolean(p));
  }, [config.provider_status]);

  const checklist = [
    {
      id: "provider",
      done: configuredProviders.length > 0,
      label: t.guide.checklistItems[0].label,
      actionLabel: t.common.configure,
      onClick: () => onNavigate("providers"),
    },
    {
      id: "model",
      done: Boolean(activeModel),
      label: t.guide.checklistItems[1].label,
      actionLabel: t.common.configure,
      onClick: () => onNavigate("models"),
    },
    {
      id: "auth",
      done: authRequired,
      label: t.guide.checklistItems[2].label,
      actionLabel: t.common.configure,
      onClick: () => onNavigate("runtime"),
    },
    {
      id: "guide",
      done: configuredProviders.length > 0 && Boolean(activeModel),
      label: t.guide.checklistItems[3].label,
      actionLabel: t.common.viewGuide,
      onClick: () => onNavigate("guide"),
    },
  ];

  const endpoints = [
    {
      key: "openai-chat",
      method: "POST",
      format: "OpenAI Chat",
      path: `${origin}/v1/chat/completions`,
    },
    {
      key: "openai-responses",
      method: "POST",
      format: "OpenAI Responses",
      path: `${origin}/v1/responses`,
    },
    {
      key: "anthropic",
      method: "POST",
      format: "Anthropic Messages",
      path: `${origin}/v1/messages`,
    },
    {
      key: "gemini",
      method: "POST",
      format: "Gemini REST",
      path: `${origin}/v1beta/models/{model}:generateContent`,
    },
    {
      key: "models",
      method: "GET",
      format: "Model Catalog",
      path: `${origin}/v1/models`,
    },
  ];

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      onNotify(t.common.copied, "ok");
      window.setTimeout(() => setCopiedKey((cur) => (cur === key ? null : cur)), 1800);
    } catch {
      onNotify(t.common.errorTitle, "error");
    }
  };

  const completedCount = checklist.filter((c) => c.done).length;

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            {t.overview.title}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
            {t.overview.subtitle}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate("guide")}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131720] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            <BookOpen className="w-3.5 h-3.5" />
            {t.common.viewGuide}
          </button>
          <button
            type="button"
            onClick={() => onNavigate("providers")}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white transition-colors whitespace-nowrap shrink-0"
          >
            <Layers className="w-3.5 h-3.5" />
            {t.overview.browseAllProviders}
          </button>
        </div>
      </div>

      {/* Key metrics strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-[#131720] divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800 overflow-hidden">
        <div className="p-5 min-w-0">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {t.overview.activeModel}
          </div>
          <div
            className="mt-2 text-sm font-mono font-semibold text-slate-900 dark:text-slate-100 truncate"
            title={activeModel || t.common.emptyValue}
          >
            {activeModel || t.common.emptyValue}
          </div>
          <button
            type="button"
            onClick={() => onNavigate("models")}
            className="mt-2 text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline whitespace-nowrap"
          >
            {t.common.edit}
          </button>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {t.overview.configuredProviders}
          </div>
          <div className="mt-2 text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
            {configuredProviders.length}
            <span className="ml-1.5 text-sm font-normal text-slate-400 dark:text-slate-500">
              / {config.provider_status.length}
            </span>
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {configuredProviders.length > 0
              ? configuredProviders
                  .slice(0, 2)
                  .map((p) => p.display_name)
                  .join(" · ")
              : t.common.missingKey}
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {t.overview.availableModels}
          </div>
          <div className="mt-2 text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
            {models.models.length}
          </div>
          <button
            type="button"
            onClick={() => onNavigate("models")}
            className="mt-1 text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline whitespace-nowrap"
          >
            {t.models.refreshCatalog}
          </button>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {t.overview.authStatus}
          </div>
          <div className="mt-2 flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
            <ShieldCheck
              className={`w-4 h-4 shrink-0 ${
                authRequired
                  ? "text-emerald-700 dark:text-emerald-400"
                  : "text-slate-400 dark:text-slate-500"
              }`}
            />
            <span>{authRequired ? t.overview.authRequired : t.overview.authOpen}</span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("runtime")}
            className="mt-2 text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline whitespace-nowrap"
          >
            {t.common.configure}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Readiness checklist */}
        <section className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131720] p-5 flex flex-col">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {t.overview.setupProgressTitle}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {t.overview.setupProgressSubtitle}
              </p>
            </div>
            <span className="text-xs font-mono font-semibold text-slate-700 dark:text-slate-300 tabular-nums shrink-0">
              {completedCount}/{checklist.length}
            </span>
          </div>

          <div className="mt-4 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-emerald-700 dark:bg-emerald-500 transition-all duration-300"
              style={{ width: `${(completedCount / checklist.length) * 100}%` }}
            />
          </div>

          <ul className="mt-5 divide-y divide-slate-100 dark:divide-slate-800/80 flex-1">
            {checklist.map((item) => (
              <li key={item.id} className="py-3 flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  {item.done ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
                  ) : (
                    <Circle className="w-4 h-4 text-slate-300 dark:text-slate-600 shrink-0 mt-0.5" />
                  )}
                  <span
                    className={`text-sm leading-snug ${
                      item.done
                        ? "text-slate-500 dark:text-slate-400 line-through decoration-slate-300 dark:decoration-slate-600"
                        : "text-slate-800 dark:text-slate-200"
                    }`}
                  >
                    {item.label}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={item.onClick}
                  className="text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline whitespace-nowrap shrink-0 mt-0.5"
                >
                  {item.actionLabel}
                </button>
              </li>
            ))}
          </ul>
        </section>

        {/* Popular Providers quick grid */}
        <section className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131720] p-5">
          <div className="flex items-center justify-between gap-3 mb-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {t.overview.quickProviders}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate("providers")}
              className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline whitespace-nowrap shrink-0"
            >
              {t.overview.browseAllProviders}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {popularProviders.map((provider) => {
              const isConfigured = provider.status === "configured";
              return (
                <button
                  key={provider.provider_id}
                  type="button"
                  onClick={() => onOpenProvider(provider)}
                  className="group flex items-center justify-between gap-3 p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/40 text-left transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white flex items-center justify-center p-1.5 shrink-0">
                      {provider.logo_filename ? (
                        <img
                          src={`/admin_static/providers/${provider.logo_filename}`}
                          alt=""
                          className="w-full h-full object-contain"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <span className="text-xs font-semibold text-slate-600">
                          {provider.display_name.slice(0, 2).toUpperCase()}
                        </span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {provider.display_name}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {provider.kind === "local" ? t.common.local : t.common.cloud}
                        <span className="mx-1.5 opacity-50">·</span>
                        <span
                          className={
                            isConfigured
                              ? "text-emerald-700 dark:text-emerald-400 font-medium"
                              : ""
                          }
                        >
                          {isConfigured ? t.common.configured : t.common.missingKey}
                        </span>
                      </div>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-300 dark:text-slate-600 group-hover:text-emerald-700 dark:group-hover:text-emerald-400 shrink-0 transition-colors" />
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* Supported API Endpoints */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131720] overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {t.overview.endpointsTitle}
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {t.overview.endpointsSubtitle}
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50/70 dark:bg-[#0F131B] text-xs font-medium text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="px-5 py-2.5 whitespace-nowrap">Method</th>
                <th className="px-5 py-2.5 whitespace-nowrap">Protocol</th>
                <th className="px-5 py-2.5 whitespace-nowrap">Endpoint URL</th>
                <th className="px-5 py-2.5 text-right whitespace-nowrap"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {endpoints.map((ep) => (
                <tr key={ep.key} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                  <td className="px-5 py-3 font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                    {ep.method}
                  </td>
                  <td className="px-5 py-3 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                    {ep.format}
                  </td>
                  <td className="px-5 py-3 font-mono text-xs text-slate-800 dark:text-slate-200 whitespace-nowrap">
                    {ep.path}
                  </td>
                  <td className="px-5 py-3 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleCopy(ep.key, ep.path)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                    >
                      {copiedKey === ep.key ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                          {t.common.copied}
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          {t.common.copy}
                        </>
                      )}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
