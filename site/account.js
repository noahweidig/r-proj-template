/* =============================================================================
 *  Accounts: sign in with GitHub, then save, reopen, archive and delete
 *  projects. The server side is neon/ghlogin.mjs.
 *
 *  Only the app session is stored in the browser. The GitHub token used for
 *  publishing (`gh` in github.js) is separate and never saved.
 * ========================================================================== */

"use strict";

const ACCT_KEY = "rpt-account";
const acct = {
  session: "", user: null,
  projects: null, // null until loaded
  saving: false,
};

class ServerError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

const SERVER_MESSAGES = {
  401: "Your session has ended. Sign in again.",
  404: "That project no longer exists.",
  409: "You have reached the limit of 200 projects. Delete some first.",
  413: "This setup is too large to save.",
};

async function server(method, path, body) {
  const { session } = acct;
  let res;
  try {
    res = await fetch(new URL(path, OAUTH.exchange), {
      method,
      cache: "no-store",
      headers: {
        ...(session ? { Authorization: `Bearer ${session}` } : {}),
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      body: body && JSON.stringify(body),
    });
  } catch {
    throw new ServerError(0, "Could not reach the server. Check your connection and try again.");
  }
  if (!res.ok) {
    if (res.status === 401 && session === acct.session) setAccount(null);
    throw new ServerError(res.status, SERVER_MESSAGES[res.status] || "The server had a problem. Try again in a minute.");
  }
  return res.status === 204 ? null : res.json();
}

const acctMsg = (msg) => { $("#acctMsg").textContent = msg; };

/* ── session ─────────────────────────────────────────────────────────── */
function setAccount(data) {
  Object.assign(acct, { session: data?.session || "", user: data?.user || null, projects: null });
  try {
    if (data) localStorage.setItem(ACCT_KEY, JSON.stringify(data));
    else localStorage.removeItem(ACCT_KEY);
  } catch { /* storage unavailable: signed in for this tab only */ }
  renderAccount();
}

function restoreAccount() {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(ACCT_KEY)); } catch { /* storage unavailable */ }
  const { session = "", user = null } = saved || {};
  Object.assign(acct, { session, user, projects: null });
  renderAccount();
  if (session) loadProjects().catch((e) => acctMsg(e.message));
}

function signIn({ fail = acctMsg, next } = {}) {
  fail("");
  void startLogin({
    fail,
    done: async (grant) => {
      try {
        setAccount(await server("POST", "session", grant));
        await loadProjects();
        await next?.();
      } catch (e) {
        fail(e.message);
      }
    },
  });
}

/* the form stays, but no longer belongs to a project */
function forgetAccount() {
  setProject(null);
  setAccount(null);
  refreshPreview();
}

async function signOut() {
  acctMsg("");
  try {
    await server("DELETE", "session");
    forgetAccount();
  } catch (e) {
    acctMsg(e.message);
  }
}

async function loadProjects() {
  const { session } = acct;
  const { user, projects } = await server("GET", "me");
  if (session !== acct.session) return;
  Object.assign(acct, { user, projects });
  renderAccount();
}

/* ── the open project ────────────────────────────────────────────────── */
const currentState = () => JSON.stringify(getFormState());
const isDirty = () => (project ? project.saved !== currentState() : !!$("#projName").value.trim());

function putInList(p) {
  acct.projects = [p, ...(acct.projects || []).filter((x) => x.id !== p.id)]
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
}

async function saveProject() {
  if (!$("#projName").value.trim()) {
    setPane("form");
    $("#projName").closest("details").open = true;
    $("#projName").setAttribute("aria-invalid", "true");
    $("#projName").focus();
    showError("Enter a project name.");
    return;
  }
  showError("");
  if (!acct.session) { signIn({ fail: showError, next: saveProject }); return; }
  if (acct.saving) return;

  acct.saving = true;
  renderSave();
  const config = getFormState(), target = project;
  try {
    const { project: p } = await server(target ? "PUT" : "POST", target ? `projects/${target.id}` : "projects", { config });
    putInList(p);
    // skip if another project was opened while this was saving
    if (project === target) {
      setProject({ id: p.id, saved: JSON.stringify(config) });
      saveState(getFormState());
    }
  } catch (e) {
    if (e.status === 404 && project === target) {
      setProject(null);
      showError("This project was deleted. Press Save to store it as a new one.");
    } else {
      showError(e.message);
    }
  } finally {
    acct.saving = false;
    renderAccount();
  }
}

const mayReplaceForm = () => !isDirty() || confirm("The open setup has unsaved changes. Discard them?");

function showBuilder() {
  history.pushState(null, "", "#builder");
  setPane("form");
  showView();
}

async function openProject(id) {
  if (!mayReplaceForm()) return;
  const { project: p } = await server("GET", `projects/${id}`);
  showBuilder();
  resetForm(); // fields added since the project was saved get their defaults
  applyFormState(p.config);
  setProject({ id, saved: currentState() });
  clearHistory();
  refreshPreview();
}

function newProject() {
  if (!mayReplaceForm()) return;
  showBuilder();
  resetForm();
  refreshPreview();
  $("#projName").focus();
}

const ACTIONS = {
  open: openProject,
  async duplicate(id) {
    const { project: { config } } = await server("GET", `projects/${id}`);
    config.projName = `${config.projName || "Untitled project"} copy`;
    putInList((await server("POST", "projects", { config })).project);
  },
  async archive(id) { putInList((await server("PATCH", `projects/${id}`, { archived: true })).project); },
  async restore(id) { putInList((await server("PATCH", `projects/${id}`, { archived: false })).project); },
  async delete(id) {
    const { name } = acct.projects.find((p) => p.id === id);
    if (!confirm(`Delete "${name}"? This can't be undone.`)) return;
    await server("DELETE", `projects/${id}`);
    acct.projects = acct.projects.filter((p) => p.id !== id);
    if (project?.id === id) { setProject(null); refreshPreview(); }
  },
};

async function runAction(btn) {
  const { id } = btn.closest("li").dataset;
  acctMsg("");
  btn.disabled = true;
  try {
    await ACTIONS[btn.dataset.act](id);
  } catch (e) {
    if (e.status === 404 && acct.projects) acct.projects = acct.projects.filter((p) => p.id !== id);
    acctMsg(e.message);
  } finally {
    btn.disabled = false;
    renderAccount();
  }
}

/* ── delete account ──────────────────────────────────────────────────── */
function askDeleteAccount() {
  const n = acct.projects?.length;
  const noun = n === 1 ? "project" : "projects";
  $("#deleteCount").textContent = `your account and ${n || "any"} saved ${noun}`;
  $("#deleteName").textContent = acct.user.login;
  $("#deleteInput").value = "";
  $("#deleteMsg").textContent = "";
  $("#deleteGo").disabled = true;
  $("#deleteDialog").showModal();
}

async function deleteAccount() {
  $("#deleteGo").disabled = true;
  try {
    await server("DELETE", "me");
    forgetAccount();
    $("#deleteDialog").close();
    acctMsg("Your account was deleted.");
  } catch (e) {
    $("#deleteMsg").textContent = e.message;
    $("#deleteGo").disabled = false;
  }
}

/* ── rendering ───────────────────────────────────────────────────────── */
function renderSave() {
  const dirty = isDirty(), btn = $("#saveBtn");
  const clean = !!project && !dirty;
  btn.textContent = clean ? "Saved" : "Save";
  if (acct.saving) btn.textContent = "Saving";
  btn.disabled = acct.saving || clean;
  const note = dirty ? " (unsaved changes)" : "";
  $("#saveStatus").textContent = project ? `Editing ${JSON.parse(project.saved).projName}${note}` : "";
}

const savedOn = (iso) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

const ACTION_ICONS = { open: "folder-open", duplicate: "copy-plus", archive: "archive", restore: "archive-restore", delete: "trash-2" };

function projectRow(p) {
  const button = (act, label) =>
    `<button type="button" class="btn btn-sm" data-act="${act}" aria-label="${label} ${escHtml(p.name)}">${icon(ACTION_ICONS[act])}${label}</button>`;
  return `<li data-id="${escHtml(p.id)}"><div class="proj-info"><b>${escHtml(p.name)}</b>` +
    (p.description ? `<p>${escHtml(p.description)}</p>` : "") +
    `<small>Saved ${savedOn(p.updated_at)}</small></div><div class="tools">` +
    button("open", "Open") + button("duplicate", "Duplicate") +
    (p.archived ? button("restore", "Restore") : button("archive", "Archive")) +
    button("delete", "Delete") + "</div></li>";
}

function renderProjects() {
  const all = acct.projects || [];
  const archived = $('input[name="projTab"]:checked').value === "archived";
  const inTab = all.filter((p) => p.archived === archived);
  const query = $("#projSearch").value.trim().toLowerCase();
  const shown = inTab.filter((p) => `${p.name} ${p.description}`.toLowerCase().includes(query));

  const nArchived = all.filter((p) => p.archived).length;
  $("#tabActive").textContent = `Active (${all.length - nArchived})`;
  $("#tabArchived").textContent = `Archived (${nArchived})`;
  $("#projList").innerHTML = shown.map(projectRow).join("");

  let empty = "";
  if (!acct.projects) empty = "Loading your projects.";
  else if (!inTab.length && archived) empty = "No archived projects.";
  else if (!inTab.length) empty = "No projects yet. Set one up in the builder and press Save.";
  else if (!shown.length) empty = "No projects match that search.";
  $("#projEmpty").textContent = empty;
}

function renderAccount() {
  const { user } = acct;
  $("#signedOut").hidden = !!user;
  $("#signedIn").hidden = !user;
  $("#acctLinkText").textContent = user ? "Projects" : "Sign in";
  $("#acctPic").hidden = !user;
  if (user) {
    const avatar = `https://avatars.githubusercontent.com/u/${Number(user.id)}?s=80`;
    [$("#acctPic"), $("#acctAvatar")].forEach((img) => { if (img.src !== avatar) img.src = avatar; });
    $("#acctLogin").textContent = user.login;
  }
  renderProjects();
  renderSave();
}

/* #projects swaps the builder for the account page */
function showView() {
  const on = location.hash === "#projects";
  if (on || ["#order", "#faq", "#top"].includes(location.hash)) setPane("form");
  const changed = $("#projectsView").hidden === on;
  ["#top", "#builder", "#order", "#faq"].forEach((id) => { $(id).hidden = on; });
  $("#projectsView").hidden = !on;
  if (!changed) return;
  acctMsg("");
  if (on) scrollTo({ top: 0, behavior: "instant" });
  else document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: "instant" });
}

/* ── wiring ──────────────────────────────────────────────────────────── */
document.addEventListener("setup-change", renderSave);

document.addEventListener("DOMContentLoaded", () => {
  addEventListener("hashchange", showView);
  addEventListener("popstate", showView);
  $("#saveBtn").addEventListener("click", () => void saveProject());
  $("#signInBtn").addEventListener("click", () => signIn());
  $("#signOutBtn").addEventListener("click", () => void signOut());
  $("#newProjectBtn").addEventListener("click", newProject);
  $("#projSearch").addEventListener("input", renderProjects);
  $$('input[name="projTab"]').forEach((i) => i.addEventListener("change", renderProjects));
  $("#projList").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-act]");
    if (btn) void runAction(btn);
  });

  $("#deleteAcctBtn").addEventListener("click", askDeleteAccount);
  $("#deleteCancel").addEventListener("click", () => $("#deleteDialog").close());
  $("#deleteInput").addEventListener("input", (e) => {
    $("#deleteGo").disabled = e.target.value.trim().toLowerCase() !== acct.user?.login.toLowerCase();
  });
  $("#deleteForm").addEventListener("submit", (e) => { e.preventDefault(); void deleteAccount(); });

  // follow sign-ins and sign-outs made in other tabs
  addEventListener("storage", (e) => { if (e.key === ACCT_KEY) restoreAccount(); });
  restoreAccount();
  showView();
});
