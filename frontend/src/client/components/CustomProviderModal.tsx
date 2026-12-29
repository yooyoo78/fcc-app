import { AlertCircle, Loader2, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "../api";
import { I18N } from "../i18n";
import type { CredentialRowError, CustomProvider, Lang } from "../types";
import {
  ApiKeyListEditor,
  projectionToRows,
  rowsToSubmission,
  type EditableKeyRow,
} from "./ApiKeyListEditor";
import { Modal } from "./Overlay";

interface CustomProviderModalProps {
  lang: Lang;
  open: boolean;
  editing: CustomProvider | null;
  reasoningFormats: Record<string, string[]>;
  onClose: () => void;
  onSaved: () => Promise<void>;
  onNotify: (msg: string, kind?: "ok" | "error") => void;
}

export function CustomProviderModal({
  lang,
  open,
  editing,
  reasoningFormats,
  onClose,
  onSaved,
  onNotify,
}: CustomProviderModalProps) {
  const t = I18N[lang];
  const [displayName, setDisplayName] = useState("");
  const [baseUrl, setBaseUrl] = useState("");
  const [apiFormat, setApiFormat] = useState<"openai_chat" | "openai_responses" | "anthropic_messages">("openai_chat");
  const [reasoningFormat, setReasoningFormat] = useState("provider_default");
  const [modelsText, setModelsText] = useState("");
  const [keyRows, setKeyRows] = useState<EditableKeyRow[]>([]);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [rowErrors, setRowErrors] = useState<CredentialRowError[]>([]);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editing) {
      setDisplayName(editing.display_name);
      setBaseUrl(editing.base_url);
      setApiFormat(editing.api_format);
      setReasoningFormat(editing.reasoning_format || "provider_default");
      setModelsText((editing.model_ids || []).join("\n"));
      setKeyRows(projectionToRows(editing.api_keys));
    } else {
      setDisplayName("");
      setBaseUrl("");
      setApiFormat("openai_chat");
      setReasoningFormat("provider_default");
      setModelsText("");
      setKeyRows([]);
    }
    setErrors([]);
    setRowErrors([]);
    setConfirmDelete(false);
  }, [open, editing]);

  const availableReasoning = reasoningFormats[apiFormat] ?? ["provider_default"];

  const handleSave = async () => {
    setSaving(true);
    setErrors([]);
    setRowErrors([]);
    try {
      const modelIds = modelsText
        .split(/\n|,/)
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await api.applyConfig({
        custom_provider: {
          action: editing ? "update" : "create",
          ...(editing ? { provider_id: editing.provider_id } : {}),
          display_name: displayName.trim(),
          base_url: baseUrl.trim(),
          api_format: apiFormat,
          reasoning_format: reasoningFormat,
          model_ids: modelIds,
          api_keys: rowsToSubmission(editing?.api_keys.revision ?? null, keyRows),
        },
      });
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

  const handleDelete = async () => {
    if (!editing) return;
    setSaving(true);
    try {
      const res = await api.applyConfig({
        custom_provider: { action: "delete", provider_id: editing.provider_id },
      });
      if (!res.applied) {
        setErrors(res.errors || []);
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

  return (
    <Modal
      open={open}
      onClose={onClose}
      closeLabel={t.common.close}
      maxWidthClass="max-w-xl"
      title={editing ? t.providers.customModal.editTitle : t.providers.customModal.createTitle}
      footer={
        <div className="w-full flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {editing && !confirmDelete && (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {t.common.delete}
              </button>
            )}
            {editing && confirmDelete && (
              <>
                <span className="text-xs text-red-600 dark:text-red-400 hidden sm:inline">
                  {t.providers.deleteCustomConfirm}
                </span>
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={saving}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg bg-red-600 hover:bg-red-700 text-white transition-colors whitespace-nowrap"
                >
                  {t.common.delete}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  disabled={saving}
                  className="px-2.5 py-1.5 text-xs font-medium rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                >
                  {t.common.cancel}
                </button>
              </>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium rounded-lg text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors"
            >
              {t.common.cancel}
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white disabled:opacity-50 transition-colors"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {editing ? t.providers.customModal.saveUpdate : t.providers.customModal.saveCreate}
            </button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        {errors.length > 0 && (
          <div className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 p-3 text-sm text-red-700 dark:text-red-300 space-y-1">
            {errors.map((e, i) => (
              <div key={i} className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{e}</span>
              </div>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-slate-800 dark:text-slate-200">
              {t.providers.customModal.displayName}
            </label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder={t.providers.customModal.displayNamePlaceholder}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0E121A] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-medium text-slate-800 dark:text-slate-200">
              {t.providers.customModal.apiFormat}
            </label>
            <select
              value={apiFormat}
              onChange={(e) => {
                const next = e.target.value as "openai_chat" | "openai_responses" | "anthropic_messages";
                setApiFormat(next);
                setReasoningFormat("provider_default");
              }}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0E121A] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
            >
              <option value="openai_chat">OpenAI Chat Completions</option>
              <option value="openai_responses">OpenAI Responses</option>
              <option value="anthropic_messages">Anthropic Messages</option>
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-sm font-medium text-slate-800 dark:text-slate-200">
            {t.providers.customModal.baseUrl}
          </label>
          <input
            type="url"
            value={baseUrl}
            onChange={(e) => setBaseUrl(e.target.value)}
            placeholder={t.providers.customModal.baseUrlPlaceholder}
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0E121A] px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-sm font-medium text-slate-800 dark:text-slate-200">
            {t.providers.customModal.reasoningFormat}
          </label>
          <select
            value={reasoningFormat}
            onChange={(e) => setReasoningFormat(e.target.value)}
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0E121A] px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
          >
            {availableReasoning.map((fmt) => (
              <option key={fmt} value={fmt}>
                {fmt}
              </option>
            ))}
          </select>
        </div>

        <ApiKeyListEditor
          lang={lang}
          rows={keyRows}
          onChange={setKeyRows}
          rowErrors={rowErrors}
        />

        <div className="space-y-1.5">
          <label className="text-sm font-medium text-slate-800 dark:text-slate-200">
            {t.providers.customModal.models}
          </label>
          <textarea
            rows={3}
            value={modelsText}
            onChange={(e) => setModelsText(e.target.value)}
            placeholder={t.providers.customModal.modelsPlaceholder}
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0E121A] px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
          />
        </div>
      </div>
    </Modal>
  );
}
