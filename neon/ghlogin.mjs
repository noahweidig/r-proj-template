/* Neon Function: GitHub login, accounts and saved projects.
 *
 *   POST   /              code -> GitHub token, for publishing. Stores nothing.
 *   POST   /session       code -> app session. The GitHub token is revoked at once.
 *   DELETE /session       sign out
 *   GET    /me            user and project list
 *   DELETE /me            delete the account and everything in it
 *   POST   /projects      save a new project
 *   GET    /projects/:id  one project with its config
 *   PUT    /projects/:id  replace the config
 *   PATCH  /projects/:id  { archived: true | false }
 *   DELETE /projects/:id
 *
 * Env: GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET, ALLOWED_ORIGIN. Neon injects DATABASE_URL.
 * Tables: schema.sql */

import { createHash, randomBytes } from "node:crypto";
import pg from "pg";

const MAX_BODY = 64 * 1024;
const MAX_PROJECTS = 200;
const COLUMNS = `id, name, coalesce(config->>'description', '') as description,
  archived_at is not null as archived, updated_at`;

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 5 });
pool.on("error", () => { /* idle connections drop when the database suspends */ });
const sql = async (text, ...params) => (await pool.query(text, params)).rows;

class HttpError extends Error {
  constructor(status, code) { super(code); this.status = status; }
}

const reply = (status, body) => new Response(body && JSON.stringify(body), {
  status,
  headers: {
    "Access-Control-Allow-Origin": process.env.ALLOWED_ORIGIN,
    "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Max-Age": "600",
    "Cache-Control": "no-store",
    "Content-Type": "application/json",
    Vary: "Origin",
  },
});

async function readBody(request) {
  const text = await request.text();
  if (Buffer.byteLength(text) > MAX_BODY) throw new HttpError(413, "too_large");
  let body;
  try { body = JSON.parse(text); } catch { /* handled below */ }
  if (!body || typeof body !== "object") throw new HttpError(400, "bad_request");
  return body;
}

/* ── GitHub ──────────────────────────────────────────────────────────── */
async function github(url, options) {
  try {
    return await fetch(url, { ...options, signal: AbortSignal.timeout(10_000) });
  } catch {
    throw new HttpError(502, "github_unreachable");
  }
}

async function exchange(request) {
  const { code, verifier } = await readBody(request);
  const valid = [code, verifier].every((v) => typeof v === "string" && /^[\w.~-]{1,200}$/.test(v));
  if (!valid) throw new HttpError(400, "bad_request");
  const res = await github("https://github.com/login/oauth/access_token", {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify({
      client_id: process.env.GITHUB_CLIENT_ID,
      client_secret: process.env.GITHUB_CLIENT_SECRET,
      code,
      code_verifier: verifier,
    }),
  });
  const data = await res.json().catch(() => null);
  if (!data) throw new HttpError(502, "github_unreachable");
  if (!data.access_token) throw new HttpError(400, data.error || "exchange_failed");
  return data.access_token;
}

/* who the token belongs to; the token is not needed after that */
async function identify(token) {
  const headers = { Accept: "application/vnd.github+json", "User-Agent": "r-proj-template" };
  try {
    const res = await github("https://api.github.com/user", { headers: { ...headers, Authorization: `Bearer ${token}` } });
    if (!res.ok) throw new HttpError(502, "github_unreachable");
    const { id, login } = await res.json();
    return { id, login };
  } finally {
    const basic = Buffer.from(`${process.env.GITHUB_CLIENT_ID}:${process.env.GITHUB_CLIENT_SECRET}`).toString("base64");
    await github(`https://api.github.com/applications/${process.env.GITHUB_CLIENT_ID}/token`, {
      method: "DELETE",
      headers: { ...headers, Authorization: `Basic ${basic}` },
      body: JSON.stringify({ access_token: token }),
    }).catch(() => { /* the token is dropped either way */ });
  }
}

/* ── sessions ────────────────────────────────────────────────────────── */
const hash = (token) => createHash("sha256").update(token).digest("hex");
const bearer = (request) => request.headers.get("Authorization")?.match(/^Bearer ([\w-]{43})$/)?.[1];

async function signIn(request) {
  const user = await identify(await exchange(request));
  const session = randomBytes(32).toString("base64url");
  await sql("delete from sessions where expires_at < now()");
  await sql(
    `with u as (
       insert into users (id, login) values ($1, $2)
       on conflict (id) do update set login = excluded.login returning id)
     insert into sessions (token_hash, user_id, expires_at)
     select $3, id, now() + interval '30 days' from u`,
    user.id, user.login, hash(session));
  return reply(200, { session, user });
}

async function requireUser(request) {
  const token = bearer(request);
  const [user] = token
    ? await sql(
      `select u.id::float8 as id, u.login from sessions s join users u on u.id = s.user_id
       where s.token_hash = $1 and s.expires_at > now()`, hash(token))
    : [];
  if (!user) throw new HttpError(401, "signed_out");
  return user;
}

/* ── projects ────────────────────────────────────────────────────────── */
async function readConfig(request) {
  const { config } = await readBody(request);
  if (!config || typeof config !== "object" || Array.isArray(config)) throw new HttpError(400, "bad_request");
  const name = typeof config.projName === "string" ? config.projName.trim().slice(0, 200) : "";
  return [name || "Untitled project", JSON.stringify(config)];
}

async function createProject(request, user) {
  const [name, config] = await readConfig(request);
  const [project] = await sql(
    `insert into projects (user_id, name, config)
     select $1, $2, $3 where (select count(*) from projects where user_id = $1) < ${MAX_PROJECTS}
     returning ${COLUMNS}`, user.id, name, config);
  if (!project) throw new HttpError(409, "too_many_projects");
  return reply(201, { project });
}

async function oneProject(request, user, id) {
  const where = "where id = $1 and user_id = $2";
  let rows;
  if (request.method === "GET") {
    rows = await sql(`select ${COLUMNS}, config from projects ${where}`, id, user.id);
  } else if (request.method === "PUT") {
    const [name, config] = await readConfig(request);
    rows = await sql(`update projects set name = $3, config = $4, updated_at = now() ${where} returning ${COLUMNS}`,
      id, user.id, name, config);
  } else if (request.method === "PATCH") {
    const { archived } = await readBody(request);
    if (typeof archived !== "boolean") throw new HttpError(400, "bad_request");
    rows = await sql(`update projects set archived_at = case when $3 then now() end ${where} returning ${COLUMNS}`,
      id, user.id, archived);
  } else if (request.method === "DELETE") {
    rows = await sql(`delete from projects ${where} returning id`, id, user.id);
  } else {
    throw new HttpError(405, "method_not_allowed");
  }
  if (!rows.length) throw new HttpError(404, "not_found");
  return reply(200, { project: rows[0] });
}

/* ── routing ─────────────────────────────────────────────────────────── */
async function route(request) {
  const { pathname } = new URL(request.url);
  const at = `${request.method} ${pathname}`;
  if (at === "POST /") return reply(200, { token: await exchange(request) });
  if (at === "POST /session") return signIn(request);
  if (at === "DELETE /session") {
    const token = bearer(request);
    if (token) await sql("delete from sessions where token_hash = $1", hash(token));
    return reply(204);
  }

  const id = pathname.match(/^\/projects\/([\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12})$/)?.[1];
  if (!id && !["/me", "/projects"].includes(pathname)) throw new HttpError(404, "not_found");
  const user = await requireUser(request);
  if (id) return oneProject(request, user, id);
  if (at === "POST /projects") return createProject(request, user);
  if (at === "GET /me") {
    const projects = await sql(`select ${COLUMNS} from projects where user_id = $1 order by updated_at desc`, user.id);
    return reply(200, { user, projects });
  }
  if (at === "DELETE /me") {
    await sql("delete from users where id = $1", user.id); // sessions and projects cascade
    return reply(204);
  }
  throw new HttpError(405, "method_not_allowed");
}

const handler = {
  async fetch(request) {
    if (request.headers.get("Origin") !== process.env.ALLOWED_ORIGIN) return reply(403, { error: "origin_not_allowed" });
    if (request.method === "OPTIONS") return reply(204);
    try {
      return await route(request);
    } catch (e) {
      if (e instanceof HttpError) return reply(e.status, { error: e.message });
      if (["22P05", "22021"].includes(e.code)) return reply(400, { error: "bad_request" }); // a NUL character
      console.error("request failed:", e.code || e.name);
      return reply(500, { error: "server_error" });
    }
  },
};

export default handler;
