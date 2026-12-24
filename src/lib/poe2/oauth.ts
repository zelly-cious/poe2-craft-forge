import crypto from "node:crypto";
import type { PoeAccountSession } from "./types";

export const POE_OAUTH_AUTHORIZE_URL =
  "https://www.pathofexile.com/oauth/authorize";
export const POE_OAUTH_TOKEN_URL = "https://www.pathofexile.com/oauth/token";
export const POE_API_PROFILE_URL = "https://api.pathofexile.com/profile";
export const POE_API_CHARACTER_URL = "https://api.pathofexile.com/character";

export const POE_OAUTH_SCOPES = "account:profile account:characters";
export const POE_USER_AGENT =
  "OAuth poe2-craft-forge/1.0 (contact: developer)";

export const POE_PKCE_COOKIE = "poe2_oauth_pkce";
export const POE_SESSION_COOKIE = "poe2_session";

export type PoeCharacterSummary = NonNullable<
  PoeAccountSession["characters"]
>[number];

export interface PoePkcePayload {
  verifier: string;
  state: string;
  createdAt: number;
}

export interface PoeSessionPayload {
  accessToken: string;
  refreshToken?: string;
  tokenType?: string;
  expiresAt?: number;
  accountName: string;
  realm?: string;
  uuid?: string;
  characters?: PoeCharacterSummary[];
}

export interface StructuredApiError {
  code: string;
  message: string;
  details: string;
  hint: string;
  timestamp: string;
}

export interface StructuredApiErrorResponse {
  ok: false;
  error: StructuredApiError;
}

export function createStructuredError(
  code: string,
  message: string,
  details: string,
  hint: string
): StructuredApiErrorResponse {
  return {
    ok: false,
    error: {
      code,
      message,
      details,
      hint,
      timestamp: new Date().toISOString(),
    },
  };
}

export function buildPoeAuthRedirectUrl(
  appBaseUrl: string,
  status: "connected" | "error" | "unconfigured",
  error?: { code: string; detail: string }
): URL {
  const url = new URL("/", appBaseUrl);
  url.searchParams.set("poe_auth", status);
  if (error) {
    url.searchParams.set("poe_error_code", error.code);
    url.searchParams.set("poe_error_detail", error.detail.slice(0, 240));
  }
  return url;
}

export async function extractUpstreamErrorDetail(
  response: Response
): Promise<string> {
  const base = `HTTP ${response.status} ${response.statusText}`.trim();
  try {
    const text = (await response.text()).trim();
    if (!text) {
      return base;
    }
    try {
      const parsed: unknown = JSON.parse(text);
      if (parsed && typeof parsed === "object") {
        const record = parsed as Record<string, unknown>;
        if (typeof record.error_description === "string" && record.error_description) {
          return `${base}: ${record.error_description.slice(0, 180)}`;
        }
        if (
          record.error &&
          typeof record.error === "object" &&
          typeof (record.error as Record<string, unknown>).message === "string"
        ) {
          return `${base}: ${String((record.error as Record<string, unknown>).message).slice(0, 180)}`;
        }
        if (typeof record.error === "string" && record.error) {
          return `${base}: ${record.error.slice(0, 180)}`;
        }
        if (typeof record.message === "string" && record.message) {
          return `${base}: ${record.message.slice(0, 180)}`;
        }
      }
    } catch {
      // Not JSON — fall back to plain text snippet
    }
    return `${base}: ${text.slice(0, 180)}`;
  } catch {
    return base;
  }
}

export function isPoeOAuthConfigured(): boolean {
  return Boolean(process.env.POE_CLIENT_ID);
}

export function generateCodeVerifier(): string {
  return crypto.randomBytes(32).toString("base64url");
}

export function generateCodeChallenge(verifier: string): string {
  return crypto.createHash("sha256").update(verifier).digest("base64url");
}

export function generateState(): string {
  return crypto.randomBytes(24).toString("base64url");
}

export function timingSafeStringEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

export function encodeBase64UrlJson<T>(data: T): string {
  return Buffer.from(JSON.stringify(data), "utf8").toString("base64url");
}

export function decodeBase64UrlJson<T>(value: string | undefined): T | null {
  if (!value) {
    return null;
  }
  try {
    const json = Buffer.from(value, "base64url").toString("utf8");
    const parsed: unknown = JSON.parse(json);
    if (parsed === null || typeof parsed !== "object") {
      return null;
    }
    return parsed as T;
  } catch {
    return null;
  }
}

export function getAppBaseUrl(requestUrl?: string): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured) {
    return configured.replace(/\/+$/, "");
  }
  if (requestUrl) {
    try {
      return new URL(requestUrl).origin;
    } catch {
      // fall through to default
    }
  }
  return "http://localhost:3000";
}

export function getPoeRedirectUri(requestUrl?: string): string {
  const configured = process.env.POE_REDIRECT_URI?.trim();
  if (configured) {
    return configured;
  }
  return `${getAppBaseUrl(requestUrl)}/api/auth/poe/callback`;
}

export function getSecureCookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge,
  };
}

export function isSessionValid(
  session: PoeSessionPayload | null
): session is PoeSessionPayload {
  if (!session || !session.accessToken || !session.accountName) {
    return false;
  }
  if (typeof session.expiresAt === "number" && Date.now() >= session.expiresAt) {
    return false;
  }
  return true;
}

export function normalizePoeCharacters(raw: unknown): PoeCharacterSummary[] {
  let list: unknown[] = [];
  if (Array.isArray(raw)) {
    list = raw;
  } else if (
    raw &&
    typeof raw === "object" &&
    "characters" in raw &&
    Array.isArray((raw as { characters?: unknown }).characters)
  ) {
    list = (raw as { characters: unknown[] }).characters;
  }

  return list
    .filter(
      (entry): entry is Record<string, unknown> =>
        entry !== null && typeof entry === "object"
    )
    .map((entry, index) => ({
      id:
        typeof entry.id === "string" && entry.id
          ? entry.id
          : typeof entry.name === "string" && entry.name
            ? `${entry.name}-${index}`
            : `char-${index}`,
      name: typeof entry.name === "string" ? entry.name : "Unknown",
      class: typeof entry.class === "string" ? entry.class : "Unknown",
      league: typeof entry.league === "string" ? entry.league : "Standard",
      level: typeof entry.level === "number" ? entry.level : 1,
    }));
}
