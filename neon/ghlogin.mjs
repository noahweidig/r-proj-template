/* Neon Function: swaps a GitHub OAuth code for an access token.
 * Exists only because GitHub requires the client secret for this step.
 * Stores and logs nothing. Env: GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET, ALLOWED_ORIGIN. */

const reply = (status, body) => new Response(body && JSON.stringify(body), {
  status,
  headers: {
    "Access-Control-Allow-Origin": process.env.ALLOWED_ORIGIN,
    "Access-Control-Allow-Methods": "POST",
    "Access-Control-Allow-Headers": "Content-Type",
    "Cache-Control": "no-store",
    "Content-Type": "application/json",
    Vary: "Origin",
  },
});

const handler = {
  async fetch(request) {
    if (request.headers.get("Origin") !== process.env.ALLOWED_ORIGIN) return reply(403, { error: "origin_not_allowed" });
    if (request.method === "OPTIONS") return reply(204);
    if (request.method !== "POST") return reply(405, { error: "method_not_allowed" });

    const { code, verifier } = await request.json().catch(() => null) ?? {};
    const valid = [code, verifier].every((v) => typeof v === "string" && /^[\w.~-]{1,200}$/.test(v));
    if (!valid) return reply(400, { error: "bad_request" });

    try {
      const res = await fetch("https://github.com/login/oauth/access_token", {
        method: "POST",
        headers: { Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify({
          client_id: process.env.GITHUB_CLIENT_ID,
          client_secret: process.env.GITHUB_CLIENT_SECRET,
          code,
          code_verifier: verifier,
        }),
        signal: AbortSignal.timeout(10_000),
      });
      const data = await res.json();
      return data.access_token
        ? reply(200, { token: data.access_token })
        : reply(400, { error: data.error || "exchange_failed" });
    } catch {
      return reply(502, { error: "github_unreachable" });
    }
  },
};

export default handler;
