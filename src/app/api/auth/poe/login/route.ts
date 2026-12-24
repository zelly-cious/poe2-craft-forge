import { NextRequest, NextResponse } from "next/server";
import {
  POE_OAUTH_AUTHORIZE_URL,
  POE_OAUTH_SCOPES,
  POE_PKCE_COOKIE,
  buildPoeAuthRedirectUrl,
  createStructuredError,
  encodeBase64UrlJson,
  generateCodeChallenge,
  generateCodeVerifier,
  generateState,
  getAppBaseUrl,
  getPoeRedirectUri,
  getSecureCookieOptions,
  isPoeOAuthConfigured,
  type PoePkcePayload,
} from "@/lib/poe2/oauth";


export async function GET(request: NextRequest) {
  const appBaseUrl = getAppBaseUrl(request.url);

  if (!isPoeOAuthConfigured()) {
    return NextResponse.redirect(
      buildPoeAuthRedirectUrl(appBaseUrl, "unconfigured", {
        code: "POE_OAUTH_UNCONFIGURED",
        detail:
          "POE_CLIENT_ID is not set in the server environment. Register an OAuth client with oauth@grindinggear.com to enable GGG sign-in.",
      })
    );
  }

  try {
    const clientId = process.env.POE_CLIENT_ID!;
    const verifier = generateCodeVerifier();
    const challenge = generateCodeChallenge(verifier);
    const state = generateState();
    const redirectUri = getPoeRedirectUri(request.url);

    const authorizeUrl = new URL(POE_OAUTH_AUTHORIZE_URL);
    authorizeUrl.searchParams.set("client_id", clientId);
    authorizeUrl.searchParams.set("response_type", "code");
    authorizeUrl.searchParams.set("scope", POE_OAUTH_SCOPES);
    authorizeUrl.searchParams.set("state", state);
    authorizeUrl.searchParams.set("redirect_uri", redirectUri);
    authorizeUrl.searchParams.set("code_challenge", challenge);
    authorizeUrl.searchParams.set("code_challenge_method", "S256");

    const pkcePayload: PoePkcePayload = {
      verifier,
      state,
      createdAt: Date.now(),
    };

    const response = NextResponse.redirect(authorizeUrl);
    response.cookies.set(
      POE_PKCE_COOKIE,
      encodeBase64UrlJson(pkcePayload),
      getSecureCookieOptions(60 * 10)
    );

    return response;
  } catch (err) {
    return NextResponse.json(
      createStructuredError(
        "POE_LOGIN_INIT_FAILED",
        "Could not initiate Path of Exile 2 OAuth 2.0 PKCE sign-in.",
        err instanceof Error ? err.message : String(err),
        "Verify NEXT_PUBLIC_APP_URL and POE_REDIRECT_URI are valid URLs in your server environment."
      ),
      { status: 500 }
    );
  }
}
