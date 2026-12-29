import { ChevronRight, Info, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "../api";
import { I18N } from "../i18n";
import type { IntegrationStatus, Lang } from "../types";
import { Modal } from "./Overlay";

interface IntegrationsViewProps {
  lang: Lang;
}

const INTEGRATION_IDS = [
  "vscode-chat",
  "claude-vscode",
  "claude-onboarding",
  "codex",
  "jetbrains-acp",
  "claude-desktop",
  "dsh-desktop",
] as const;

export function IntegrationsView({ lang }: IntegrationsViewProps) {
  const t = I18N[lang];
  const [statuses, setStatuses] = useState<Record<string, IntegrationStatus>>({});
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Promise.all(
      INTEGRATION_IDS.map(async (id) => {
        try {
          const res = await api.getIntegration(id);
          return [id, res] as const;
        } catch {
          return [id, { paths: {}, connected: false } as IntegrationStatus] as const;
        }
      }),
    ).then((entries) => {
      if (cancelled) return;
      setStatuses(Object.fromEntries(entries));
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const selectedStatus = selectedId ? statuses[selectedId] : null;
  const selectedMeta = selectedId ? t.integrations.items[selectedId] : null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
          {t.integrations.title}
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
          {t.integrations.subtitle}
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#131720] p-4 flex items-start gap-3 text-sm text-slate-700 dark:text-slate-300">
        <Info className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0 mt-0.5" />
        <p className="leading-relaxed">{t.integrations.cloudNotice}</p>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12 text-sm text-slate-500 dark:text-slate-400 gap-2">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>{t.common.loading}</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {INTEGRATION_IDS.map((id) => {
            const meta = t.integrations.items[id];
            const st = statuses[id];
            const isConnected = Boolean(st?.connected || st?.completed);
            const pathCount = st?.paths ? Object.keys(st.paths).length : 0;

            return (
              <button
                key={id}
                type="button"
                onClick={() => setSelectedId(id)}
                className="group flex items-start justify-between gap-4 p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131720] hover:border-slate-300 dark:hover:border-slate-700 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 text-left transition-colors"
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {meta?.name || id}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    {meta?.desc}
                  </p>
                  <div className="pt-1 text-xs text-slate-500 dark:text-slate-400">
                    <span
                      className={
                        isConnected
                          ? "text-emerald-700 dark:text-emerald-400 font-medium"
                          : ""
                      }
                    >
                      {isConnected ? t.common.configured : t.common.disconnected}
                    </span>
                    {pathCount > 0 && (
                      <>
                        <span className="mx-1.5 opacity-50">·</span>
                        <span className="tabular-nums">{pathCount} files</span>
                      </>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400 shrink-0 pt-0.5 whitespace-nowrap">
                  <span>{t.integrations.viewDetails}</span>
                  <ChevronRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                </div>
              </button>
            );
          })}
        </div>
      )}

      <Modal
        open={Boolean(selectedId)}
        onClose={() => setSelectedId(null)}
        closeLabel={t.common.close}
        title={selectedMeta?.name || selectedId || ""}
        description={selectedMeta?.desc}
        maxWidthClass="max-w-lg"
        footer={
          <button
            type="button"
            onClick={() => setSelectedId(null)}
            className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            {t.common.close}
          </button>
        }
      >
        <div className="space-y-4">
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0E121A] p-3.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            {t.integrations.cloudNotice}
          </div>

          <div className="space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {t.integrations.filesToModify}
            </div>
            {selectedStatus?.paths && Object.keys(selectedStatus.paths).length > 0 ? (
              <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden">
                {Object.entries(selectedStatus.paths).map(([key, filePath]) => (
                  <div
                    key={key}
                    className="px-3.5 py-2.5 bg-white dark:bg-[#0E121A] space-y-0.5"
                  >
                    <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {key}
                    </div>
                    <div className="text-xs font-mono text-slate-900 dark:text-slate-100 break-all">
                      {filePath}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {t.common.emptyValue}
              </div>
            )}
          </div>
        </div>
      </Modal>
    </div>
  );
}
