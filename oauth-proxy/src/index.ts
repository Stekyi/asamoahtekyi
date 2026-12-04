const stateCookieName = "__Host-decap_oauth_state";
const stateLifetimeSeconds = 600;
const githubAuthorizeEndpoint = "https://github.com/login/oauth/authorize";
const githubTokenEndpoint = "https://github.com/login/oauth/access_token";

type OAuthEnv = Env & {
  GITHUB_OAUTH_ID?: string;
  GITHUB_OAUTH_SECRET?: string;
};

function randomHex(byteCount: number): string {
  const bytes = new Uint8Array(byteCount);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function encodeBase64Url(value: string): string {
  return btoa(value).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function decodeBase64Url(value: string): string {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  return atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, "="));
}

function allowedOrigins(env: OAuthEnv): Set<string> {
  return new Set(
    env.ALLOWED_SITE_ORIGINS.split(",")
      .map((origin) => origin.trim())
      .filter(Boolean)
      .map((origin) => new URL(origin).origin),
  );
}

function siteOriginFromReferer(request: Request, env: OAuthEnv): string | null {
  const referer = request.headers.get("Referer");
  if (!referer) {
    return null;
  }

  try {
    const origin = new URL(referer).origin;
    return allowedOrigins(env).has(origin) ? origin : null;
  } catch {
    return null;
  }
}

function stateCookie(value: string, maxAge: number): string {
  return `${stateCookieName}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Lax`;
}

function getStateCookie(request: Request): string | null {
  const prefix = `${stateCookieName}=`;
  const cookies = request.headers.get("Cookie")?.split(";") ?? [];
  const cookie = cookies.map((part) => part.trim()).find((part) => part.startsWith(prefix));
  return cookie ? cookie.slice(prefix.length) : null;
}

function noStoreHeaders(): Headers {
  return new Headers({
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
  });
}

function textResponse(message: string, status: number): Response {
  const headers = noStoreHeaders();
  headers.set("Content-Type", "text/plain; charset=utf-8");
  return new Response(message, { status, headers });
}

function scriptJson(value: unknown): string {
  return JSON.stringify(value).replace(/[<>&\u2028\u2029]/g, (character) => {
    const code = character.charCodeAt(0).toString(16).padStart(4, "0");
    return `\\u${code}`;
  });
}

function callbackPage(
  status: "success" | "error",
  result: { token: string } | { message: string },
  siteOrigin: string,
): Response {
  const nonce = randomHex(18);
  const payload = scriptJson(JSON.stringify(result));
  const targetOrigin = scriptJson(siteOrigin);
  const message = scriptJson(`authorization:github:${status}:`);
  const html = `<!doctype html>
<html lang="en">
  <head><meta charset="utf-8"><title>GitHub sign-in</title></head>
  <body>
    <p>Completing sign-in…</p>
    <script nonce="${nonce}">
      const opener = window.opener;
      const targetOrigin = ${targetOrigin};
      const message = ${message} + ${payload};
      if (opener) {
        const receiveHandshake = (event) => {
          if (event.source !== opener || event.origin !== targetOrigin || event.data !== "authorizing:github") {
            return;
          }
          window.removeEventListener("message", receiveHandshake);
          opener.postMessage(message, targetOrigin);
          window.close();
        };
        window.addEventListener("message", receiveHandshake);
        opener.postMessage("authorizing:github", targetOrigin);
      }
    </script>
  </body>
</html>`;
  const headers = noStoreHeaders();
  headers.set("Content-Type", "text/html; charset=utf-8");
  headers.set(
    "Content-Security-Policy",
    `default-src 'none'; script-src 'nonce-${nonce}'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`,
  );
  headers.append("Set-Cookie", stateCookie("", 0));
  return new Response(html, { headers });
}

function methodNotAllowed(): Response {
  const response = textResponse("Method not allowed", 405);
  response.headers.set("Allow", "GET");
  return response;
}

async function handleAuth(request: Request, env: OAuthEnv): Promise<Response> {
  if (request.method !== "GET") {
    return methodNotAllowed();
  }

  if (!env.GITHUB_OAUTH_ID || !env.GITHUB_OAUTH_SECRET) {
    return textResponse("GitHub OAuth credentials are not configured on this Worker.", 503);
  }

  const url = new URL(request.url);
  if (url.searchParams.get("provider") !== "github") {
    return textResponse("Unsupported OAuth provider.", 400);
  }

  const siteOrigin = siteOriginFromReferer(request, env);
  if (!siteOrigin) {
    return textResponse("CMS origin is missing or not allowed by this Worker.", 403);
  }

  const state = randomHex(32);
  const cookieValue = `${state}.${encodeBase64Url(siteOrigin)}`;
  const redirectUri = `${url.origin}/callback`;
  const authorizationUrl = new URL(githubAuthorizeEndpoint);
  authorizationUrl.searchParams.set("client_id", env.GITHUB_OAUTH_ID);
  authorizationUrl.searchParams.set("redirect_uri", redirectUri);
  authorizationUrl.searchParams.set("scope", "public_repo,read:user");
  authorizationUrl.searchParams.set("state", state);

  const headers = noStoreHeaders();
  headers.set("Location", authorizationUrl.toString());
  headers.append("Set-Cookie", stateCookie(cookieValue, stateLifetimeSeconds));
  return new Response(null, { status: 302, headers });
}

async function handleCallback(request: Request, env: OAuthEnv): Promise<Response> {
  if (request.method !== "GET") {
    return methodNotAllowed();
  }

  const url = new URL(request.url);
  const returnedState = url.searchParams.get("state");
  const cookieValue = getStateCookie(request);
  const [storedState, encodedOrigin, extra] = cookieValue?.split(".") ?? [];
  const origins = allowedOrigins(env);
  let siteOrigin: string | null = null;

  if (encodedOrigin && extra === undefined) {
    try {
      const decodedOrigin = decodeBase64Url(encodedOrigin);
      if (origins.has(decodedOrigin)) {
        siteOrigin = decodedOrigin;
      }
    } catch {
      siteOrigin = null;
    }
  }

  if (
    !returnedState ||
    !storedState ||
    returnedState !== storedState ||
    !/^[0-9a-f]{64}$/.test(storedState) ||
    !siteOrigin
  ) {
    return textResponse("OAuth state validation failed. Restart sign-in from the CMS.", 400);
  }

  if (url.searchParams.has("error")) {
    return callbackPage("error", { message: "GitHub sign-in was canceled or denied." }, siteOrigin);
  }

  const code = url.searchParams.get("code");
  if (!code) {
    return callbackPage("error", { message: "GitHub did not return an authorization code." }, siteOrigin);
  }

  if (!env.GITHUB_OAUTH_ID || !env.GITHUB_OAUTH_SECRET) {
    return textResponse("GitHub OAuth credentials are not configured on this Worker.", 503);
  }

  const tokenResponse = await fetch(githubTokenEndpoint, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      client_id: env.GITHUB_OAUTH_ID,
      client_secret: env.GITHUB_OAUTH_SECRET,
      code,
      redirect_uri: `${url.origin}/callback`,
    }),
  });

  if (!tokenResponse.ok) {
    console.error(JSON.stringify({ event: "github_token_exchange_failed", status: tokenResponse.status }));
    return callbackPage("error", { message: "GitHub could not complete sign-in." }, siteOrigin);
  }

  const tokenResult: unknown = await tokenResponse.json();
  if (
    typeof tokenResult !== "object" ||
    tokenResult === null ||
    !("access_token" in tokenResult) ||
    typeof tokenResult.access_token !== "string" ||
    tokenResult.access_token.length === 0 ||
    tokenResult.access_token.length > 4096
  ) {
    console.error(JSON.stringify({ event: "github_token_exchange_invalid_response" }));
    return callbackPage("error", { message: "GitHub returned an invalid sign-in response." }, siteOrigin);
  }

  return callbackPage("success", { token: tokenResult.access_token }, siteOrigin);
}

export default {
  async fetch(request: Request, env: OAuthEnv): Promise<Response> {
    const path = new URL(request.url).pathname;

    try {
      if (path === "/health") {
        return textResponse("ok", 200);
      }
      if (path === "/auth") {
        return await handleAuth(request, env);
      }
      if (path === "/callback") {
        return await handleCallback(request, env);
      }
      return textResponse("Not found", 404);
    } catch (error) {
      console.error(
        JSON.stringify({
          event: "oauth_proxy_error",
          message: error instanceof Error ? error.message : "Unknown error",
          path,
        }),
      );
      return textResponse("The OAuth proxy could not complete this request.", 500);
    }
  },
} satisfies ExportedHandler<OAuthEnv>;
