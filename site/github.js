/* =============================================================================
 *  GitHub publishing: create a repository and push the generated project to it,
 *  straight from the browser through api.github.com.
 *
 *  The access token lives only in the `gh` object below. Never write it to
 *  storage, the URL, the DOM or the exported setup.
 * ========================================================================== */

"use strict";

const API = "https://api.github.com";
/* Both values are public. Until both are set, only the access-token form shows.
 * The exchange origin must also be in connect-src in index.html. */
const OAUTH = { clientId: "Ov23lirdlVBoTj4vmF0f", exchange: "https://br-misty-fog-boqqcas0-ghlogin.compute.c-11.us-east-2.aws.neon.tech/" };
const gh = {
  token: "", user: null, scopes: null,
  busy: false,
  created: null, // repo made by this page whose first push hasn't finished yet
};

class GitHubError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function api(path, { method = "GET", body, token = gh.token } = {}) {
  let res;
  try {
    res = await fetch(API + path, {
      method,
      cache: "no-store",
      headers: {
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        Authorization: `Bearer ${token}`,
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      body: body && JSON.stringify(body),
    });
  } catch {
    throw new GitHubError(0, "Could not reach GitHub. Check your connection and try again.");
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const detail = data?.errors?.map((e) => e.message || e.code).filter(Boolean).join(", ");
    throw new GitHubError(res.status, [data?.message, detail].filter(Boolean).join(": ") || `GitHub returned ${res.status}`);
  }
  return { data, headers: res.headers };
}

/* ── what the dialog currently describes ─────────────────────────────── */
const repoName = (s) => s.trim().replace(/[^\w.]+/g, "-").replace(/^-|-$/g, "").slice(0, 100);

function publishOptions() {
  const c = readConfig();
  return {
    c,
    owner: $("#ghDlgOwner").value.trim(),
    name: repoName($("#ghName").value) || c.slug,
    isPrivate: $('input[name="ghVis"]:checked').value === "private",
    isTemplate: $("#ghTemplate").checked,
    topics: [...new Set($("#ghTopics").value.toLowerCase().split(/[\s,]+/)
      .map((t) => t.replace(/[^a-z0-9-]/g, "").replace(/^-+/, "").slice(0, 50)).filter(Boolean))].slice(0, 20),
    description: c.desc.replace(/\s+/g, " ").slice(0, 350),
  };
}

function suggestTopics(c) {
  return ["r", "reproducible-research", c.spatial && "spatial-analysis", c.targets && "targets",
    c.quarto && "quarto", c.renv && "renv", c.docker && "docker",
    ...c.keywords.map((k) => k.toLowerCase().replace(/\s+/g, "-"))].filter(Boolean).join(", ");
}

/* ── dialog state ────────────────────────────────────────────────────── */
const scopesFor = (o) => [o.isPrivate ? "repo" : "public_repo", ...(o.c.github ? ["workflow"] : [])];

function refreshDialog() {
  const o = publishOptions();
  const scopes = scopesFor(o);
  $("#ghTokenLink").href = "https://github.com/settings/tokens/new?" +
    new URLSearchParams({ description: "R Project Template", scopes: scopes.join(",") });

  $("#ghCiNote").hidden = o.c.github;
  $("#ghAuth").hidden = !!gh.user;
  $("#ghUser").hidden = !gh.user;
  if (!gh.busy) $("#ghPush").disabled = !gh.user;
  $("#ghPush").textContent = `${isRetry(o) ? "Retry the push to" : "Create"} ${o.owner ? o.owner + "/" : ""}${o.name}`;

  const add = o.topics.map((t) => ` --add-topic ${t}`).join("");
  const target = shQuote((o.owner ? o.owner + "/" : "") + o.name);
  $("#ghCli").textContent = [
    ...(o.c.github ? ["# lets gh push the CI workflow", "gh auth refresh -h github.com -s workflow", ""] : []),
    `unzip ${o.c.slug}.zip && cd ${o.c.slug}`,
    "git init -b main && git add -A",
    "git commit -m 'Initial commit'",
    `gh repo create ${target} --${o.isPrivate ? "private" : "public"} --source=. --push` +
      (o.description ? ` --description ${shQuote(o.description)}` : ""),
    ...(add || o.isTemplate ? [`gh repo edit${add}${o.isTemplate ? " --template" : ""}`] : []),
  ].join("\n");
}

const isRetry = (o) =>
  !!gh.created && gh.created.full_name.toLowerCase() === `${o.owner}/${o.name}`.toLowerCase();

const ghError = (msg) => { $("#ghError").textContent = msg; };

function openDialog() {
  const c = readConfig();
  if (!checkForm(c)) return;
  if (!gh.busy) {
    $("#ghSetup").hidden = false;
    $("#ghDone").hidden = true;
    $("#ghTitle").hidden = false;
    $("#ghProgress").innerHTML = "";
    ghError("");
    $("#ghDlgOwner").value = $("#ghOwner").value.trim() || gh.user?.login || "";
    $("#ghName").value = c.slug;
    $("#ghTopics").value = suggestTopics(c);
    refreshDialog();
    checkName();
  }
  $("#ghDialog").showModal();
}

/* tells people early when a name is taken; GitHub has the final say */
let nameTimer = 0, nameRun = 0;
function checkName() {
  clearTimeout(nameTimer);
  const run = ++nameRun, msg = $("#ghNameMsg");
  msg.textContent = "";
  msg.className = "msg";
  const o = publishOptions();
  if (o.name !== $("#ghName").value.trim()) msg.textContent = `GitHub will call it ${o.name}.`;
  if (!gh.token || !ghRepoFor(o.owner, o.name) || isRetry(o)) return;
  nameTimer = setTimeout(async () => {
    try {
      await api(`/repos/${o.owner}/${o.name}`);
      if (run !== nameRun) return;
      msg.textContent = `${o.owner}/${o.name} already exists. Choose another name.`;
      msg.className = "msg bad";
    } catch { /* 404 means the name looks free */ }
  }, 400);
}

/* ── connect ─────────────────────────────────────────────────────────── */
let login = null; // the login attempt in progress: { state, verifier, done, fail }

const base64url = (bytes) =>
  btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const randomText = () => base64url(crypto.getRandomValues(new Uint8Array(32)));

/* calls done({ code, verifier }) or fail(message) */
async function startLogin({ scope, done, fail }) {
  // opened before any await, or the browser blocks it
  const popup = window.open("", "ghLogin", "popup,width=600,height=760");
  if (!popup) { fail("Your browser blocked the GitHub window. Allow pop-ups for this page and try again."); return; }
  const attempt = login = { state: randomText(), verifier: randomText(), done, fail };
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(attempt.verifier));
  popup.location.href = "https://github.com/login/oauth/authorize?" + new URLSearchParams({
    client_id: OAUTH.clientId,
    redirect_uri: new URL("callback.html", location.href).href,
    ...(scope ? { scope } : {}),
    state: attempt.state,
    code_challenge: base64url(new Uint8Array(hash)),
    code_challenge_method: "S256",
  });
}

function finishLogin(search) {
  const q = new URLSearchParams(search);
  if (!login || q.get("state") !== login.state) return; // another tab's login, or a forged one
  const { verifier, done, fail } = login;
  login = null;
  if (q.get("error")) {
    fail(q.get("error") === "access_denied" ? "GitHub login was cancelled." : q.get("error_description") || "GitHub login failed.");
    return;
  }
  done({ code: q.get("code"), verifier });
}

function loginToPublish() {
  ghError("");
  void startLogin({ scope: scopesFor(publishOptions()).join(" "), done: exchangeToken, fail: ghError });
}

async function exchangeToken(grant) {
  const btn = $("#ghLoginBtn");
  btn.disabled = true;
  try {
    const res = await fetch(OAUTH.exchange, {
      method: "POST",
      cache: "no-store",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(grant),
    });
    const { token } = await res.json();
    if (!token) throw new Error("no token");
    await connect(token);
  } catch {
    ghError("Could not finish the GitHub login. Try again, or use an access token.");
  } finally {
    btn.disabled = false;
  }
}

async function connect(token) {
  ghError("");
  // header values must be printable ASCII
  if (!/^[\x21-\x7e]+$/.test(token)) { ghError("Paste an access token first."); return; }
  const btn = $("#ghConnect");
  btn.disabled = true;
  try {
    const { data, headers } = await api("/user", { token });
    Object.assign(gh, { token, user: data, scopes: headers.get("X-OAuth-Scopes") });
    $("#ghToken").value = "";
    $("#ghLogin").textContent = data.login;
    $("#ghAvatar").src = data.avatar_url;
    if (!$("#ghDlgOwner").value.trim()) $("#ghDlgOwner").value = data.login;
    refreshDialog();
    checkName();
    $("#ghPush").focus();
    // organization names are a convenience; many tokens can't list them
    const orgs = await api("/user/orgs?per_page=100").then((r) => r.data, () => []);
    if (gh.user) {
      $("#ghOwners").replaceChildren(...[data.login, ...orgs.map((x) => x.login)].map((v) => new Option(v, v)));
    }
  } catch (e) {
    ghError(e.status === 401 ? "GitHub did not accept that token. Check that you copied all of it and that it hasn't expired." : e.message);
  } finally {
    btn.disabled = false;
  }
}

function disconnect() {
  if (gh.busy) return;
  Object.assign(gh, { token: "", user: null, scopes: null });
  $("#ghOwners").replaceChildren();
  ghError("");
  refreshDialog();
}

/* classic tokens list their scopes; fine-grained tokens send no list */
function missingScopes(o) {
  if (!gh.scopes) return [];
  const have = gh.scopes.split(/,\s*/);
  const need = [];
  if (!have.includes("repo") && (o.isPrivate || !have.includes("public_repo"))) need.push(o.isPrivate ? "repo" : "public_repo");
  if (o.c.github && !have.includes("workflow")) need.push("workflow");
  return need;
}

/* ── publish ─────────────────────────────────────────────────────────── */
async function step(label, work) {
  const li = document.createElement("li");
  li.textContent = label;
  $("#ghProgress").append(li);
  try {
    const out = await work();
    li.className = "ok";
    return out;
  } catch (e) {
    li.className = "fail";
    throw e;
  }
}

async function createRepo(o) {
  const mine = o.owner.toLowerCase() === gh.user.login.toLowerCase();
  const { data } = await api(mine ? "/user/repos" : `/orgs/${o.owner}/repos`, {
    method: "POST",
    body: {
      name: o.name, description: o.description, private: o.isPrivate, is_template: o.isTemplate,
      auto_init: true, // the Git data API refuses to write to an empty repository
    },
  });
  return data;
}

/* a new repository can take a moment to accept Git writes */
async function whenReady(work) {
  for (let i = 0; ; i++) {
    try { return await work(); } catch (e) {
      if (i >= 4 || ![404, 409].includes(e.status)) throw e;
      await wait(700 * (i + 1));
    }
  }
}

/* Replaces the auto_init commit with one commit holding the whole project.
 * Only ever called for a repository this page has just created. */
async function pushFiles(repo, files) {
  const base = `/repos/${repo.full_name}/git`;
  const post = (path, body) => api(base + path, { method: "POST", body }).then((r) => r.data);

  const emptySha = (await whenReady(() => post("/blobs", { content: "", encoding: "utf-8" }))).sha;
  const entries = Object.entries(files).map(([path, content]) => ({
    path, mode: "100644", type: "blob", ...(content ? { content } : { sha: emptySha }),
  }));
  const tree = await whenReady(() => post("/trees", { tree: entries }));
  const commit = await post("/commits", { message: "Initial commit", tree: tree.sha, parents: [] });
  await whenReady(() => api(`${base}/refs/heads/${repo.default_branch}`, {
    method: "PATCH", body: { sha: commit.sha, force: true },
  }));
}

/* the zip ships a pointer for long licenses; a pushed repo gets the full text */
async function fullLicense(c) {
  if (c.license === "none" || c.license === "MIT") return null;
  return api(`/licenses/${c.license.toLowerCase()}`).then((r) => r.data.body || null, () => null);
}

async function publish() {
  if (gh.busy || !gh.user) return;
  const o = publishOptions();
  ghError("");
  $("#ghProgress").innerHTML = "";
  if (!ghRepoFor(o.owner, o.name)) { ghError("Enter a valid owner and repository name."); return; }
  const missing = missingScopes(o);
  if (missing.length) {
    ghError(`This token is missing the ${missing.join(" and ")} scope. Disconnect, then connect again.`);
    return;
  }

  gh.busy = true;
  $("#ghPush").disabled = true;
  const locked = $$("#ghSetup input, #ghDisconnect, #ghCiOn");
  locked.forEach((el) => { el.disabled = true; });
  let stage = "create";
  try {
    if (!isRetry(o)) gh.created = await step("Creating the repository", () => createRepo(o));
    const repo = gh.created;
    stage = "push";
    const c = { ...o.c, ghRepo: repo.full_name, branch: repo.default_branch };
    const files = buildFiles(c);
    const license = await fullLicense(c);
    if (license) files.LICENSE = license;
    await step(`Pushing ${Object.keys(files).filter((p) => !isKeep(p)).length} files`, () => pushFiles(repo, files));
    gh.created = null;

    let topicsFailed = false;
    if (o.topics.length) {
      await step("Adding topics", () => api(`/repos/${repo.full_name}/topics`, { method: "PUT", body: { names: o.topics } }))
        .catch(() => { topicsFailed = true; });
    }
    showDone(repo, c, topicsFailed);
  } catch (e) {
    ghError(explain(e, stage, o));
  } finally {
    gh.busy = false;
    locked.forEach((el) => { el.disabled = false; });
    refreshDialog();
  }
}

function explain(e, stage, o) {
  if (e.status === 401) return "GitHub rejected the token. It may have expired or been revoked.";
  if (stage === "push") {
    const hint = [403, 404].includes(e.status) && o.c.github ? " The token may lack workflow permission." : "";
    return `${gh.created.full_name} was created, but the push failed: ${e.message}.${hint} You can retry, or delete the repository on GitHub.`;
  }
  if (e.status === 422 && /already exists/i.test(e.message)) return `${o.owner}/${o.name} already exists. Choose another name.`;
  if (e.status === 404) return `No organization called ${o.owner} that this token can use.`;
  if (e.status === 403) return `This token can't create repositories for ${o.owner}: ${e.message}`;
  return e.message;
}

function showDone(repo, c, topicsFailed) {
  const url = `https://github.com/${repo.full_name}`;
  $("#ghSetup").hidden = true;
  $("#ghTitle").hidden = true;
  $("#ghDone").hidden = false;
  $("#ghDoneName").textContent = repo.full_name;
  $("#ghDoneNote").textContent = [
    `All files are in one commit on ${repo.default_branch}.`,
    topicsFailed && "The topics could not be added, so set those on GitHub.",
    c.renv && "Run renv::init() after cloning and commit renv.lock to pin your packages.",
  ].filter(Boolean).join(" ");
  $("#ghDoneRepo").href = url;
  $("#ghDoneActions").href = `${url}/actions`;
  $("#ghDoneActions").hidden = !c.github || !isKept(c, ".github/workflows/ci.yml");
  $("#ghDoneSpace").href = `https://codespaces.new/${repo.full_name}`;
  $("#ghDoneSpace").hidden = !c.devcontainer;
  $("#ghClone").textContent = `git clone ${url}.git`;
  $("#ghDoneRepo").focus();
}

/* ── wiring ──────────────────────────────────────────────────────────── */
document.addEventListener("DOMContentLoaded", () => {
  const dialog = $("#ghDialog");
  $("#ghOpenBtn").addEventListener("click", openDialog);
  $("#ghClose").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (e) => { if (e.target === dialog && !gh.busy) dialog.close(); });

  $("#ghSetup").addEventListener("input", (e) => {
    if (e.target.id === "ghToken") return;
    refreshDialog();
    if (["ghDlgOwner", "ghName"].includes(e.target.id)) checkName();
  });
  // remember the owner so the README badges in the zip match
  $("#ghDlgOwner").addEventListener("change", (e) => { $("#ghOwner").value = e.target.value.trim(); refreshPreview(); });

  $("#ghCiOn").addEventListener("click", () => { $("#useGithub").checked = true; refreshPreview(); refreshDialog(); });
  if (OAUTH.clientId && OAUTH.exchange) {
    $("#ghLoginBox").hidden = false;
    $("#ghTokenBox").open = false;
    $("#ghLoginBtn").addEventListener("click", loginToPublish);
    new BroadcastChannel("gh-login").onmessage = (e) => finishLogin(e.data);
  }
  $("#ghAuthForm").addEventListener("submit", (e) => { e.preventDefault(); void connect($("#ghToken").value.trim()); });
  $("#ghDisconnect").addEventListener("click", disconnect);
  $("#ghPush").addEventListener("click", publish);

  const tabs = [$("#tabWeb"), $("#tabCli")];
  const pick = (tab) => tabs.forEach((t) => {
    const on = t === tab;
    t.setAttribute("aria-selected", String(on));
    t.tabIndex = on ? 0 : -1;
    document.getElementById(t.getAttribute("aria-controls")).hidden = !on;
  });
  tabs.forEach((t, i) => {
    t.addEventListener("click", () => pick(t));
    t.addEventListener("keydown", (e) => {
      if (!["ArrowLeft", "ArrowRight"].includes(e.key)) return;
      pick(tabs[1 - i]);
      tabs[1 - i].focus();
    });
  });

  $("#ghCliCopy").addEventListener("click", (e) => copyText($("#ghCli").textContent, "Copied", e.currentTarget));
  $("#ghCliZip").addEventListener("click", () => {
    const o = publishOptions();
    saveZip({ ...o.c, ghRepo: ghRepoFor(o.owner, o.name) }).catch((e) => showError("Could not build the zip: " + e.message));
  });
});
