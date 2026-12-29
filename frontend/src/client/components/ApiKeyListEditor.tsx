import { ArrowDown, ArrowUp, Eye, EyeOff, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { I18N } from "../i18n";
import type { CredentialProjection, CredentialRowError, CredentialSubmission, Lang } from "../types";

export interface EditableKeyRow {
  uid: string;
  reference?: number;
  value: string;
}

export function projectionToRows(proj?: CredentialProjection | null): EditableKeyRow[] {
  return (proj?.entries ?? []).map((entry, idx) => ({
    uid: `ref-${entry.reference}-${idx}`,
    reference: entry.reference,
    value: "",
  }));
}

export function rowsToSubmission(
  revision: string | null,
  rows: EditableKeyRow[],
): CredentialSubmission {
  return {
    revision,
    entries: rows.map((row) => {
      const trimmed = row.value.trim();
      if (trimmed || row.reference === undefined) {
        return { value: trimmed };
      }
      return { retain: row.reference };
    }),
  };
}

interface ApiKeyListEditorProps {
  lang: Lang;
  rows: EditableKeyRow[];
  onChange: (rows: EditableKeyRow[]) => void;
  locked?: boolean;
  rowErrors?: CredentialRowError[];
}

export function ApiKeyListEditor({
  lang,
  rows,
  onChange,
  locked = false,
  rowErrors = [],
}: ApiKeyListEditorProps) {
  const t = I18N[lang];
  const [revealed, setRevealed] = useState<Set<string>>(new Set());

  const errorByIndex = new Map<number, string>();
  rowErrors.forEach((e) => errorByIndex.set(e.index, e.message));

  const toggleReveal = (uid: string) => {
    setRevealed((prev) => {
      const next = new Set(prev);
      if (next.has(uid)) next.delete(uid);
      else next.add(uid);
      return next;
    });
  };

  const addRow = () => {
    onChange([...rows, { uid: `new-${Date.now()}-${Math.random()}`, value: "" }]);
  };

  const move = (index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= rows.length) return;
    const copy = [...rows];
    const [item] = copy.splice(index, 1);
    copy.splice(target, 0, item);
    onChange(copy);
  };

  const updateValue = (index: number, val: string) => {
    const copy = [...rows];
    copy[index] = { ...copy[index], value: val };
    onChange(copy);
  };

  const remove = (index: number) => {
    onChange(rows.filter((_, idx) => idx !== index));
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium text-slate-800 dark:text-slate-200">
          {t.providers.keyEditorTitle}
        </span>
        {!locked && (
          <button
            type="button"
            onClick={addRow}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            {t.providers.addKey}
          </button>
        )}
      </div>

      {rows.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 px-4 py-5 text-sm text-slate-500 dark:text-slate-400">
          {t.providers.keyEditorEmpty}
        </div>
      ) : (
        <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-[#0E121A]">
          {rows.map((row, idx) => {
            const isSaved = row.reference !== undefined;
            const err = errorByIndex.get(idx);
            const isShown = revealed.has(row.uid);
            return (
              <div key={row.uid} className="p-3 space-y-1.5">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 w-6 shrink-0">
                    #{idx + 1}
                  </span>
                  <div className="relative flex-1 min-w-0">
                    <input
                      type={isShown ? "text" : "password"}
                      value={row.value}
                      disabled={locked}
                      onChange={(e) => updateValue(idx, e.target.value)}
                      placeholder={
                        isSaved
                          ? `${t.providers.savedKeyLabel(row.reference ?? idx)} — ${t.common.maskedHint}`
                          : t.providers.newKeyPlaceholder
                      }
                      className={`w-full rounded-lg border px-3 py-2 pr-9 text-sm font-mono bg-white dark:bg-[#131720] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-600/30 dark:focus:ring-emerald-500/30 ${
                        err
                          ? "border-red-500 dark:border-red-500"
                          : "border-slate-300 dark:border-slate-700"
                      } disabled:opacity-60`}
                    />
                    <button
                      type="button"
                      onClick={() => toggleReveal(row.uid)}
                      aria-label={isShown ? "Hide key" : "Show key"}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                    >
                      {isShown ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                  {!locked && (
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => move(idx, -1)}
                        disabled={idx === 0}
                        title={t.common.moveUp}
                        aria-label={t.common.moveUp}
                        className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800 disabled:opacity-30"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => move(idx, 1)}
                        disabled={idx === rows.length - 1}
                        title={t.common.moveDown}
                        aria-label={t.common.moveDown}
                        className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800 disabled:opacity-30"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => remove(idx)}
                        title={t.common.remove}
                        aria-label={t.common.remove}
                        className="p-1.5 rounded-md text-slate-500 hover:text-red-600 hover:bg-red-50 dark:text-slate-400 dark:hover:text-red-400 dark:hover:bg-red-950/40"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
                {err && <p className="pl-8 text-xs text-red-600 dark:text-red-400">{err}</p>}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
