"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  X,
  ClipboardPaste,
  Link2,
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  LogOut,
  ExternalLink,
  ShieldCheck,
  User,
  KeyRound,
} from "lucide-react";
import type { CraftedItem, PoeAccountSession } from "@/lib/poe2/types";
import { parsePoe2ItemText } from "@/lib/poe2/parser";
import { ItemTooltip } from "@/components/ItemTooltip";

export interface AccountImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  session: PoeAccountSession;
  onImportItem: (item: CraftedItem) => void;
  onRefreshSession: () => void;
}

type ModalTab = "paste" | "account";

const SAMPLE_POE2_RARE_BOW = `Item Class: Bows
Rarity: Rare
Storm Song
Dualstring Bow
--------
Quality: +20% (augmented)
Physical Damage: 162-298 (augmented)
Critical Hit Chance: 6.45% (augmented)
Attacks per Second: 1.48 (augmented)
--------
Requirements:
Level: 78
Dex: 212
--------
Sockets: S S
--------
Item Level: 82
--------
Bow Attacks fire an additional Arrow (implicit)
--------
168% increased Physical Damage (fractured)
Adds 32 to 58 Physical Damage
Adds 18 to 112 Lightning Damage
24% increased Attack Speed
+1.45% to Critical Hit Chance
+4 to Level of all Projectile Skills`;

function getInitialOauthRedirectError(): {
  code: string;
  message: string;
  details?: string;
  hint?: string;
  timestamp?: string;
} | null {
  if (typeof window === "undefined") return null;
  const params = new URLSearchParams(window.location.search);
  const poeAuth = params.get("poe_auth");
  if (poeAuth === "error") {
    const code = params.get("poe_error_code") || "OAUTH_CALLBACK_FAILED";
    const detail =
      params.get("poe_error_detail") ||
      "The Path of Exile 2 OAuth callback did not complete.";
    return {
      code,
      message: "Path of Exile 2 OAuth sign-in failed.",
      details: detail,
      hint: "Verify POE_CLIENT_ID and POE_REDIRECT_URI match your registered GGG OAuth app, then retry connecting.",
      timestamp: new Date().toISOString(),
    };
  }
  if (poeAuth === "unconfigured") {
    return {
      code: "OAUTH_NOT_CONFIGURED",
      message: "GGG OAuth 2.0 environment variables are not configured.",
      details:
        "POE_CLIENT_ID is not set on this deployment, so /api/auth/poe/login redirected back.",
      hint: "Set POE_CLIENT_ID and POE_REDIRECT_URI in Vercel Environment Variables and redeploy, or use Ctrl+C item paste.",
      timestamp: new Date().toISOString(),
    };
  }
  return null;
}

export function AccountImportModal({
  isOpen,
  onClose,
  session,
  onImportItem,
  onRefreshSession,
}: AccountImportModalProps) {
  const [accountError, setAccountError] = useState<{
    code: string;
    message: string;
    details?: string;
    hint?: string;
    timestamp?: string;
  } | null>(() => getInitialOauthRedirectError());
  const [activeTab, setActiveTab] = useState<ModalTab>(() =>
    getInitialOauthRedirectError() ? "account" : "paste"
  );
  const [rawText, setRawText] = useState("");
  const [disconnecting, setDisconnecting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // Close modal on Escape key
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  const parsedResult = useMemo(() => {
    if (!rawText.trim()) return null;
    return parsePoe2ItemText(rawText);
  }, [rawText]);

  if (!isOpen) return null;

  const handleLoadSample = () => {
    setRawText(SAMPLE_POE2_RARE_BOW);
  };

  const handleLoadIntoSimulator = () => {
    if (parsedResult && "item" in parsedResult) {
      onImportItem(parsedResult.item);
      onClose();
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    setAccountError(null);
    try {
      const res = await fetch("/api/auth/poe/status", { cache: "no-store" });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        const errObj = body?.error;
        setAccountError({
          code: errObj?.code || `HTTP_${res.status}`,
          message:
            errObj?.message || "Failed to fetch Path of Exile 2 OAuth status.",
          details:
            errObj?.details ||
            `GET /api/auth/poe/status returned HTTP ${res.status}.`,
          hint:
            errObj?.hint ||
            "Check server logs or retry in a moment. You can still use Ctrl+C item paste.",
          timestamp: errObj?.timestamp || new Date().toISOString(),
        });
      }
      await Promise.resolve(onRefreshSession());
    } catch (err) {
      setAccountError({
        code: "NETWORK_STATUS_ERROR",
        message: "Could not reach /api/auth/poe/status.",
        details: err instanceof Error ? err.message : "Network request failed.",
        hint: "Check your internet connection and confirm the server is running.",
        timestamp: new Date().toISOString(),
      });
    } finally {
      setTimeout(() => setRefreshing(false), 400);
    }
  };

  const handleDisconnect = async () => {
    setDisconnecting(true);
    setAccountError(null);
    try {
      const res = await fetch("/api/auth/poe/logout", { method: "POST" });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        const errObj = body?.error;
        setAccountError({
          code: errObj?.code || `HTTP_${res.status}`,
          message: errObj?.message || "Failed to disconnect PoE 2 account.",
          details:
            errObj?.details ||
            `POST /api/auth/poe/logout returned HTTP ${res.status}.`,
          hint:
            errObj?.hint ||
            "Try refreshing the page or clearing cookies for this site.",
          timestamp: errObj?.timestamp || new Date().toISOString(),
        });
        return;
      }
      onRefreshSession();
    } catch (err) {
      setAccountError({
        code: "NETWORK_LOGOUT_ERROR",
        message: "Could not reach /api/auth/poe/logout.",
        details: err instanceof Error ? err.message : "Network request failed.",
        hint: "Check your connection and try disconnecting again.",
        timestamp: new Date().toISOString(),
      });
    } finally {
      setDisconnecting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Import PoE 2 Item or Link Account"
    >
      <div
        className="poe-card relative flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border-[#c89b54]/45"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-zinc-800/90 bg-zinc-950/80 px-5 py-3.5">
          <div>
            <h2 className="font-display text-base font-semibold tracking-wide text-[#e8c786]">
              Import Item &amp; PoE 2 Account Link
            </h2>
            <p className="text-xs text-zinc-400">
              Paste any in-game Path of Exile 2 item or connect via GGG OAuth
              2.0 PKCE.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg border border-zinc-800 p-1.5 text-zinc-400 transition hover:border-zinc-600 hover:text-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tab Switcher */}
        <div className="flex border-b border-zinc-800/80 bg-zinc-950/50 px-5 pt-2.5">
          <button
            type="button"
            onClick={() => setActiveTab("paste")}
            className={`inline-flex items-center gap-2 border-b-2 px-4 py-2 text-xs font-semibold transition ${
              activeTab === "paste"
                ? "border-[#e8c786] text-[#f5df8c]"
                : "border-transparent text-zinc-400 hover:text-zinc-200"
            }`}
          >
            <ClipboardPaste className="h-3.5 w-3.5" />
            <span>In-Game Item Paste (Ctrl+C)</span>
            <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-medium text-emerald-300 border border-emerald-500/35">
              Instant
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("account")}
            className={`inline-flex items-center gap-2 border-b-2 px-4 py-2 text-xs font-semibold transition ${
              activeTab === "account"
                ? "border-[#e8c786] text-[#f5df8c]"
                : "border-transparent text-zinc-400 hover:text-zinc-200"
            }`}
          >
            <Link2 className="h-3.5 w-3.5" />
            <span>Path of Exile 2 Account (GGG OAuth)</span>
            {session.connected && (
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
            )}
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {activeTab === "paste" ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {/* Left: Paste Textarea */}
              <div className="flex flex-col space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="poe2-item-paste"
                    className="text-xs font-medium text-zinc-300"
                  >
                    Hover an item in PoE 2, press{" "}
                    <kbd className="rounded border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] text-[#e8c786]">
                      Ctrl+C
                    </kbd>
                    , and paste below:
                  </label>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleLoadSample}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#c89b54]/50 bg-[#c89b54]/15 px-3 py-1.5 text-xs font-medium text-[#f5df8c] transition hover:bg-[#c89b54]/25"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Load Sample PoE 2 Rare Bow</span>
                  </button>
                  {rawText && (
                    <button
                      type="button"
                      onClick={() => setRawText("")}
                      className="rounded-lg border border-zinc-800 px-2.5 py-1.5 text-xs text-zinc-400 hover:border-zinc-700 hover:text-zinc-200"
                    >
                      Clear
                    </button>
                  )}
                </div>

                <textarea
                  id="poe2-item-paste"
                  value={rawText}
                  onChange={(e) => setRawText(e.target.value)}
                  rows={14}
                  placeholder={`Item Class: Bows\nRarity: Rare\nStorm Song\nDualstring Bow\n--------\nItem Level: 82\n...`}
                  className="w-full flex-1 resize-none rounded-xl border border-zinc-700/80 bg-zinc-950/95 p-3 font-mono text-[11px] leading-relaxed text-zinc-200 placeholder:text-zinc-600 focus:border-[#c89b54]/70 focus:outline-none"
                />
              </div>

              {/* Right: Live Parse Preview */}
              <div className="flex flex-col space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-zinc-300">
                    Live Parse Preview
                  </span>
                  {parsedResult && "item" in parsedResult && (
                    <span className="inline-flex items-center gap-1 text-[11px] text-emerald-400">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Ready to import
                    </span>
                  )}
                </div>

                {!parsedResult ? (
                  <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-zinc-800 bg-zinc-950/50 p-6 text-center">
                    <ClipboardPaste className="mb-2 h-7 w-7 text-zinc-600" />
                    <p className="text-xs text-zinc-400">
                      Paste PoE 2 item text or click{" "}
                      <span className="text-[#e8c786]">
                        Load Sample PoE 2 Rare Bow
                      </span>{" "}
                      to preview your item here.
                    </p>
                  </div>
                ) : "error" in parsedResult ? (
                  <div
                    role="alert"
                    className="rounded-xl border border-red-500/50 bg-red-950/40 p-4 text-xs text-red-100 space-y-2"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <AlertTriangle className="h-4 w-4 text-red-400" />
                      <span className="font-semibold text-red-200">
                        Could not parse item text
                      </span>
                      <code className="rounded border border-red-500/40 bg-red-950/80 px-1.5 py-0.5 font-mono text-[10px] text-red-300">
                        ITEM_PARSE_FAILED
                      </code>
                    </div>
                    <p className="leading-snug text-red-100/90">
                      {parsedResult.error}
                    </p>
                    <p className="text-[11px] text-amber-200/90">
                      <span className="font-semibold text-amber-300">
                        Suggested fix:
                      </span>{" "}
                      Make sure you copied the full tooltip directly from Path
                      of Exile 2 with <code className="font-mono">Ctrl+C</code>{" "}
                      (including the <code className="font-mono">Rarity:</code>{" "}
                      and base name lines), or click{" "}
                      <button
                        type="button"
                        onClick={handleLoadSample}
                        className="underline font-semibold text-[#e8c786] hover:text-amber-200"
                      >
                        Load Sample PoE 2 Rare Bow
                      </button>{" "}
                      to see the expected format.
                    </p>
                  </div>
                ) : (
                  <>
                    <ItemTooltip
                      item={parsedResult.item}
                      compact
                      showAdvanced={false}
                    />

                    {parsedResult.warnings.length > 0 && (
                      <div className="rounded-xl border border-amber-500/40 bg-amber-950/30 p-3 text-[11px] text-amber-200">
                        <div className="mb-1 flex items-center gap-1.5 font-semibold text-amber-300">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          Parser Notes ({parsedResult.warnings.length})
                        </div>
                        <ul className="list-disc space-y-0.5 pl-4 text-amber-200/85">
                          {parsedResult.warnings.map((w, i) => (
                            <li key={i}>{w}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={handleLoadIntoSimulator}
                      className="w-full rounded-xl bg-gradient-to-r from-[#c89b54] to-[#e8c786] py-2.5 text-xs font-bold uppercase tracking-wider text-zinc-950 shadow-[0_6px_20px_rgba(200,155,84,0.3)] transition hover:brightness-110"
                    >
                      Load into Simulator
                    </button>
                  </>
                )}
              </div>
            </div>
          ) : (
            /* ==================== ACCOUNT TAB (GGG OAuth 2.0 PKCE) ==================== */
            <div className="space-y-4">
              {/* Dismissible OAuth / API Troubleshooting Panel */}
              {accountError && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-500/55 bg-red-950/45 p-3.5 text-xs text-red-100"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-red-200">
                            {accountError.message}
                          </span>
                          <code className="rounded border border-red-500/40 bg-red-950/80 px-1.5 py-0.5 font-mono text-[10px] text-red-300">
                            {accountError.code}
                          </code>
                        </div>
                        {accountError.details && (
                          <p className="leading-snug text-red-100/90">
                            {accountError.details}
                          </p>
                        )}
                        {accountError.hint && (
                          <p className="text-[11px] text-amber-200/90">
                            <span className="font-semibold text-amber-300">
                              Suggested fix:
                            </span>{" "}
                            {accountError.hint}
                          </p>
                        )}
                        {accountError.timestamp && (
                          <p className="font-mono text-[10px] text-red-300/60">
                            Timestamp: {accountError.timestamp}
                          </p>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setAccountError(null)}
                      aria-label="Dismiss account error"
                      className="rounded p-0.5 text-red-300/70 hover:bg-red-900/50 hover:text-red-100"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}

              {/* Connection Status Header Card */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-950/80 p-4">
                <div className="flex items-center gap-3">
                  <div
                    className={`flex h-10 w-10 items-center justify-center rounded-full border ${
                      session.connected
                        ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-400"
                        : session.oauthConfigured
                        ? "border-[#c89b54]/50 bg-[#c89b54]/15 text-[#e8c786]"
                        : "border-zinc-700 bg-zinc-900 text-zinc-400"
                    }`}
                  >
                    {session.connected ? (
                      <ShieldCheck className="h-5 w-5" />
                    ) : (
                      <KeyRound className="h-5 w-5" />
                    )}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-semibold text-zinc-100">
                        {session.connected
                          ? `Connected as ${session.accountName}`
                          : session.oauthConfigured
                          ? "GGG OAuth 2.0 Ready"
                          : "GGG OAuth Not Configured Yet"}
                      </h3>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          session.connected
                            ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                            : session.oauthConfigured
                            ? "bg-amber-500/15 text-amber-300 border border-amber-500/35"
                            : "bg-zinc-800 text-zinc-400 border border-zinc-700"
                        }`}
                      >
                        {session.connected
                          ? "Connected"
                          : session.oauthConfigured
                          ? "Disconnected"
                          : "Setup Required"}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-zinc-400">
                      Status endpoint:{" "}
                      <code className="font-mono text-[11px] text-zinc-300">
                        /api/auth/poe/status
                      </code>
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleRefresh}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700/80 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-[#c89b54]/60 hover:text-[#f5df8c]"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
                  />
                  <span>Refresh Status</span>
                </button>
              </div>

              {/* Connected State */}
              {session.connected ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-3">
                      <div className="text-[10px] uppercase tracking-wider text-zinc-500">
                        Account Name
                      </div>
                      <div className="mt-0.5 flex items-center gap-1.5 text-sm font-semibold text-[#f5df8c]">
                        <User className="h-3.5 w-3.5 text-[#c89b54]" />
                        {session.accountName}
                      </div>
                    </div>
                    <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-3">
                      <div className="text-[10px] uppercase tracking-wider text-zinc-500">
                        Realm
                      </div>
                      <div className="mt-0.5 font-mono text-sm font-semibold uppercase text-zinc-200">
                        {session.realm || "poe2"}
                      </div>
                    </div>
                    <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-3">
                      <div className="text-[10px] uppercase tracking-wider text-zinc-500">
                        Characters Found
                      </div>
                      <div className="mt-0.5 font-mono text-sm font-semibold text-emerald-300">
                        {session.characters?.length ?? 0}
                      </div>
                    </div>
                  </div>

                  {/* Characters List */}
                  <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-4">
                    <h4 className="mb-2.5 font-display text-xs font-semibold uppercase tracking-widest text-[#e8c786]">
                      Path of Exile 2 Characters
                    </h4>
                    {session.characters && session.characters.length > 0 ? (
                      <div className="max-h-52 space-y-1.5 overflow-y-auto pr-1">
                        {session.characters.map((ch) => (
                          <div
                            key={ch.id}
                            className="flex items-center justify-between rounded-lg border border-zinc-800/90 bg-zinc-900/70 px-3 py-2 text-xs"
                          >
                            <div>
                              <span className="font-semibold text-zinc-100">
                                {ch.name}
                              </span>
                              <span className="ml-2 text-zinc-400">
                                Level {ch.level} {ch.class}
                              </span>
                            </div>
                            <span className="rounded bg-zinc-950 px-2 py-0.5 font-mono text-[10px] text-[#e8c786] border border-zinc-800">
                              {ch.league}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-zinc-500">
                        No characters returned for this realm yet.
                      </p>
                    )}
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={handleDisconnect}
                      disabled={disconnecting}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/50 bg-red-950/40 px-4 py-2 text-xs font-semibold text-red-200 transition hover:bg-red-900/50 disabled:opacity-50"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span>
                        {disconnecting
                          ? "Disconnecting..."
                          : "Disconnect Account"}
                      </span>
                    </button>
                  </div>
                </div>
              ) : session.oauthConfigured ? (
                /* OAuth Configured but Not Connected */
                <div className="rounded-xl border border-[#c89b54]/40 bg-zinc-950/80 p-5 text-center">
                  <p className="mx-auto max-w-md text-xs leading-relaxed text-zinc-300">
                    Sign in securely with Grinding Gear Games using OAuth 2.0
                    PKCE to view your Path of Exile 2 account profile and
                    characters. Your credentials are never shared with this app.
                  </p>
                  <a
                    href="/api/auth/poe/login"
                    className="mt-4 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#c89b54] to-[#e8c786] px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-zinc-950 shadow-[0_6px_20px_rgba(200,155,84,0.3)] transition hover:brightness-110"
                  >
                    <Link2 className="h-4 w-4" />
                    <span>Connect Path of Exile 2 Account</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              ) : (
                /* OAuth Not Configured Yet — Clear Setup Instructions */
                <div className="space-y-3 rounded-xl border border-amber-500/35 bg-amber-950/15 p-4 text-xs text-zinc-300">
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                    <div className="space-y-1.5">
                      <h4 className="font-semibold text-amber-200">
                        How to Enable Live GGG OAuth 2.0 PKCE Login
                      </h4>
                      <p className="leading-relaxed text-zinc-300">
                        Grinding Gear Games requires manual OAuth application
                        registration by emailing{" "}
                        <a
                          href="mailto:oauth@grindinggear.com"
                          className="font-mono font-semibold text-[#e8c786] underline decoration-[#c89b54]/60 underline-offset-2 hover:text-amber-200"
                        >
                          oauth@grindinggear.com
                        </a>{" "}
                        with your app name, public PKCE client type, redirect
                        URI, and requested scopes (
                        <code className="font-mono text-[11px] text-zinc-200">
                          account:profile account:characters
                        </code>
                        ).
                      </p>
                    </div>
                  </div>

                  <div className="rounded-lg border border-zinc-800 bg-zinc-950/90 p-3">
                    <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#e8c786]">
                      Required Vercel Environment Variables
                    </div>
                    <div className="space-y-1.5 font-mono text-[11px]">
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded bg-zinc-900/90 px-2.5 py-1.5 border border-zinc-800">
                        <span className="font-semibold text-amber-300">
                          POE_CLIENT_ID
                        </span>
                        <span className="text-zinc-400">
                          Your approved GGG OAuth Client ID
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded bg-zinc-900/90 px-2.5 py-1.5 border border-zinc-800">
                        <span className="font-semibold text-amber-300">
                          POE_REDIRECT_URI
                        </span>
                        <span className="text-zinc-400">
                          https://your-domain.vercel.app/api/auth/poe/callback
                        </span>
                      </div>
                    </div>
                  </div>

                  <p className="text-[11px] text-zinc-400">
                    Once those 2 environment variables are set and redeployed,
                    the{" "}
                    <span className="text-[#e8c786]">
                      Connect Path of Exile 2 Account
                    </span>{" "}
                    button activates automatically. In the meantime, use the{" "}
                    <button
                      type="button"
                      onClick={() => setActiveTab("paste")}
                      className="font-semibold text-emerald-300 underline underline-offset-2 hover:text-emerald-200"
                    >
                      In-Game Item Paste (Ctrl+C)
                    </button>{" "}
                    tab to import any item immediately!
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default AccountImportModal;
