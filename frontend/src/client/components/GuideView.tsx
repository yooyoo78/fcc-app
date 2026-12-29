import { Check, CheckCircle2, ChevronDown, Circle, Copy } from "lucide-react";
import { useState } from "react";
import { I18N } from "../i18n";
import type { AdminConfigResponse, Lang, ViewId } from "../types";

interface GuideViewProps {
  lang: Lang;
  config: AdminConfigResponse;
  onNavigate: (view: ViewId) => void;
  onNotify: (msg: string, kind?: "ok" | "error") => void;
}

type SnippetTab = "curl" | "anthropic" | "openai" | "claude-cli" | "gemini";

export function GuideView({ lang, config, onNavigate, onNotify }: GuideViewProps) {
  const t = I18N[lang];
  const [snippetTab, setSnippetTab] = useState<SnippetTab>("curl");
  const [copied, setCopied] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [activeToc, setActiveToc] = useState<string>("quickstart");

  const origin = typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";
  const hasConfiguredProvider = config.provider_status.some((p) => p.status === "configured");
  const modelField = config.fields.find((f) => f.key === "MODEL");
  const activeModel =
    (typeof modelField?.value === "string" && modelField.value) ||
    "nvidia_nim/nvidia/nemotron-3.5-super-vl-120b-a12b";
  const authField = config.fields.find((f) => f.key === "REQUIRE_API_KEY");
  const authRequired = typeof authField?.value === "string" && authField.value.toLowerCase() === "true";

  const snippets: Record<SnippetTab, { label: string; code: string }> = {
    curl: {
      label: "cURL",
      code: `curl -X POST "${origin}/v1/chat/completions" \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer YOUR_PROXY_TOKEN" \\
  -d '{
    "model": "${activeModel}",
    "messages": [
      { "role": "user", "content": "Hello from Free Claude Code!" }
    ]
  }'`,
    },
    anthropic: {
      label: "Anthropic SDK",
      code: `import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic({
  baseURL: "${origin}",
  apiKey: process.env.FCC_API_KEY ?? "local-dev",
});

const message = await client.messages.create({
  model: "claude-sonnet-4-5",
  max_tokens: 1024,
  messages: [{ role: "user", content: "Summarize this project." }],
});`,
    },
    openai: {
      label: "OpenAI SDK",
      code: `import OpenAI from "openai";

const client = new OpenAI({
  baseURL: "${origin}/v1",
  apiKey: process.env.FCC_API_KEY ?? "local-dev",
});

const res = await client.chat.completions.create({
  model: "${activeModel}",
  messages: [{ role: "user", content: "Write a TypeScript helper." }],
});`,
    },
    "claude-cli": {
      label: "Claude Code CLI",
      code: `export ANTHROPIC_BASE_URL="${origin}"
export ANTHROPIC_AUTH_TOKEN="YOUR_PROXY_TOKEN"
claude`,
    },
    gemini: {
      label: "Gemini REST",
      code: `curl -X POST "${origin}/v1beta/models/gemini-2.5-flash:generateContent" \\
  -H "Content-Type: application/json" \\
  -H "x-goog-api-key: YOUR_PROXY_TOKEN" \\
  -d '{
    "contents": [
      { "parts": [{ "text": "Hello Gemini passthrough!" }] }
    ]
  }'`,
    },
  };

  const handleCopySnippet = async () => {
    try {
      await navigator.clipboard.writeText(snippets[snippetTab].code);
      setCopied(true);
      onNotify(t.common.copied, "ok");
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      onNotify(t.common.errorTitle, "error");
    }
  };

  const jumpTo = (id: string) => {
    setActiveToc(id);
    const el = document.getElementById(`guide-${id}`);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const checklistState: Record<string, { done: boolean; target: ViewId }> = {
    key: { done: hasConfiguredProvider, target: "providers" },
    model: { done: Boolean(modelField?.value), target: "models" },
    auth: { done: authRequired, target: "runtime" },
    test: { done: hasConfiguredProvider && Boolean(modelField?.value), target: "overview" },
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
          {t.guide.title}
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
          {t.guide.subtitle}
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
        {/* Main documentation column */}
        <div className="xl:col-span-9 space-y-10 min-w-0">
          {/* Live readiness checklist */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131720] p-5">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {t.guide.checklistTitle}
            </h2>
            <ul className="mt-3 divide-y divide-slate-100 dark:divide-slate-800/80">
              {t.guide.checklistItems.map((item) => {
                const st = checklistState[item.id] ?? { done: false, target: "overview" as ViewId };
                return (
                  <li key={item.id} className="py-2.5 flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0">
                      {st.done ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
                      ) : (
                        <Circle className="w-4 h-4 text-slate-300 dark:text-slate-600 shrink-0 mt-0.5" />
                      )}
                      <span
                        className={`text-sm leading-snug ${
                          st.done
                            ? "text-slate-500 dark:text-slate-400 line-through"
                            : "text-slate-800 dark:text-slate-200"
                        }`}
                      >
                        {item.label}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate(st.target)}
                      className="text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline whitespace-nowrap shrink-0 mt-0.5"
                    >
                      {t.common.configure}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>

          {/* 1. Quick Start */}
          <section id="guide-quickstart" className="scroll-mt-20 space-y-4">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 border-b border-slate-200 dark:border-slate-800 pb-2">
              {t.guide.sections[0].title}
            </h2>
            <ol className="space-y-3">
              {t.guide.quickSteps.map((step, idx) => (
                <li
                  key={idx}
                  className="flex gap-4 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131720]"
                >
                  <span className="w-7 h-7 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900/60 text-emerald-800 dark:text-emerald-300 text-xs font-mono font-semibold flex items-center justify-center shrink-0 tabular-nums">
                    {idx + 1}
                  </span>
                  <div className="min-w-0 space-y-1">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {step.title}
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      {step.body}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          {/* 2. Provider Setup */}
          <section id="guide-providers" className="scroll-mt-20 space-y-4">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 border-b border-slate-200 dark:border-slate-800 pb-2">
              {t.guide.sections[1].title}
            </h2>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131720] divide-y divide-slate-100 dark:divide-slate-800/80 overflow-hidden">
              {t.guide.providerGuides.map((pg, idx) => (
                <div key={idx} className="p-4 space-y-1">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {pg.name}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    {pg.steps}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* 3. API Endpoints & Snippets */}
          <section id="guide-endpoints" className="scroll-mt-20 space-y-4">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 border-b border-slate-200 dark:border-slate-800 pb-2">
              {t.guide.sections[2].title}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {t.guide.endpointsNote}
            </p>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131720] overflow-hidden">
              <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0F131B]">
                <div className="flex items-center gap-1 overflow-x-auto">
                  {(Object.keys(snippets) as SnippetTab[]).map((key) => {
                    const active = snippetTab === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => {
                          setSnippetTab(key);
                          setCopied(false);
                        }}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                          active
                            ? "bg-white dark:bg-[#131720] text-emerald-700 dark:text-emerald-400 border border-slate-200 dark:border-slate-700 shadow-xs"
                            : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 border border-transparent"
                        }`}
                      >
                        {snippets[key].label}
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={handleCopySnippet}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                >
                  {copied ? (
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
              </div>
              <pre className="p-4 text-xs font-mono leading-relaxed overflow-x-auto bg-slate-950 text-slate-100">
                <code>{snippets[snippetTab].code}</code>
              </pre>
            </div>
          </section>

          {/* 4. Routing & Fallbacks */}
          <section id="guide-routing" className="scroll-mt-20 space-y-4">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 border-b border-slate-200 dark:border-slate-800 pb-2">
              {t.guide.sections[3].title}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {t.guide.routingCards.map((card, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131720] p-4 space-y-1.5"
                >
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {card.title}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {card.body}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* 5. Cloud vs Local */}
          <section id="guide-cloud-vs-local" className="scroll-mt-20 space-y-4">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 border-b border-slate-200 dark:border-slate-800 pb-2">
              {t.guide.sections[4].title}
            </h2>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131720] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50/70 dark:bg-[#0F131B] text-xs font-medium text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="px-4 py-2.5">{t.guide.compareHeaders.feature}</th>
                      <th className="px-4 py-2.5 whitespace-nowrap">{t.guide.compareHeaders.cloud}</th>
                      <th className="px-4 py-2.5 whitespace-nowrap">{t.guide.compareHeaders.local}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {t.guide.compareRows.map((row, idx) => (
                      <tr key={idx}>
                        <td className="px-4 py-3 text-slate-800 dark:text-slate-200">{row.feature}</td>
                        <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                          {row.cloud}
                        </td>
                        <td className="px-4 py-3 text-xs font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                          {row.local}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          {/* 6. FAQ */}
          <section id="guide-faq" className="scroll-mt-20 space-y-4">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 border-b border-slate-200 dark:border-slate-800 pb-2">
              {t.guide.sections[5].title}
            </h2>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131720] divide-y divide-slate-100 dark:divide-slate-800/80 overflow-hidden">
              {t.guide.faqs.map((faq, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div key={idx}>
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors"
                    >
                      <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                        {faq.q}
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                          isOpen ? "rotate-180" : ""
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <div className="px-5 pb-4 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                        {faq.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* Sticky side list TOC */}
        <aside className="hidden xl:block xl:col-span-3 sticky top-20">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131720] p-4 space-y-3">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {t.guide.tocTitle}
            </div>
            <nav className="space-y-0.5">
              {t.guide.sections.map((sec) => {
                const active = activeToc === sec.id;
                return (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => jumpTo(sec.id)}
                    className={`w-full text-left px-2.5 py-1.5 text-xs rounded-md transition-colors ${
                      active
                        ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 font-medium"
                        : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60"
                    }`}
                  >
                    {sec.title}
                  </button>
                );
              })}
            </nav>
          </div>
        </aside>
      </div>
    </div>
  );
}
