import { ChevronRight, Plus, Search, Server } from "lucide-react";
import { useMemo, useState } from "react";
import { I18N } from "../i18n";
import type { CustomProvider, Lang, ProviderStatus } from "../types";

type ProviderFilter = "all" | "configured" | "remote" | "local" | "account" | "custom";

interface ProvidersViewProps {
  lang: Lang;
  providers: ProviderStatus[];
  customProviders: CustomProvider[];
  customLocked: boolean;
  onSelectProvider: (provider: ProviderStatus) => void;
  onAddCustom: () => void;
  onEditCustom: (provider: CustomProvider) => void;
}

export function ProvidersView({
  lang,
  providers,
  customProviders,
  customLocked,
  onSelectProvider,
  onAddCustom,
  onEditCustom,
}: ProvidersViewProps) {
  const t = I18N[lang];
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<ProviderFilter>("all");

  const q = query.trim().toLowerCase();

  const counts = useMemo(() => {
    const builtIn = providers.filter((p) => p.kind !== "custom");
    return {
      all: builtIn.length + customProviders.length,
      configured:
        builtIn.filter((p) => p.status === "configured").length +
        customProviders.filter((c) => c.api_keys.entries.length > 0).length,
      remote: builtIn.filter((p) => p.kind === "remote").length,
      local: builtIn.filter((p) => p.kind === "local").length,
      account: builtIn.filter((p) => p.kind === "connected_account").length,
      custom: customProviders.length,
    };
  }, [providers, customProviders]);

  const filteredCustom = useMemo(() => {
    if (filter !== "all" && filter !== "custom" && filter !== "configured") return [];
    return customProviders.filter((cp) => {
      if (filter === "configured" && cp.api_keys.entries.length === 0) return false;
      if (!q) return true;
      return (
        cp.display_name.toLowerCase().includes(q) ||
        cp.provider_id.toLowerCase().includes(q) ||
        cp.base_url.toLowerCase().includes(q)
      );
    });
  }, [customProviders, filter, q]);

  const filteredBuiltIn = useMemo(() => {
    if (filter === "custom") return [];
    return providers.filter((p) => {
      if (p.kind === "custom") return false;
      if (filter === "configured" && p.status !== "configured") return false;
      if (filter === "remote" && p.kind !== "remote") return false;
      if (filter === "local" && p.kind !== "local") return false;
      if (filter === "account" && p.kind !== "connected_account") return false;
      if (!q) return true;
      return (
        p.display_name.toLowerCase().includes(q) ||
        p.provider_id.toLowerCase().includes(q)
      );
    });
  }, [providers, filter, q]);

  const filterTabs: Array<{ id: ProviderFilter; label: string; count: number }> = [
    { id: "all", label: t.providers.filters.all, count: counts.all },
    { id: "configured", label: t.providers.filters.configured, count: counts.configured },
    { id: "remote", label: t.providers.filters.remote, count: counts.remote },
    { id: "local", label: t.providers.filters.local, count: counts.local },
    { id: "account", label: t.providers.filters.account, count: counts.account },
    { id: "custom", label: t.providers.filters.custom, count: counts.custom },
  ];

  const getStatusLabel = (p: ProviderStatus) => {
    if (p.kind === "connected_account") return t.common.disconnected;
    if (p.status === "configured") return t.common.configured;
    if (p.status === "missing_key") return t.common.missingKey;
    if (p.status === "missing_url") return t.common.missingUrl;
    return t.common.missingConfig;
  };

  const getKindLabel = (kind: ProviderStatus["kind"]) => {
    if (kind === "local") return t.common.local;
    if (kind === "connected_account") return t.common.account;
    if (kind === "custom") return t.common.custom;
    return t.common.cloud;
  };

  const hasResults = filteredCustom.length > 0 || filteredBuiltIn.length > 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            {t.providers.title}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
            {t.providers.subtitle}
          </p>
        </div>
        <button
          type="button"
          onClick={onAddCustom}
          disabled={customLocked}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          {t.providers.addCustom}
        </button>
      </div>

      {/* Filter bar + Search */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1 overflow-x-auto pb-1 lg:pb-0">
          {filterTabs.map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? "border-emerald-700 dark:border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300"
                    : "border-transparent text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100"
                }`}
              >
                <span>{tab.label}</span>
                <span className="text-[11px] font-mono tabular-nums opacity-70">
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full lg:w-80 shrink-0">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.providers.searchPlaceholder}
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131720] pl-9 pr-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
          />
        </div>
      </div>

      {!hasResults && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131720] p-12 text-center">
          <p className="text-sm text-slate-600 dark:text-slate-400">{t.common.noResults}</p>
        </div>
      )}

      {filteredCustom.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {t.providers.customSection}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {filteredCustom.map((cp) => (
              <button
                key={cp.provider_id}
                type="button"
                onClick={() => onEditCustom(cp)}
                className="group flex items-center justify-between gap-3 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131720] hover:border-slate-300 dark:hover:border-slate-700 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 text-left transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E121A] flex items-center justify-center shrink-0">
                    <Server className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {cp.display_name}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 truncate">
                      {cp.api_format}
                      <span className="mx-1.5 opacity-50">·</span>
                      <span className="tabular-nums">{cp.model_ids.length} models</span>
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-300 dark:text-slate-600 group-hover:text-emerald-700 dark:group-hover:text-emerald-400 shrink-0 transition-colors" />
              </button>
            ))}
          </div>
        </section>
      )}

      {filteredBuiltIn.length > 0 && (
        <section className="space-y-3">
          {filteredCustom.length > 0 && (
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {t.providers.builtInSection}
            </h2>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {filteredBuiltIn.map((p) => {
              const isConfigured = p.status === "configured";
              return (
                <button
                  key={p.provider_id}
                  type="button"
                  onClick={() => onSelectProvider(p)}
                  className="group flex items-center justify-between gap-3 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131720] hover:border-slate-300 dark:hover:border-slate-700 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 text-left transition-colors"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-10 h-10 rounded-lg border border-slate-200 dark:border-slate-700 bg-white flex items-center justify-center p-1.5 shrink-0">
                      {p.logo_filename ? (
                        <img
                          src={`/admin_static/providers/${p.logo_filename}`}
                          alt=""
                          className="w-full h-full object-contain"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <span className="text-xs font-semibold text-slate-600">
                          {p.display_name.slice(0, 2).toUpperCase()}
                        </span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {p.display_name}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 truncate">
                        {getKindLabel(p.kind)}
                        <span className="mx-1.5 opacity-50">·</span>
                        <span
                          className={
                            isConfigured
                              ? "text-emerald-700 dark:text-emerald-400 font-medium"
                              : ""
                          }
                        >
                          {getStatusLabel(p)}
                        </span>
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-300 dark:text-slate-600 group-hover:text-emerald-700 dark:group-hover:text-emerald-400 shrink-0 transition-colors" />
                </button>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
