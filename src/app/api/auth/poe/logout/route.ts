import { NextResponse } from "next/server";
import {
  POE_PKCE_COOKIE,
  POE_SESSION_COOKIE,
  createStructuredError,
  getSecureCookieOptions,
} from "@/lib/poe2/oauth";


export async function POST() {
  try {
    const response = NextResponse.json({ ok: true });
    response.cookies.set(POE_SESSION_COOKIE, "", getSecureCookieOptions(0));
    response.cookies.set(POE_PKCE_COOKIE, "", getSecureCookieOptions(0));
    return response;
  } catch (err) {
    return NextResponse.json(
      createStructuredError(
        "POE_LOGOUT_FAILED",
        "Failed to clear your Path of Exile 2 session cookie.",
        err instanceof Error ? err.message : String(err),
        "Try retrying disconnect or clearing cookies for this site in your browser settings."
      ),
      { status: 500 }
    );
  }
}
