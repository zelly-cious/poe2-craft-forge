"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Info,
  Search,
  Terminal,
  Trash2,
  Wrench,
  X,
} from "lucide-react";
import type { DiagnosticEntry } from "@/lib/poe2/types";
import { formatDebugReport } from "@/lib/poe2/diagnostics";

export interface DiagnosticsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  entries: DiagnosticEntry[];
  onClear: () => void;
  appContext?: Record<string, unknown>;
}

type SeverityFilter = "all" | DiagnosticEntry["severity"];
type SourceFilter = "all" | DiagnosticEntry["source"];

const SOURCE_OPTIONS: { value: SourceFilter; label: string }[] = [
  { value: "all", label: "All Sources" },
  { value: "craft", label: "Craft" },
  { value: "api", label: "API" },
  { value: "oauth", label: "OAuth" },
  { value: "parser", label: "Parser" },
  { value: "data", label: "Data" },
  { value: "icon", label: "Icon" },
  { value: "storage", label: "Storage" },
  { value: "montecarlo", label: "Monte Carlo" },
];

function formatShortTime(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    });
  } catch {
    return iso;
  }
}

export function DiagnosticsDrawer({
  isOpen,
  onClose,
  entries,
  onClear,
  appContext,
}: DiagnosticsDrawerProps) {
  const [severityFilter, setSeverityFilter] = useState<SeverityFilter>("all");
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  const counts = useMemo(() => {
    let errors = 0;
    let warnings = 0;
    let info = 0;
    for (const entry of entries) {
      if (entry.severity === "error") errors += 1;
      else if (entry.severity === "warning") warnings += 1;
      else info += 1;
    }
    return { all: entries.length, errors, warnings, info };
  }, [entries]);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return entries.filter((entry) => {
      if (severityFilter !== "all" && entry.severity !== severityFilter) {
        return false;
      }
      if (sourceFilter !== "all" && entry.source !== sourceFilter) {
        return false;
      }
      if (q) {
        const haystack = [
          entry.code,
          entry.source,
          entry.message,
          entry.details ?? "",
          entry.hint ?? "",
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [entries, severityFilter, sourceFilter, searchQuery]);

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleCopyReport = async () => {
    const report = formatDebugReport(entries, appContext);
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(report);
      } else {
        const textarea = document.createElement("textarea");
        textarea.value = report;
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand("copy");
        document.body.removeChild(textarea);
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failures in restricted contexts.
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Diagnostics and Error Log"
      onClick={onClose}
    >
      <aside
        className="flex h-full w-full max-w-2xl flex-col border-l border-[#c89b54]/30 bg-[#0d0d14] text-[#e6dfd3] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#c89b54]/20 bg-[#111118] px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-md border border-[#c89b54]/35 bg-[#171722] text-[#e8c786]">
              <Terminal className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-display text-sm font-semibold tracking-wide text-[#e8c786]">
                Diagnostics &amp; Error Log
              </h2>
              <p className="text-[11px] text-[#9b9384]">
                {counts.errors} errors · {counts.warnings} warnings ·{" "}
                {counts.info} info
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyReport}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#c89b54]/40 bg-[#1a1814] px-2.5 py-1.5 text-xs font-medium text-[#e8c786] transition hover:border-[#e8c786]/70 hover:bg-[#252119]"
              title="Copy full Markdown & JSON troubleshooting report"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#52d681]" />
                  <span className="text-[#52d681]">Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy Debug Report</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onClear}
              disabled={entries.length === 0}
              className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-[#171722] px-2.5 py-1.5 text-xs font-medium text-[#c5bdb0] transition hover:border-red-500/40 hover:text-red-300 disabled:cursor-not-allowed disabled:opacity-40"
              title="Clear all diagnostic entries"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Clear</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close diagnostics drawer"
              className="rounded-md border border-white/10 bg-[#171722] p-1.5 text-[#a8a093] transition hover:border-[#c89b54]/40 hover:text-[#e8c786]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="space-y-2.5 border-b border-[#c89b54]/15 bg-[#101017] px-4 py-3">
          {/* Severity Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                {
                  id: "all" as const,
                  label: "All",
                  count: counts.all,
                  activeClass:
                    "border-[#c89b54]/70 bg-[#c89b54]/20 text-[#e8c786]",
                },
                {
                  id: "error" as const,
                  label: "Errors",
                  count: counts.errors,
                  activeClass:
                    "border-red-500/70 bg-red-500/20 text-red-200",
                },
                {
                  id: "warning" as const,
                  label: "Warnings",
                  count: counts.warnings,
                  activeClass:
                    "border-amber-500/70 bg-amber-500/20 text-amber-200",
                },
                {
                  id: "info" as const,
                  label: "Info",
                  count: counts.info,
                  activeClass:
                    "border-sky-500/70 bg-sky-500/20 text-sky-200",
                },
              ] as const
            ).map((pill) => {
              const active = severityFilter === pill.id;
              return (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setSeverityFilter(pill.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                    active
                      ? pill.activeClass
                      : "border-white/10 bg-[#171722] text-[#a79f91] hover:border-[#c89b54]/35 hover:text-[#e6dfd3]"
                  }`}
                >
                  <span>{pill.label}</span>
                  <span className="rounded-full bg-black/35 px-1.5 py-0.2 font-mono text-[10px]">
                    {pill.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Search & Source Filter */}
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#8d8578]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search code, message, details, or fix hint..."
                className="w-full rounded-md border border-white/10 bg-[#171722] py-1.5 pr-3 pl-8 text-xs text-[#e6dfd3] placeholder-[#7d7569] outline-none transition focus:border-[#c89b54]/55"
              />
            </div>

            <select
              aria-label="Filter by source"
              value={sourceFilter}
              onChange={(e) =>
                setSourceFilter(e.target.value as SourceFilter)
              }
              className="rounded-md border border-white/10 bg-[#171722] px-2.5 py-1.5 text-xs text-[#e6dfd3] outline-none transition focus:border-[#c89b54]/55"
            >
              {SOURCE_OPTIONS.map((opt) => (
                <option
                  key={opt.value}
                  value={opt.value}
                  className="bg-[#111118] text-[#e6dfd3]"
                >
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Entries List */}
        <div className="flex-1 overflow-y-auto px-4 py-3">
          {filteredEntries.length === 0 ? (
            <div className="flex h-48 flex-col items-center justify-center rounded-lg border border-dashed border-white/10 bg-[#111118]/60 p-6 text-center">
              <Terminal className="mb-2 h-6 w-6 text-[#7d7569]" />
              <p className="text-sm font-medium text-[#cfc7b8]">
                {entries.length === 0
                  ? "No diagnostic events recorded yet"
                  : "No entries match your active filters"}
              </p>
              <p className="mt-1 text-xs text-[#8a8275]">
                {entries.length === 0
                  ? "Crafting errors, icon load warnings, API issues, and parser diagnostics will appear here."
                  : "Try clearing the search query or switching severity/source filters."}
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {filteredEntries.map((entry) => {
                const isExpanded = Boolean(expandedIds[entry.id]);
                const hasExtra = Boolean(entry.details || entry.hint);

                const severityStyles =
                  entry.severity === "error"
                    ? {
                        border: "border-red-500/35",
                        iconColor: "text-red-400",
                        codeBg: "bg-red-500/15 text-red-200 border-red-500/30",
                        Icon: AlertCircle,
                      }
                    : entry.severity === "warning"
                      ? {
                          border: "border-amber-500/35",
                          iconColor: "text-amber-400",
                          codeBg:
                            "bg-amber-500/15 text-amber-200 border-amber-500/30",
                          Icon: AlertTriangle,
                        }
                      : {
                          border: "border-sky-500/30",
                          iconColor: "text-sky-400",
                          codeBg:
                            "bg-sky-500/15 text-sky-200 border-sky-500/30",
                          Icon: Info,
                        };

                const SeverityIcon = severityStyles.Icon;

                return (
                  <div
                    key={entry.id}
                    className={`rounded-lg border ${severityStyles.border} bg-[#13131c] transition hover:bg-[#171722]`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleExpand(entry.id)}
                      className="flex w-full items-start gap-2.5 px-3 py-2.5 text-left"
                      aria-expanded={isExpanded}
                    >
                      <SeverityIcon
                        className={`mt-0.5 h-4 w-4 shrink-0 ${severityStyles.iconColor}`}
                      />

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            title={entry.timestamp}
                            className="font-mono text-[10px] text-[#8f8779]"
                          >
                            {formatShortTime(entry.timestamp)}
                          </span>
                          <span
                            className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${severityStyles.codeBg}`}
                          >
                            [{entry.code}]
                          </span>
                          <span className="rounded border border-[#c89b54]/25 bg-[#1c1a24] px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-[#c89b54]">
                            {entry.source}
                          </span>
                        </div>

                        <p className="mt-1 text-xs leading-relaxed text-[#ece5d8]">
                          {entry.message}
                        </p>

                        {!isExpanded && entry.hint && (
                          <p className="mt-1 truncate text-[11px] text-[#52d681]/90">
                            <span className="font-semibold">Fix:</span>{" "}
                            {entry.hint}
                          </p>
                        )}
                      </div>

                      {hasExtra && (
                        <span className="mt-0.5 shrink-0 text-[#8f8779]">
                          {isExpanded ? (
                            <ChevronDown className="h-4 w-4" />
                          ) : (
                            <ChevronRight className="h-4 w-4" />
                          )}
                        </span>
                      )}
                    </button>

                    {isExpanded && hasExtra && (
                      <div className="space-y-2 border-t border-white/8 bg-[#0e0e15] px-3 py-2.5 text-xs">
                        {entry.details && (
                          <div>
                            <div className="mb-1 font-mono text-[10px] uppercase tracking-wider text-[#8f8779]">
                              Diagnostic Details
                            </div>
                            <pre className="max-h-48 overflow-auto rounded border border-white/8 bg-[#09090d] p-2 font-mono text-[11px] leading-relaxed whitespace-pre-wrap break-words text-[#cfc7b8]">
                              {entry.details}
                            </pre>
                          </div>
                        )}

                        {entry.hint && (
                          <div className="flex items-start gap-2 rounded border border-[#52d681]/25 bg-[#52d681]/8 px-2.5 py-2 text-[#b8f0cb]">
                            <Wrench className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#52d681]" />
                            <div className="text-[11px] leading-relaxed">
                              <span className="font-semibold text-[#52d681]">
                                Fix:{" "}
                              </span>
                              {entry.hint}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-[#c89b54]/15 bg-[#111118] px-4 py-2 text-[11px] text-[#8d8578]">
          <span>
            Showing {filteredEntries.length} of {entries.length} entries
          </span>
          <span>Press Esc to close</span>
        </div>
      </aside>
    </div>
  );
}

export default DiagnosticsDrawer;
