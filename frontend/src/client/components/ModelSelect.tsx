import { ChevronDown, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

interface ModelSelectProps {
  value: string;
  onChange: (value: string) => void;
  models: string[];
  modelLabels: Record<string, string>;
  placeholder?: string;
  allowClear?: boolean;
  clearLabel?: string;
  disabled?: boolean;
  id?: string;
}

export function ModelSelect({
  value,
  onChange,
  models,
  modelLabels,
  placeholder = "provider_id/model_name",
  allowClear = false,
  clearLabel = "Clear",
  disabled = false,
  id,
}: ModelSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const filtered = useMemo(() => {
    const q = (open ? query : "").trim().toLowerCase();
    if (!q) return models.slice(0, 60);
    return models
      .filter((m) => {
        const label = (modelLabels[m] || "").toLowerCase();
        return m.toLowerCase().includes(q) || label.includes(q);
      })
      .slice(0, 60);
  }, [models, modelLabels, open, query]);

  return (
    <div ref={containerRef} className="relative">
      <div className="relative flex items-center">
        <input
          id={id}
          type="text"
          value={open ? query : value}
          disabled={disabled}
          onFocus={() => {
            setQuery(value);
            setOpen(true);
          }}
          onChange={(e) => {
            const v = e.target.value;
            setQuery(v);
            onChange(v);
            if (!open) setOpen(true);
          }}
          placeholder={placeholder}
          autoComplete="off"
          className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0E121A] px-3 py-2 pr-14 text-sm font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-600/30 dark:focus:ring-emerald-500/30 disabled:opacity-60"
        />
        <div className="absolute right-2 flex items-center gap-1">
          {allowClear && value && !disabled && (
            <button
              type="button"
              onClick={() => {
                onChange("");
                setQuery("");
              }}
              aria-label={clearLabel}
              className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            disabled={disabled}
            onClick={() => {
              if (open) {
                setOpen(false);
              } else {
                setQuery(value);
                setOpen(true);
              }
            }}
            aria-label="Toggle model list"
            className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
          >
            <ChevronDown className={`w-4 h-4 transition-transform ${open ? "rotate-180" : ""}`} />
          </button>
        </div>
      </div>

      {open && filtered.length > 0 && (
        <div className="absolute z-30 mt-1.5 w-full max-h-64 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131720] shadow-lg divide-y divide-slate-100 dark:divide-slate-800/70">
          {filtered.map((m) => (
            <button
              key={m}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                onChange(m);
                setQuery(m);
                setOpen(false);
              }}
              className={`w-full text-left px-3 py-2 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors ${
                m === value ? "bg-emerald-50/70 dark:bg-emerald-950/30" : ""
              }`}
            >
              <div className="text-sm font-mono text-slate-900 dark:text-slate-100 truncate">
                {m}
              </div>
              {modelLabels[m] && (
                <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {modelLabels[m]}
                </div>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
