import { NextRequest, NextResponse } from "next/server";
import {
  POE_SESSION_COOKIE,
  createStructuredError,
  decodeBase64UrlJson,
  isPoeOAuthConfigured,
  isSessionValid,
  type PoeSessionPayload,
} from "@/lib/poe2/oauth";
import type { PoeAccountSession } from "@/lib/poe2/types";


export async function GET(request: NextRequest) {
  const oauthConfigured = isPoeOAuthConfigured();

  try {
    const rawCookie = request.cookies.get(POE_SESSION_COOKIE)?.value;
    const session = decodeBase64UrlJson<PoeSessionPayload>(rawCookie);

    if (!isSessionValid(session)) {
      const payload: PoeAccountSession = {
        connected: false,
        oauthConfigured,
      };
      return NextResponse.json(payload);
    }

    const payload: PoeAccountSession = {
      connected: true,
      oauthConfigured,
      accountName: session.accountName,
      realm: session.realm,
      uuid: session.uuid,
      characters: session.characters,
    };

    return NextResponse.json(payload);
  } catch (err) {
    return NextResponse.json(
      createStructuredError(
        "POE_STATUS_INTERNAL_ERROR",
        "Failed to inspect Path of Exile 2 account session status.",
        err instanceof Error ? err.message : String(err),
        "Clear cookies for this site or try reloading the page. Offline crafting and Ctrl+C item import remain available."
      ),
      { status: 500 }
    );
  }
}
