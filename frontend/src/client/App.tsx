import {
  AlertCircle,
  BookOpen,
  Bot,
  CheckCircle2,
  Cpu,
  GitBranch,
  Globe,
  LayoutDashboard,
  Loader2,
  Menu,
  Moon,
  Plug,
  Server,
  Sun,
  Terminal,
  X,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { api } from "./api";
import { CodeSessionsView } from "./components/CodeSessionsView";
import { CustomProviderModal } from "./components/CustomProviderModal";
import { GuideView } from "./components/GuideView";
import { IntegrationsView } from "./components/IntegrationsView";
import { ModelRoutingView } from "./components/ModelRoutingView";
import { OverviewView } from "./components/OverviewView";
import { ProviderDrawer } from "./components/ProviderDrawer";
import { ProvidersView } from "./components/ProvidersView";
import { SettingsView } from "./components/SettingsView";
import { I18N, NAV_GROUPS, NAV_LABELS } from "./i18n";
import type {
  AdminConfigResponse,
  AdminStatusResponse,
  CustomProvider,
  Lang,
  ModelsResponse,
  ProviderStatus,
  ViewId,
} from "./types";

const VIEW_PATHS: Record<ViewId, string> = {
  overview: "/",
  providers: "/providers",
  models: "/models",
  runtime: "/runtime",
  messaging: "/messaging",
  integrations: "/integrations",
  code: "/code",
  guide: "/guide",
};

function pathToView(pathname: string): ViewId {
  const clean = pathname.replace(/\/+$/, "") || "/";
  if (clean === "/providers") return "providers";
  if (clean === "/models" || clean === "/admin/model_config") return "models";
  if (clean === "/runtime") return "runtime";
  if (clean === "/messaging" || clean === "/admin/messaging") return "messaging";
  if (clean === "/integrations" || clean === "/admin/integrations") return "integrations";
  if (clean === "/code" || clean === "/admin/code") return "code";
  if (clean === "/guide") return "guide";
  return "overview";
}

function getInitialLang(): Lang {
  try {
    const saved = localStorage.getItem("fcc.lang");
    if (saved === "th" || saved === "en") return saved;
  } catch {
    // Ignore storage errors
  }
  return "th";
}

function getInitialDark(): boolean {
  try {
    const saved = localStorage.getItem("fcc.theme");
    if (saved === "dark") return true;
    if (saved === "light") return false;
  } catch {
    // Ignore storage errors
  }
  return document.documentElement.classList.contains("dark");
}

export function App() {
  const [lang, setLang] = useState<Lang>(getInitialLang);
  const [dark, setDark] = useState<boolean>(getInitialDark);
  const [view, setView] = useState<ViewId>(() => pathToView(window.location.pathname));
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [config, setConfig] = useState<AdminConfigResponse | null>(null);
  const [status, setStatus] = useState<AdminStatusResponse | null>(null);
  const [models, setModels] = useState<ModelsResponse>({
    models: [],
    model_labels: {},
    failed_providers: [],
  });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Overlays
  const [activeProvider, setActiveProvider] = useState<ProviderStatus | null>(null);
  const [customModalOpen, setCustomModalOpen] = useState(false);
  const [editingCustom, setEditingCustom] = useState<CustomProvider | null>(null);

  // Toast
  const [toast, setToast] = useState<{ msg: string; kind: "ok" | "error" } | null>(null);

  const notify = useCallback((msg: string, kind: "ok" | "error" = "ok") => {
    setToast({ msg, kind });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      localStorage.setItem("fcc.lang", lang);
    } catch {
      // Ignore storage errors
    }
  }, [lang]);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    try {
      localStorage.setItem("fcc.theme", dark ? "dark" : "light");
    } catch {
      // Ignore storage errors
    }
  }, [dark]);

  useEffect(() => {
    const onPop = () => setView(pathToView(window.location.pathname));
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const navigate = useCallback((next: ViewId) => {
    setView(next);
    setMobileMenuOpen(false);
    const target = VIEW_PATHS[next];
    if (window.location.pathname !== target) {
      window.history.pushState({}, "", target);
    }
    window.scrollTo({ top: 0 });
  }, []);

  const loadAll = useCallback(async () => {
    setLoadError(null);
    try {
      const [cfg, st, md] = await Promise.all([
        api.getConfig(),
        api.getStatus(),
        api.getModels(),
      ]);
      setConfig(cfg);
      setStatus(st);
      setModels(md);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Failed to load configuration");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleRefreshModels = useCallback(async () => {
    try {
      const res = await api.refreshModels();
      setModels(res);
      notify(I18N[lang].models.refreshedToast(res.models.length), "ok");
    } catch (err) {
      notify(err instanceof Error ? err.message : I18N[lang].common.errorTitle, "error");
    }
  }, [lang, notify]);

  const t = I18N[lang];
  const labels = NAV_LABELS[lang];
  const groups = NAV_GROUPS[lang];

  const navGroups = [
    {
      heading: groups.workspace,
      items: [
        { id: "overview" as ViewId, icon: LayoutDashboard, label: labels.overview },
        { id: "providers" as ViewId, icon: Cpu, label: labels.providers },
        { id: "models" as ViewId, icon: GitBranch, label: labels.models },
        { id: "code" as ViewId, icon: Terminal, label: labels.code },
      ],
    },
    {
      heading: groups.system,
      items: [
        { id: "runtime" as ViewId, icon: Server, label: labels.runtime },
        { id: "messaging" as ViewId, icon: Bot, label: labels.messaging },
        { id: "integrations" as ViewId, icon: Plug, label: labels.integrations },
      ],
    },
    {
      heading: groups.docs,
      items: [
        { id: "guide" as ViewId, icon: BookOpen, label: labels.guide },
      ],
    },
  ];

  const sidebarContent = (
    <div className="flex flex-col h-full">
      <div className="h-14 px-5 flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 shrink-0">
        <button
          type="button"
          onClick={() => navigate("overview")}
          className="flex items-center gap-2.5 min-w-0 text-left"
        >
          <img
            src="/assets/app-icon.svg"
            alt=""
            className="w-7 h-7 rounded-md shrink-0"
          />
          <span className="text-sm font-semibold tracking-tight text-slate-900 dark:text-slate-100 truncate">
            {t.brand}
          </span>
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label={t.common.close}
          className="lg:hidden p-1.5 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        {navGroups.map((group) => (
          <div key={group.heading} className="space-y-1">
            <div className="px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              {group.heading}
            </div>
            {group.items.map((item) => {
              const Icon = item.icon;
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(item.id)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300"
                      : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100"
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      active
                        ? "text-emerald-700 dark:text-emerald-400"
                        : "text-slate-400 dark:text-slate-500"
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Footer: TH/EN toggle + Light/Dark toggle */}
      <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-2 shrink-0">
        <div className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg bg-slate-100 dark:bg-[#0E121A]">
          <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <Globe className="w-3.5 h-3.5" />
            <span>Language</span>
          </div>
          <div className="flex items-center gap-0.5 rounded-md bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-700 p-0.5">
            <button
              type="button"
              onClick={() => setLang("th")}
              className={`px-2 py-0.5 text-[11px] font-semibold rounded transition-colors ${
                lang === "th"
                  ? "bg-emerald-700 text-white"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              TH
            </button>
            <button
              type="button"
              onClick={() => setLang("en")}
              className={`px-2 py-0.5 text-[11px] font-semibold rounded transition-colors ${
                lang === "en"
                  ? "bg-emerald-700 text-white"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              EN
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setDark((d) => !d)}
          className="w-full flex items-center justify-between px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60 transition-colors"
        >
          <span className="flex items-center gap-2">
            {dark ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
            {dark ? t.common.darkMode : t.common.lightMode}
          </span>
          <span className="text-[11px] text-slate-400 dark:text-slate-500">
            {dark ? t.common.lightMode : t.common.darkMode}
          </span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F6F7F9] dark:bg-[#0B0E14] text-slate-900 dark:text-slate-100 flex">
      {/* Desktop persistent sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131720] sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile slide-over sidebar */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex bg-slate-950/45 dark:bg-black/65 backdrop-blur-[2px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setMobileMenuOpen(false);
          }}
        >
          <aside className="w-64 h-full bg-white dark:bg-[#131720] border-r border-slate-200 dark:border-slate-800 shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main workspace column */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 h-14 px-4 sm:px-6 border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-[#131720]/90 backdrop-blur-sm flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label={t.common.openMenu}
              className="lg:hidden p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 dark:text-slate-500 hidden sm:inline whitespace-nowrap">
                {t.brand}
              </span>
              <span className="text-slate-300 dark:text-slate-700 hidden sm:inline">/</span>
              <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                {labels[view]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setLang((l) => (l === "th" ? "en" : "th"))}
              className="px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              {lang === "th" ? "EN" : "TH"}
            </button>
            <button
              type="button"
              onClick={() => setDark((d) => !d)}
              aria-label={dark ? t.common.lightMode : t.common.darkMode}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
            >
              {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        <main className="flex-1 w-full max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          {loading ? (
            <div className="py-24 flex items-center justify-center gap-2.5 text-sm text-slate-500 dark:text-slate-400">
              <Loader2 className="w-5 h-5 animate-spin text-emerald-700 dark:text-emerald-400" />
              <span>{t.common.loading}</span>
            </div>
          ) : loadError || !config ? (
            <div className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3 text-sm text-red-700 dark:text-red-300">
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                <span>{loadError || t.common.errorTitle}</span>
              </div>
              <button
                type="button"
                onClick={loadAll}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-red-600 hover:bg-red-700 text-white whitespace-nowrap shrink-0"
              >
                {t.common.retry}
              </button>
            </div>
          ) : (
            <>
              {view === "overview" && (
                <OverviewView
                  lang={lang}
                  config={config}
                  status={status}
                  models={models}
                  onNavigate={navigate}
                  onOpenProvider={setActiveProvider}
                  onNotify={notify}
                />
              )}
              {view === "providers" && (
                <ProvidersView
                  lang={lang}
                  providers={config.provider_status}
                  customProviders={config.custom_providers}
                  customLocked={config.custom_providers_locked}
                  onSelectProvider={setActiveProvider}
                  onAddCustom={() => {
                    setEditingCustom(null);
                    setCustomModalOpen(true);
                  }}
                  onEditCustom={(cp) => {
                    setEditingCustom(cp);
                    setCustomModalOpen(true);
                  }}
                />
              )}
              {view === "models" && (
                <ModelRoutingView
                  lang={lang}
                  fields={config.fields}
                  models={models}
                  onRefreshModels={handleRefreshModels}
                  onSaved={loadAll}
                  onNotify={notify}
                />
              )}
              {view === "runtime" && (
                <SettingsView
                  mode="runtime"
                  lang={lang}
                  sections={config.sections}
                  fields={config.fields}
                  onSaved={loadAll}
                  onNotify={notify}
                />
              )}
              {view === "messaging" && (
                <SettingsView
                  mode="messaging"
                  lang={lang}
                  sections={config.sections}
                  fields={config.fields}
                  onSaved={loadAll}
                  onNotify={notify}
                />
              )}
              {view === "integrations" && <IntegrationsView lang={lang} />}
              {view === "code" && <CodeSessionsView lang={lang} onNotify={notify} />}
              {view === "guide" && (
                <GuideView
                  lang={lang}
                  config={config}
                  onNavigate={navigate}
                  onNotify={notify}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Overlays */}
      {config && (
        <>
          <ProviderDrawer
            lang={lang}
            provider={activeProvider}
            fields={config.fields}
            onClose={() => setActiveProvider(null)}
            onSaved={loadAll}
            onNotify={notify}
          />
          <CustomProviderModal
            lang={lang}
            open={customModalOpen}
            editing={editingCustom}
            reasoningFormats={config.custom_reasoning_formats}
            onClose={() => setCustomModalOpen(false)}
            onSaved={loadAll}
            onNotify={notify}
          />
        </>
      )}

      {/* Toast notification */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-[60] flex items-center gap-2 px-4 py-2.5 rounded-lg border shadow-lg text-sm font-medium animate-modal-in ${
            toast.kind === "error"
              ? "bg-red-50 dark:bg-red-950 border-red-200 dark:border-red-900 text-red-800 dark:text-red-200"
              : "bg-white dark:bg-[#131720] border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
          }`}
        >
          {toast.kind === "error" ? (
            <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
          )}
          <span>{toast.msg}</span>
        </div>
      )}
    </div>
  );
}
