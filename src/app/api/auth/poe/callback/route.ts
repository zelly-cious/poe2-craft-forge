import { NextRequest, NextResponse } from "next/server";
import {
  POE_API_PROFILE_URL,
  POE_OAUTH_SCOPES,
  POE_OAUTH_TOKEN_URL,
  POE_PKCE_COOKIE,
  POE_SESSION_COOKIE,
  POE_USER_AGENT,
  buildPoeAuthRedirectUrl,
  decodeBase64UrlJson,
  encodeBase64UrlJson,
  extractUpstreamErrorDetail,
  getAppBaseUrl,
  getPoeRedirectUri,
  getSecureCookieOptions,
  isPoeOAuthConfigured,
  timingSafeStringEqual,
  type PoePkcePayload,
  type PoeSessionPayload,
} from "@/lib/poe2/oauth";


const PKCE_MAX_AGE_MS = 15 * 60 * 1000;
const DEFAULT_SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

interface PoeTokenResponse {
  access_token?: string;
  refresh_token?: string;
  token_type?: string;
  expires_in?: number;
}

interface PoeProfileResponse {
  uuid?: string;
  name?: string;
  realm?: string;
}

export async function GET(request: NextRequest) {
  const appBaseUrl = getAppBaseUrl(request.url);

  const redirectWithResult = (
    status: "connected" | "error" | "unconfigured",
    error?: { code: string; detail: string }
  ) => {
    const res = NextResponse.redirect(
      buildPoeAuthRedirectUrl(appBaseUrl, status, error)
    );
    res.cookies.set(POE_PKCE_COOKIE, "", getSecureCookieOptions(0));
    return res;
  };

  if (!isPoeOAuthConfigured()) {
    return redirectWithResult("unconfigured", {
      code: "POE_OAUTH_UNCONFIGURED",
      detail:
        "POE_CLIENT_ID is not configured on the server. Set POE_CLIENT_ID and POE_REDIRECT_URI in .env.local.",
    });
  }

  try {
    const searchParams = request.nextUrl.searchParams;
    const oauthError = searchParams.get("error");
    const oauthErrorDescription = searchParams.get("error_description");
    const code = searchParams.get("code");
    const state = searchParams.get("state");

    if (oauthError) {
      const normalizedCode =
        oauthError === "access_denied"
          ? "POE_OAUTH_ACCESS_DENIED"
          : "POE_OAUTH_PROVIDER_ERROR";
      const detail = oauthErrorDescription
        ? `GGG returned "${oauthError}": ${oauthErrorDescription}`
        : `GGG authorization returned error "${oauthError}".`;
      return redirectWithResult("error", { code: normalizedCode, detail });
    }

    if (!code || !state) {
      return redirectWithResult("error", {
        code: "POE_OAUTH_MISSING_PARAMS",
        detail: `OAuth callback is missing required parameter(s): ${[!code && "code", !state && "state"].filter(Boolean).join(", ")}.`,
      });
    }

    const pkceRaw = request.cookies.get(POE_PKCE_COOKIE)?.value;
    if (!pkceRaw) {
      return redirectWithResult("error", {
        code: "POE_PKCE_COOKIE_MISSING",
        detail:
          "The temporary PKCE verification cookie was not sent with the callback request (expired, blocked, or cross-domain mismatch).",
      });
    }

    const pkce = decodeBase64UrlJson<PoePkcePayload>(pkceRaw);
    if (
      !pkce ||
      typeof pkce.state !== "string" ||
      typeof pkce.verifier !== "string"
    ) {
      return redirectWithResult("error", {
        code: "POE_PKCE_COOKIE_CORRUPT",
        detail: "The temporary PKCE verification cookie could not be decoded.",
      });
    }

    if (
      typeof pkce.createdAt === "number" &&
      Date.now() - pkce.createdAt > PKCE_MAX_AGE_MS
    ) {
      return redirectWithResult("error", {
        code: "POE_PKCE_EXPIRED",
        detail:
          "The OAuth sign-in attempt took longer than 15 minutes and expired. Please restart sign-in.",
      });
    }

    if (!timingSafeStringEqual(pkce.state, state)) {
      return redirectWithResult("error", {
        code: "POE_PKCE_STATE_MISMATCH",
        detail:
          "OAuth state parameter did not match the PKCE cookie. This usually happens if sign-in was started in another tab or cookies were reset.",
      });
    }

    const tokenBody = new URLSearchParams({
      client_id: process.env.POE_CLIENT_ID!,
      grant_type: "authorization_code",
      code,
      redirect_uri: getPoeRedirectUri(request.url),
      code_verifier: pkce.verifier,
      scope: POE_OAUTH_SCOPES,
    });

    if (process.env.POE_CLIENT_SECRET) {
      tokenBody.set("client_secret", process.env.POE_CLIENT_SECRET);
    }

    const tokenResponse = await fetch(POE_OAUTH_TOKEN_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Accept: "application/json",
        "User-Agent": POE_USER_AGENT,
      },
      body: tokenBody.toString(),
      cache: "no-store",
    });

    if (!tokenResponse.ok) {
      const upstreamDetail = await extractUpstreamErrorDetail(tokenResponse);
      return redirectWithResult("error", {
        code: "POE_TOKEN_EXCHANGE_FAILED",
        detail: `GGG token endpoint rejected the authorization code (${upstreamDetail}).`,
      });
    }

    const tokenData = (await tokenResponse.json()) as PoeTokenResponse;
    if (!tokenData.access_token) {
      return redirectWithResult("error", {
        code: "POE_TOKEN_MISSING",
        detail:
          "GGG token endpoint returned HTTP 200 but did not include an access_token.",
      });
    }

    const profileResponse = await fetch(POE_API_PROFILE_URL, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
        Accept: "application/json",
        "User-Agent": POE_USER_AGENT,
      },
      cache: "no-store",
    });

    if (!profileResponse.ok) {
      const upstreamDetail = await extractUpstreamErrorDetail(profileResponse);
      return redirectWithResult("error", {
        code: "POE_PROFILE_FETCH_FAILED",
        detail: `Failed to fetch Path of Exile profile after token exchange (${upstreamDetail}).`,
      });
    }

    const profileData = (await profileResponse.json()) as PoeProfileResponse;
    if (!profileData.name) {
      return redirectWithResult("error", {
        code: "POE_PROFILE_INVALID",
        detail:
          "GGG /profile response succeeded but did not include an account name.",
      });
    }

    const expiresInSeconds =
      typeof tokenData.expires_in === "number" && tokenData.expires_in > 0
        ? tokenData.expires_in
        : DEFAULT_SESSION_MAX_AGE_SECONDS;

    const sessionPayload: PoeSessionPayload = {
      accessToken: tokenData.access_token,
      refreshToken: tokenData.refresh_token,
      tokenType: tokenData.token_type ?? "Bearer",
      expiresAt: Date.now() + expiresInSeconds * 1000,
      accountName: profileData.name,
      realm: profileData.realm ?? "poe2",
      uuid: profileData.uuid,
    };

    const response = redirectWithResult("connected");
    response.cookies.set(
      POE_SESSION_COOKIE,
      encodeBase64UrlJson(sessionPayload),
      getSecureCookieOptions(expiresInSeconds)
    );

    return response;
  } catch (err) {
    return redirectWithResult("error", {
      code: "POE_OAUTH_UNEXPECTED_ERROR",
      detail:
        err instanceof Error
          ? `Unexpected OAuth callback error: ${err.message}`
          : "Unexpected error while completing Path of Exile 2 OAuth callback.",
    });
  }
}
