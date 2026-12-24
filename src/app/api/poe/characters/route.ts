import { NextRequest, NextResponse } from "next/server";
import {
  POE_API_CHARACTER_URL,
  POE_SESSION_COOKIE,
  POE_USER_AGENT,
  createStructuredError,
  decodeBase64UrlJson,
  extractUpstreamErrorDetail,
  normalizePoeCharacters,
  type PoeSessionPayload,
} from "@/lib/poe2/oauth";


export async function GET(request: NextRequest) {
  const rawCookie = request.cookies.get(POE_SESSION_COOKIE)?.value;
  if (!rawCookie) {
    return NextResponse.json(
      createStructuredError(
        "POE_NOT_CONNECTED",
        "No Path of Exile 2 account is currently linked.",
        "The poe2_session cookie is not present on this request.",
        "Click 'Link PoE 2 / Import' to sign in with your Grinding Gear Games account, or use Ctrl+C In-Game Item Paste."
      ),
      { status: 401 }
    );
  }

  const session = decodeBase64UrlJson<PoeSessionPayload>(rawCookie);
  if (!session || !session.accessToken || !session.accountName) {
    return NextResponse.json(
      createStructuredError(
        "POE_SESSION_INVALID",
        "Your stored Path of Exile 2 session could not be read.",
        "The poe2_session cookie was malformed or missing required token/account fields.",
        "Disconnect and reconnect your Path of Exile 2 account to issue a fresh session cookie."
      ),
      { status: 401 }
    );
  }

  if (typeof session.expiresAt === "number" && Date.now() >= session.expiresAt) {
    return NextResponse.json(
      createStructuredError(
        "POE_SESSION_EXPIRED",
        "Your Path of Exile 2 OAuth session has expired.",
        `Session for "${session.accountName}" expired at ${new Date(session.expiresAt).toISOString()}.`,
        "Click 'Link PoE 2 / Import' to re-authenticate with pathofexile.com."
      ),
      { status: 401 }
    );
  }

  try {
    const response = await fetch(POE_API_CHARACTER_URL, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${session.accessToken}`,
        Accept: "application/json",
        "User-Agent": POE_USER_AGENT,
      },
      cache: "no-store",
    });

    if (response.status === 401 || response.status === 403) {
      const upstreamDetail = await extractUpstreamErrorDetail(response);
      return NextResponse.json(
        createStructuredError(
          "POE_UPSTREAM_UNAUTHORIZED",
          "Path of Exile API rejected your access token.",
          `GET ${POE_API_CHARACTER_URL} returned ${upstreamDetail}.`,
          "Your token may have been revoked or lacks the 'account:characters' scope. Disconnect and sign in again."
        ),
        { status: 401 }
      );
    }

    if (response.status === 429) {
      const retryAfter = response.headers.get("retry-after");
      return NextResponse.json(
        createStructuredError(
          "POE_UPSTREAM_RATE_LIMITED",
          "Path of Exile API rate limit reached.",
          retryAfter
            ? `GGG returned HTTP 429 Too Many Requests (Retry-After: ${retryAfter}s).`
            : "GGG returned HTTP 429 Too Many Requests.",
          "Wait a few seconds before refreshing your character list again."
        ),
        { status: 429 }
      );
    }

    if (!response.ok) {
      const upstreamDetail = await extractUpstreamErrorDetail(response);
      return NextResponse.json(
        createStructuredError(
          "POE_CHARACTERS_FETCH_FAILED",
          "Failed to fetch characters from the Path of Exile API.",
          `GET ${POE_API_CHARACTER_URL} returned ${upstreamDetail}.`,
          "Check pathofexile.com server status and try refreshing in a moment."
        ),
        { status: 502 }
      );
    }

    const data: unknown = await response.json();
    const characters = normalizePoeCharacters(data);

    return NextResponse.json({ characters });
  } catch (err) {
    return NextResponse.json(
      createStructuredError(
        "POE_UPSTREAM_NETWORK_ERROR",
        "Unable to reach the Path of Exile API.",
        err instanceof Error ? err.message : String(err),
        "Verify outbound network access to api.pathofexile.com and retry."
      ),
      { status: 502 }
    );
  }
}
