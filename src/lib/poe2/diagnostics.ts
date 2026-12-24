import type { DiagnosticEntry } from "./types";

const MAX_DIAGNOSTIC_ENTRIES = 200;
const ICON_DEDUPE_WINDOW_MS = 3000;

type DiagnosticInput = Omit<DiagnosticEntry, "id" | "timestamp">;
type DiagnosticListener = (entries: DiagnosticEntry[]) => void;

let diagnosticEntries: DiagnosticEntry[] = [];
let entryCounter = 0;
const listeners = new Set<DiagnosticListener>();
const recentIconDiagnostics = new Map<
  string,
  { recordedAt: number; entry: DiagnosticEntry }
>();

function notifyListeners(): void {
  const snapshot = diagnosticEntries.slice();
  for (const listener of listeners) {
    try {
      listener(snapshot);
    } catch {
      // Never let a subscriber failure break diagnostic logging.
    }
  }
}

function getIconDedupeKey(input: DiagnosticInput): string {
  return `${input.source}|${input.code}|${input.message}|${input.details ?? ""}`;
}

function pruneRecentIconDiagnostics(now: number): void {
  if (recentIconDiagnostics.size <= 64) return;
  for (const [key, record] of recentIconDiagnostics.entries()) {
    if (now - record.recordedAt > ICON_DEDUPE_WINDOW_MS) {
      recentIconDiagnostics.delete(key);
    }
  }
}

export function createDiagnosticEntry(
  input: DiagnosticInput,
): DiagnosticEntry {
  entryCounter += 1;
  const randomSuffix = Math.random().toString(36).slice(2, 7);
  return {
    id: `diag-${Date.now()}-${entryCounter}-${randomSuffix}`,
    timestamp: new Date().toISOString(),
    severity: input.severity,
    source: input.source,
    code: input.code,
    message: input.message,
    ...(input.details !== undefined ? { details: input.details } : {}),
    ...(input.hint !== undefined ? { hint: input.hint } : {}),
  };
}

export function getDiagnostics(): DiagnosticEntry[] {
  return diagnosticEntries.slice();
}

export function subscribeDiagnostics(
  listener: DiagnosticListener,
): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function pushDiagnostic(input: DiagnosticInput): DiagnosticEntry {
  const now = Date.now();

  if (input.source === "icon") {
    const key = getIconDedupeKey(input);
    const existing = recentIconDiagnostics.get(key);
    if (existing && now - existing.recordedAt < ICON_DEDUPE_WINDOW_MS) {
      return existing.entry;
    }
    pruneRecentIconDiagnostics(now);
    const entry = createDiagnosticEntry(input);
    recentIconDiagnostics.set(key, { recordedAt: now, entry });
    diagnosticEntries = [entry, ...diagnosticEntries].slice(
      0,
      MAX_DIAGNOSTIC_ENTRIES,
    );
    notifyListeners();
    return entry;
  }

  const entry = createDiagnosticEntry(input);
  diagnosticEntries = [entry, ...diagnosticEntries].slice(
    0,
    MAX_DIAGNOSTIC_ENTRIES,
  );
  notifyListeners();
  return entry;
}

export function clearDiagnostics(): void {
  diagnosticEntries = [];
  recentIconDiagnostics.clear();
  notifyListeners();
}

function safeJsonStringify(value: unknown): string {
  const seen = new WeakSet<object>();
  try {
    return JSON.stringify(
      value,
      (_key, val: unknown) => {
        if (typeof val === "object" && val !== null) {
          if (seen.has(val)) return "[Circular]";
          seen.add(val);
        }
        if (typeof val === "bigint") {
          return val.toString();
        }
        return val;
      },
      2,
    );
  } catch {
    return "{}";
  }
}

export function formatDebugReport(
  entries: DiagnosticEntry[],
  context?: Record<string, unknown>,
): string {
  const generatedAt = new Date().toISOString();
  const errorCount = entries.filter((e) => e.severity === "error").length;
  const warningCount = entries.filter((e) => e.severity === "warning").length;
  const infoCount = entries.filter((e) => e.severity === "info").length;

  const lines: string[] = [
    "# PoE 2 Craft Forge — Diagnostic Report",
    "",
    `- **Generated:** \`${generatedAt}\``,
    `- **Total Entries:** ${entries.length} (Errors: ${errorCount}, Warnings: ${warningCount}, Info: ${infoCount})`,
  ];

  if (context && Object.keys(context).length > 0) {
    lines.push("", "## App Context", "", "```json", safeJsonStringify(context), "```");
  }

  lines.push("", "## Diagnostic Log", "");

  if (entries.length === 0) {
    lines.push("_No diagnostic entries recorded._");
  } else {
    entries.forEach((entry, index) => {
      const severityTag = entry.severity.toUpperCase();
      lines.push(
        `### ${index + 1}. [${severityTag}] [${entry.code}] (${entry.source})`,
        `- **Timestamp:** \`${entry.timestamp}\``,
        `- **Message:** ${entry.message}`,
      );
      if (entry.details) {
        lines.push(`- **Details:**\n\`\`\`\n${entry.details}\n\`\`\``);
      }
      if (entry.hint) {
        lines.push(`- **Fix:** ${entry.hint}`);
      }
      lines.push("");
    });
  }

  const payload = {
    generatedAt,
    summary: {
      total: entries.length,
      errors: errorCount,
      warnings: warningCount,
      info: infoCount,
    },
    ...(context ? { context } : {}),
    entries,
  };

  lines.push("## Raw JSON", "", "```json", safeJsonStringify(payload), "```");

  return lines.join("\n");
}
