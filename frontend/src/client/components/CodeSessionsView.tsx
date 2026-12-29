import {
  Info,
  Loader2,
  MessageSquare,
  Plus,
  Search,
  Send,
  Settings2,
  Trash2,
} from "lucide-react";
import { useEffect, useState } from "react";
import { API_BASE, api, getAdminToken } from "../api";
import { I18N } from "../i18n";
import type {
  CodeBootstrapResponse,
  CodeDetailResponse,
  CodeSession,
  Lang,
} from "../types";
import { Modal } from "./Overlay";

interface CodeSessionsViewProps {
  lang: Lang;
  onNotify: (msg: string, kind?: "ok" | "error") => void;
}

function makeId(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function CodeSessionsView({ lang, onNotify }: CodeSessionsViewProps) {
  const t = I18N[lang];
  const [bootstrap, setBootstrap] = useState<CodeBootstrapResponse | null>(null);
  const [sessions, setSessions] = useState<CodeSession[]>([]);
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<CodeDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [prompt, setPrompt] = useState("");
  const [sending, setSending] = useState(false);

  // Modals
  const [createOpen, setCreateOpen] = useState(false);
  const [newCwd, setNewCwd] = useState("/workspace");
  const [creating, setCreating] = useState(false);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editModel, setEditModel] = useState("");
  const [savingSettings, setSavingSettings] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const loadList = async (search = query) => {
    const res = await api.listCodeSessions(search);
    setSessions(res.sessions);
    return res.sessions;
  };

  const loadDetail = async (id: string) => {
    try {
      const res = await api.getCodeSession(id);
      setDetail(res);
    } catch {
      setDetail(null);
    }
  };

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([api.codeBootstrap(), api.listCodeSessions("")])
      .then(([boot, list]) => {
        if (!active) return;
        setBootstrap(boot);
        setSessions(list.sessions);
        if (list.sessions.length > 0) {
          setSelectedId(list.sessions[0].id);
        }
      })
      .catch(() => {
        // Ignore bootstrap failures cleanly
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    const token = getAdminToken();
    const eventsUrl = `${API_BASE}/admin/api/code/events${
      token ? `?token=${encodeURIComponent(token)}` : ""
    }`;
    const source = new EventSource(eventsUrl);
    const refresh = () => {
      loadList("").catch(() => {});
    };
    source.addEventListener("session.updated", refresh);
    source.addEventListener("session.deleted", refresh);
    source.addEventListener("run.updated", refresh);

    return () => {
      active = false;
      source.close();
    };
  }, []);

  useEffect(() => {
    if (!selectedId) {
      setDetail(null);
      return;
    }
    loadDetail(selectedId);
  }, [selectedId]);

  const filteredSessions = sessions.filter((s) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      s.title.toLowerCase().includes(q) ||
      s.cwd.toLowerCase().includes(q) ||
      s.model.toLowerCase().includes(q)
    );
  });

  const handleCreate = async () => {
    const cwd = newCwd.trim() || "/workspace";
    setCreating(true);
    try {
      const session = await api.createCodeSession(makeId("sess"), cwd);
      await loadList("");
      setSelectedId(session.id);
      setCreateOpen(false);
      setNewCwd("/workspace");
      onNotify(t.common.savedToast, "ok");
    } catch (err) {
      onNotify(err instanceof Error ? err.message : t.common.errorTitle, "error");
    } finally {
      setCreating(false);
    }
  };

  const handleSend = async () => {
    if (!detail || !prompt.trim()) return;
    setSending(true);
    try {
      await api.sendCodeTurn(
        detail.session.id,
        makeId("op"),
        detail.session.revision,
        detail.epoch,
        prompt.trim(),
      );
      setPrompt("");
      await loadDetail(detail.session.id);
      await loadList();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : t.common.errorTitle, "error");
    } finally {
      setSending(false);
    }
  };

  const openSettings = () => {
    if (!detail) return;
    setEditTitle(detail.session.title);
    setEditModel(detail.session.model);
    setConfirmDelete(false);
    setSettingsOpen(true);
  };

  const handleSaveSettings = async () => {
    if (!detail) return;
    setSavingSettings(true);
    try {
      await api.updateCodeSession(detail.session.id, {
        expected_revision: detail.session.revision,
        title: editTitle.trim() || detail.session.title,
        model: editModel.trim() || detail.session.model,
      });
      await loadDetail(detail.session.id);
      await loadList();
      setSettingsOpen(false);
      onNotify(t.common.savedToast, "ok");
    } catch (err) {
      onNotify(err instanceof Error ? err.message : t.common.errorTitle, "error");
    } finally {
      setSavingSettings(false);
    }
  };

  const handleDelete = async () => {
    if (!detail) return;
    setSavingSettings(true);
    try {
      const deletedId = detail.session.id;
      await api.deleteCodeSession(deletedId, detail.session.revision);
      const nextList = await loadList();
      setSelectedId(nextList[0]?.id ?? null);
      setSettingsOpen(false);
      onNotify(t.common.savedToast, "ok");
    } catch (err) {
      onNotify(err instanceof Error ? err.message : t.common.errorTitle, "error");
    } finally {
      setSavingSettings(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            {t.code.title}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {t.code.subtitle}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          {t.code.newSession}
        </button>
      </div>

      {bootstrap && !bootstrap.available && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#131720] p-4 flex items-start gap-3 text-sm text-slate-700 dark:text-slate-300">
          <Info className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0 mt-0.5" />
          <p className="leading-relaxed">{t.code.unavailableBanner}</p>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 min-h-[460px]">
        {/* Left session list */}
        <aside className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131720] flex flex-col overflow-hidden">
          <div className="p-3 border-b border-slate-200 dark:border-slate-800">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t.common.search}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E121A] pl-9 pr-3 py-1.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80">
            {loading ? (
              <div className="p-8 flex items-center justify-center gap-2 text-sm text-slate-500">
                <Loader2 className="w-4 h-4 animate-spin" />
                {t.common.loading}
              </div>
            ) : filteredSessions.length === 0 ? (
              <div className="p-8 text-center space-y-1.5">
                <MessageSquare className="w-6 h-6 mx-auto text-slate-300 dark:text-slate-600" />
                <div className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  {t.code.emptyList}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {t.code.emptyListHint}
                </p>
              </div>
            ) : (
              filteredSessions.map((s) => {
                const active = s.id === selectedId;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSelectedId(s.id)}
                    className={`w-full text-left px-4 py-3 transition-colors ${
                      active
                        ? "bg-emerald-50/70 dark:bg-emerald-950/30"
                        : "hover:bg-slate-50 dark:hover:bg-slate-800/40"
                    }`}
                  >
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {s.title}
                    </div>
                    <div className="mt-0.5 text-xs font-mono text-slate-500 dark:text-slate-400 truncate">
                      {s.cwd}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Right detail pane */}
        <section className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131720] flex flex-col overflow-hidden">
          {!detail ? (
            <div className="flex-1 flex flex-col items-center justify-center p-10 text-center space-y-3">
              <MessageSquare className="w-7 h-7 text-slate-300 dark:text-slate-600" />
              <p className="text-sm text-slate-500 dark:text-slate-400 max-w-sm">
                {t.code.selectSession}
              </p>
            </div>
          ) : (
            <>
              <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {detail.session.title}
                  </div>
                  <div className="text-xs font-mono text-slate-500 dark:text-slate-400 truncate">
                    {detail.session.cwd}
                    <span className="mx-1.5 opacity-50">·</span>
                    {detail.session.model || t.common.defaultSource}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={openSettings}
                  aria-label={t.code.settings}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                >
                  <Settings2 className="w-3.5 h-3.5" />
                  {t.code.settings}
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-3">
                {detail.runs.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400 text-center py-8">
                    {t.code.promptPlaceholder}
                  </p>
                ) : (
                  detail.runs.map((run) => (
                    <div key={run.id} className="space-y-2">
                      <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0E121A] px-4 py-2.5 text-sm text-slate-900 dark:text-slate-100">
                        {run.text}
                      </div>
                      {run.error && (
                        <div className="text-xs text-amber-700 dark:text-amber-400 px-2">
                          {run.error}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>

              <div className="p-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0F131B] flex items-center gap-2">
                <input
                  type="text"
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      handleSend();
                    }
                  }}
                  placeholder={t.code.promptPlaceholder}
                  className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131720] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
                />
                <button
                  type="button"
                  onClick={handleSend}
                  disabled={sending || !prompt.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                >
                  {sending ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Send className="w-3.5 h-3.5" />
                  )}
                  {t.code.send}
                </button>
              </div>
            </>
          )}
        </section>
      </div>

      {/* Create session modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        closeLabel={t.common.close}
        title={t.code.newSession}
        footer={
          <>
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="px-4 py-2 text-xs font-medium rounded-lg text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800"
            >
              {t.common.cancel}
            </button>
            <button
              type="button"
              onClick={handleCreate}
              disabled={creating}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white disabled:opacity-50"
            >
              {creating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {t.code.createAction}
            </button>
          </>
        }
      >
        <div className="space-y-1.5">
          <label className="text-sm font-medium text-slate-800 dark:text-slate-200">
            {t.code.cwdLabel}
          </label>
          <input
            type="text"
            value={newCwd}
            onChange={(e) => setNewCwd(e.target.value)}
            placeholder={t.code.cwdPlaceholder}
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0E121A] px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
          />
        </div>
      </Modal>

      {/* Session settings modal */}
      <Modal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        closeLabel={t.common.close}
        title={t.code.settings}
        footer={
          <div className="w-full flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {!confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  {t.common.delete}
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={handleDelete}
                    disabled={savingSettings}
                    className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-red-600 hover:bg-red-700 text-white whitespace-nowrap"
                  >
                    {t.common.delete}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="px-2.5 py-1.5 text-xs font-medium rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 whitespace-nowrap"
                  >
                    {t.common.cancel}
                  </button>
                </>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="px-4 py-2 text-xs font-medium rounded-lg text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800"
              >
                {t.common.cancel}
              </button>
              <button
                type="button"
                onClick={handleSaveSettings}
                disabled={savingSettings}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white disabled:opacity-50"
              >
                {savingSettings && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {t.common.save}
              </button>
            </div>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-slate-800 dark:text-slate-200">
              {t.code.titleLabel}
            </label>
            <input
              type="text"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0E121A] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-slate-800 dark:text-slate-200">
              Model
            </label>
            <input
              type="text"
              value={editModel}
              onChange={(e) => setEditModel(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0E121A] px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
            />
          </div>
        </div>
      </Modal>
    </div>
  );
}
