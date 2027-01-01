/* =============================================================================
 *  R Project Scaffolder — client-side project generator
 *  Mirrors the output of setup.R, parameterized by the form. Builds a zip
 *  entirely in the browser (JSZip). github.js handles the optional push.
 * ========================================================================== */

"use strict";

/* ── inline SVG icons (no emoji) ──────────────────────────────────────────
 * Reused for JS-driven UI: dynamic tab label, copy feedback, remove buttons.
 * ----------------------------------------------------------------------- */
const SVG_ATTRS =
  'class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
  'stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';
const CHECK_SVG =
  `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>`;
const UP_SVG = `<svg ${SVG_ATTRS}><path d="m6 15 6-6 6 6"/></svg>`;
const DOWN_SVG = `<svg ${SVG_ATTRS}><path d="m6 9 6 6 6-6"/></svg>`;
const X_SVG =
  `<svg ${SVG_ATTRS}><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`;

/* ── package catalogue ────────────────────────────────────────────────────
 * This is the order packages are written to config.R. `here` comes first so
 * paths are available immediately; the rest are tidyverse-friendly by design.
 * ----------------------------------------------------------------------- */
const PACKAGES = [
  { id: "here",      comment: "robust relative paths",      core: true, group: "Essentials" },
  { id: "tidyverse", comment: "data wrangling & plotting",  core: true, group: "Essentials" },
  { id: "vroom",     comment: "fast tidy read/write of delimited files", core: true, group: "Essentials" },
  { id: "janitor",   comment: "column name cleaning",       core: true, group: "Essentials" },
  { id: "glue",      comment: "string interpolation",       group: "Essentials" },
  { id: "fs",        comment: "tidy file-system ops",       group: "Essentials" },
  { id: "conflicted",comment: "force explicit conflict choices", group: "Essentials" },
  { id: "future",    comment: "parallel/async evaluation",  group: "Programming" },
  { id: "furrr",     comment: "parallel purrr::map()",      group: "Programming" },
  { id: "arrow",     comment: "parquet / larger-than-RAM data", group: "Data access" },
  { id: "DBI",       comment: "database connections",       group: "Data access" },
  { id: "duckdb",    comment: "in-process analytical database", group: "Data access" },
  { id: "readxl",    comment: "read Excel files",           group: "Data access" },
  { id: "haven",     comment: "read SPSS, Stata and SAS files", group: "Data access" },
  { id: "httr2",     comment: "call web APIs",              group: "Data access" },
  { id: "googledrive",comment: "read/write files on Google Drive", group: "Data access" },
  { id: "broom",     comment: "model output as tidy tables", group: "Modeling" },
  { id: "lme4",      comment: "mixed-effects models",       group: "Modeling" },
  { id: "mgcv",      comment: "generalized additive models", group: "Modeling" },
  { id: "tidymodels",comment: "modeling and machine learning", group: "Modeling" },
  { id: "gt",        comment: "publication-ready tables",   group: "Tables and figures" },
  { id: "plotly",    comment: "interactive charts",         group: "Tables and figures" },
  { id: "patchwork", comment: "compose ggplots with + / |", group: "Tables and figures" },
  { id: "cowplot",   comment: "arrange & annotate ggplots", group: "Tables and figures" },
  { id: "ggrepel",   comment: "plot labels that don't overlap", group: "Tables and figures" },
  { id: "checkmate", comment: "fast argument validation",   group: "Programming" },
  { id: "sf",        comment: "vector spatial data",        spatial: true, core: true, group: "Spatial" },
  { id: "terra",     comment: "raster spatial data",        spatial: true, core: true, group: "Spatial" },
  { id: "leaflet",   comment: "interactive web maps",       spatial: true, core: true, group: "Spatial" },
  { id: "tidyterra", comment: "terra rasters in ggplot2",   spatial: true, group: "Spatial" },
  { id: "tmap",      comment: "thematic maps",              spatial: true, group: "Spatial" },
].map((p) => ({ ...p, label: p.id }));

/* ── on/off options ──────────────────────────────────────────────────────
 * Rendered into [data-toggles="<group>"]. `id` is also the saved-state key.
 * ----------------------------------------------------------------------- */
const TOGGLES = {
  type: [
    { id: "spatial", label: "Spatial project", hint: "Adds sf, terra, leaflet and CRS settings", on: true },
  ],
  pipeline: [
    { id: "useTargets", label: "targets", hint: "Reruns only the steps whose inputs changed" },
    { id: "useSessionInfo", label: "Session log", hint: "Writes sessionInfo() on every run" },
  ],
  report: [
    { id: "useQuarto", label: "Quarto report", hint: "A report document as the last step", on: true },
    { id: "qToc", label: "Table of contents", hint: "Lists the headings at the start", on: true, needs: "useQuarto" },
    { id: "qNumber", label: "Numbered headings", hint: "1, 1.1, 1.2 and so on", needs: "useQuarto" },
    { id: "qEcho", label: "Show code", hint: "Prints each chunk's code in the report", needs: "useQuarto" },
    { id: "qFold", label: "Fold code", hint: "HTML only. Readers click to open it", on: true, needs: "useQuarto" },
    { id: "qEmbed", label: "Single HTML file", hint: "Images and styles go inside the file, so you can email it", needs: "useQuarto" },
  ],
  env: [
    { id: "useRenv", label: "renv", hint: "Pins R package versions", on: true },
    { id: "useUvr", label: "uvr", hint: "Fast package manager, replaces renv" },
    { id: "useRprofile", label: ".Rprofile and .Renviron", hint: "Session defaults and a secrets template", on: true },
    { id: "useDocker", label: "Dockerfile", hint: "Pins the operating system and R version" },
  ],
  github: [
    { id: "useGithub", label: "Git and CI", hint: ".gitignore and a GitHub Actions workflow", on: true },
    { id: "ciRun", label: "Run the pipeline in CI", hint: "Off keeps the install, lint and test steps", on: true, needs: "useGithub" },
    { id: "ciWeekly", label: "Weekly run", hint: "Mondays, to catch packages that break", needs: "useGithub" },
    { id: "ignoreRaw", label: "Keep raw data out of Git", hint: "For large or private data", needs: "useGithub" },
    { id: "ignoreOutputs", label: "Keep outputs out of Git", hint: "Figures and tables are rebuilt by the scripts", needs: "useGithub" },
    { id: "useDevcontainer", label: "Codespaces", hint: "Dev container for Codespaces and VS Code" },
    { id: "useGhTemplates", label: "Issue and PR templates", hint: "Also turns on Dependabot for Actions" },
    { id: "useContributing", label: "Community files", hint: "CONTRIBUTING and a code of conduct" },
  ],
  quality: [
    { id: "useTestthat", label: "testthat", hint: "A tests/ folder with a first test" },
    { id: "useLintr", label: "lintr", hint: ".lintr and .editorconfig" },
    { id: "useAir", label: "air", hint: "Formatter settings and a CI format check" },
    { id: "useAirPersistentLineBreaks", label: "Keep manual line breaks", hint: "air leaves your own line breaks alone", on: true, needs: "useAir" },
    { id: "usePrecommit", label: "pre-commit", hint: "Checks on every commit" },
  ],
  sharing: [
    { id: "useCitation", label: "CITATION.cff", hint: "Gives the repository a citation button on GitHub" },
    { id: "useZenodo", label: "Zenodo metadata", hint: "For archiving releases with a DOI" },
    { id: "useDataDict", label: "Data dictionary", hint: "A variable table and a README for the data folder" },
  ],
};

/* ── presets ─────────────────────────────────────────────────────────────
 * Each preset patches the form. Keys map to element ids; pkgs lists which
 * package chips to check (spatial pkgs are managed by the spatial toggle).
 * ----------------------------------------------------------------------- */
const PRESETS = {
  spatial: {
    spatial: true,
    numbering: "padded",
    pkgs: ["here", "tidyverse", "vroom", "janitor", "sf", "terra", "leaflet"],
    flags: { useRenv: true, useQuarto: true, useGithub: true, useRprofile: true,
             useDocker: false, useTestthat: false, useLintr: false, useAir: false, useUvr: false,
             usePrecommit: false, useCitation: false, useDataDict: true,
             useContributing: false, useZenodo: false, useSessionInfo: true,
             useTargets: true, useDevcontainer: false, useGhTemplates: false },
    runner: "make",
  },
  tabular: {
    spatial: false,
    numbering: "padded",
    pkgs: ["here", "tidyverse", "vroom", "janitor", "conflicted"],
    flags: { useRenv: true, useQuarto: true, useGithub: true, useRprofile: true,
             useDocker: false, useTestthat: true, useLintr: true, useAir: true, useUvr: false,
             usePrecommit: false, useCitation: false, useDataDict: true,
             useContributing: false, useZenodo: false, useSessionInfo: true,
             useTargets: true, useDevcontainer: false, useGhTemplates: false },
    runner: "make",
  },
  minimal: {
    spatial: false,
    numbering: "none",
    pkgs: ["here", "vroom"],
    flags: { useRenv: false, useQuarto: false, useGithub: false, useRprofile: false,
             useDocker: false, useTestthat: false, useLintr: false, useAir: false, useUvr: false,
             usePrecommit: false, useCitation: false, useDataDict: false,
             useContributing: false, useZenodo: false, useSessionInfo: false,
             useTargets: false, useDevcontainer: false, useGhTemplates: false },
    runner: "runr",
  },
  full: {
    spatial: false,
    numbering: "padded",
    pkgs: ["here", "tidyverse", "vroom", "janitor", "glue", "fs", "conflicted", "future", "furrr"],
    flags: { useRenv: true, useQuarto: true, useGithub: true, useRprofile: true,
             useDocker: true, useTestthat: true, useLintr: true, useAir: true, useUvr: false,
             usePrecommit: true, useCitation: true, useDataDict: true,
             useContributing: true, useZenodo: true, useSessionInfo: true,
             useTargets: true, useDevcontainer: true, useGhTemplates: true },
    runner: "both",
  },
};

/* ── tiny helpers ─────────────────────────────────────────────────────── */
const $  = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

const slugify = (s) =>
  s.trim().toLowerCase()
    .replace(/['"]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "my-project";

const today = () => new Date().toISOString().slice(0, 10);
const year  = () => new Date().getFullYear();
const pad   = (s, n) => (s + " ".repeat(n)).slice(0, n);

const escHtml = (v) => String(v ?? "").replace(/[&<>"']/g, (ch) => `&#${ch.codePointAt(0)};`);
const shQuote = (v) => `'${String(v).replaceAll("'", "'\\''")}'`;

/* ── numbering helpers ───────────────────────────────────────────────── */
function numPrefix(n, style) {
  switch (style) {
    case "plain": return n + "_";
    case "alpha": return String.fromCharCode(96 + n) + "_";
    case "upper": return String.fromCharCode(64 + n) + "_";
    case "none":  return "";
    default:      return String(n).padStart(2, "0") + "_"; // "padded"
  }
}

/* ── pipeline steps and folder names ─────────────────────────────────────
 * `steps` is the editable list behind the Pipeline section: { id, name, on }.
 * The built-in ids have their own script contents; every other id is a step
 * the user added. The Quarto report is separate and always comes last.
 * ----------------------------------------------------------------------- */
const BUILTIN_STEPS = {
  dl:  { name: "download_data",  make: "download",   title: "Download",  help: "Download raw data" },
  cl:  { name: "clean_data",     make: "clean_data", title: "Clean",     help: "Clean and process data" },
  mod: { name: "model_data",     make: "model",      title: "Model",     help: "Run models" },
  viz: { name: "visualize_data", make: "visualize",  title: "Visualize", help: "Generate figures" },
};
const MAX_STEPS = 20;
const defaultSteps = () => Object.entries(BUILTIN_STEPS).map(([id, b]) => ({ id, name: b.name, on: true }));
let steps = defaultSteps();

const R_RESERVED = /^(if|else|repeat|while|function|for|next|break|TRUE|FALSE|NULL|Inf|NaN|NA|NA_\w+|in)$/;

/* adds the name to `taken`, with a number on the end if it is there already */
function unique(name, taken) {
  let out = name;
  for (let i = 2; taken.has(out.toLowerCase()); i++) out = `${name}_${i}`;
  taken.add(out.toLowerCase());
  return out;
}

/* safe as a file name, a Make target and an R function */
function stepName(raw, fallback) {
  const s = String(raw).trim().replace(/\.(R|qmd)$/i, "").replace(/\W+/g, "_").replace(/^_+|_+$/g, "") || fallback;
  return /^\d/.test(s) || R_RESERVED.test(s) ? `step_${s}` : s;
}

/* the steps that are on, with every name the generators need */
function resolveSteps(numbering) {
  const names = new Set(["config", "functions"]); // would overwrite files when the folder is R/
  const makes = new Set(["all", "help", "clean", "test", "lint", "style", "restore", "snapshot", "session", "pipeline", "report",
    ...Object.values(BUILTIN_STEPS).map((b) => b.make)]);
  return steps.filter((s) => s.on).map((s, i) => {
    const b = BUILTIN_STEPS[s.id];
    const name = unique(stepName(s.name, b?.name || "new_step"), names);
    const words = name.replaceAll("_", " ");
    return {
      id: s.id, name,
      file: `${numPrefix(i + 1, numbering)}${name}.R`,
      make: b?.name === name ? b.make : unique(name, makes),
      title: b?.name === name ? b.title : words[0].toUpperCase() + words.slice(1),
      help: b?.name === name ? b.help : `Run ${name}`,
    };
  });
}

const DIR_FIELDS = { data: "dirData", scripts: "dirScripts", outputs: "dirOutputs", raw: "dirRaw", clean: "dirClean", figures: "dirFigures", tables: "dirTables" };

/* folder names; siblings never share one, so cleaning can't delete raw data */
function resolveDirs(numbering) {
  const out = {};
  [["data", "scripts", "outputs"], ["raw", "clean"], ["figures", "tables"]].forEach((group, g) => {
    const taken = new Set();
    group.forEach((k, i) => {
      const el = document.getElementById(DIR_FIELDS[k]);
      const name = el.value.trim().replace(/[^\w.-]+/g, "_").replace(/^[._-]+|[._-]+$/g, "") || el.defaultValue;
      out[k] = (g === 0 ? numPrefix(i + 1, numbering) : "") + unique(name, taken);
    });
  });
  return out;
}

const projDirs = (c) => c.dirs;
const stepById = (c, id) => c.steps.find((s) => s.id === id);
const reportFile = (c) => `${numPrefix(c.steps.length + 1, c.numbering)}${c.reportName}.qmd`;

function renderStepRows(focus) {
  $("#stepList").innerHTML = steps.map((s, i) => {
    const b = BUILTIN_STEPS[s.id];
    const label = escHtml(s.name || b?.name || "new step");
    return `<li class="step-row${s.on ? "" : " off"}" data-step="${escHtml(s.id)}">` +
      `<span class="opt"><input type="checkbox" class="st-on"${s.on ? " checked" : ""} aria-label="Include ${label}" /></span>` +
      `<code class="st-num"></code>` +
      `<input type="text" class="st-name" value="${escHtml(s.name)}" placeholder="${b?.name || "explore_data"}" aria-label="Step ${i + 1} name" spellcheck="false" autocapitalize="none" />` +
      `<button type="button" class="icon-btn" data-move="-1" aria-label="Move ${label} up"${i ? "" : " disabled"}>${UP_SVG}</button>` +
      `<button type="button" class="icon-btn" data-move="1" aria-label="Move ${label} down"${i < steps.length - 1 ? "" : " disabled"}>${DOWN_SVG}</button>` +
      (b ? "" : `<button type="button" class="icon-btn" data-remove aria-label="Remove ${label}">${X_SVG}</button>`) + "</li>";
  }).join("");
  $("#addStepBtn").disabled = steps.length >= MAX_STEPS;
  if (focus) $(focus)?.focus();
}

/* saved setups and share links can hold anything, so check the shape */
function readSavedSteps(saved) {
  if (!Array.isArray(saved)) return defaultSteps();
  const seen = new Set();
  const out = saved.slice(0, MAX_STEPS)
    .filter((s) => s && /^\w{1,20}$/.test(s.id) && s.id !== "rpt" && !seen.has(s.id) && seen.add(s.id))
    .map((s) => ({ id: s.id, name: String(s.name ?? "").slice(0, 60), on: s.on !== false }));
  return out.concat(defaultSteps().filter((s) => !seen.has(s.id)).map((s) => ({ ...s, on: false })));
}

/* ── hand edits and files left out ───────────────────────────────────────
 * Both are stored by fileKey(), which stays the same when a folder, step or
 * numbering style is renamed.
 * ----------------------------------------------------------------------- */
let edits = {};
let skipped = [];

function fileKey(c, path) {
  const d = projDirs(c);
  if (path === `${c.slug}.Rproj`) return ".Rproj";
  const step = c.steps.find((s) => path === `${d.scripts}/${s.file}`);
  if (step) return `step:${step.id}`;
  if (c.quarto && path === `${d.scripts}/${reportFile(c)}`) return "step:rpt";
  if (path.startsWith(`${d.data}/`)) return `data/${path.slice(d.data.length + 1)}`;
  return path;
}

/* other generated files call these, so they can only be switched off in the form */
const isRequired = (key) => key.startsWith("step:") || ["R/config.R", "R/functions.R", "_targets.R"].includes(key);
const isKept = (c, key) => !c.skipped.includes(key);

/* ── custom var / folder row builders ───────────────────────────────── */
function addVarRow(name = "", value = "", comment = "") {
  const row = document.createElement("div");
  row.className = "custom-row";
  row.innerHTML =
    `<input type="text" aria-label="Variable name" class="cv-name"  placeholder="VAR_NAME" value="${escHtml(name)}" />` +
    `<input type="text" aria-label="Variable value" class="cv-value" placeholder="value or &quot;string&quot;" value="${escHtml(value)}" />` +
    `<input type="text" aria-label="Variable comment" class="cv-comment" placeholder="comment (optional)" value="${escHtml(comment)}" />` +
    `<button type="button" class="icon-btn remove-btn" aria-label="Remove">${X_SVG}</button>`;
  row.querySelector(".remove-btn").addEventListener("click", () => { row.remove(); refreshPreview(); });
  document.getElementById("customVarList").appendChild(row);
}

function addFolderRow(path = "") {
  const row = document.createElement("div");
  row.className = "custom-row";
  row.innerHTML =
    `<input type="text" aria-label="Folder path" class="cf-path" placeholder="04_docs/notes" value="${escHtml(path)}" />` +
    `<button type="button" class="icon-btn remove-btn" aria-label="Remove">${X_SVG}</button>`;
  row.querySelector(".remove-btn").addEventListener("click", () => { row.remove(); refreshPreview(); });
  document.getElementById("customFolderList").appendChild(row);
}

function readCustomVars() {
  return $$(".custom-row", document.getElementById("customVarList"))
    .map((r) => ({
      name:    r.querySelector(".cv-name").value.trim(),
      value:   r.querySelector(".cv-value").value.trim(),
      comment: r.querySelector(".cv-comment").value.trim(),
    }))
    .filter((v) => v.name);
}

function readCustomFolders() {
  return $$(".custom-row", document.getElementById("customFolderList"))
    .map((r) => r.querySelector(".cf-path").value
      .split(/[\\/]+/).map((seg) => seg.trim()).filter((seg) => seg && seg !== "." && seg !== "..").join("/"))
    .filter(Boolean);
}

function addPkgRow(name = "", comment = "") {
  const row = document.createElement("div");
  row.className = "custom-row";
  row.innerHTML =
    `<input type="text" aria-label="Package name" class="cp-name" placeholder="pkgname" value="${escHtml(name)}" />` +
    `<input type="text" aria-label="Package comment" class="cp-comment" placeholder="comment (optional)" value="${escHtml(comment)}" />` +
    `<button type="button" class="icon-btn remove-btn" aria-label="Remove">${X_SVG}</button>`;
  row.querySelector(".remove-btn").addEventListener("click", () => { row.remove(); refreshPreview(); });
  document.getElementById("customPkgList").appendChild(row);
}

function readCustomPackages() {
  return $$(".custom-row", document.getElementById("customPkgList"))
    .map((r) => ({
      name:    r.querySelector(".cp-name").value.trim(),
      comment: r.querySelector(".cp-comment").value.trim(),
    }))
    .filter((p) => p.name);
}

/* ── config persistence: localStorage, export/import, shareable link ────
 * Captures raw form values (not derived fields like slug/date) so it can
 * be written straight back into the inputs on restore.
 * ----------------------------------------------------------------------- */
const STATE_KEY = "rpt-config-v1";
const TOGGLE_IDS = Object.values(TOGGLES).flat().map((t) => t.id).filter((id) => id !== "spatial");
const FIELD_IDS = [
  "projName", "author", "email", "orcid", "description",
  "crsProj", "crsGeo", "seed", "rversion", "numbering", "license", "runner", "quartoFmt", "ghOwner",
  ...Object.values(DIR_FIELDS), "reportName", "qTheme",
  "plotTheme", "plotBase", "figFormat", "figWidth", "figHeight", "figDpi",
  "dockerBase", "ciOs", "ciR", "lineWidth", "indentWidth", "nameStyle",
];

function getFormState() {
  const state = { spatial: $("#spatial").checked, pkgIds: $$("#pkgGrid input:checked").map((i) => i.value) };
  FIELD_IDS.forEach((id) => { const el = document.getElementById(id); if (el) state[id] = el.value; });
  TOGGLE_IDS.forEach((id) => { const el = document.getElementById(id); if (el) state[id] = el.checked; });
  state.customVars    = readCustomVars();
  state.customFolders = readCustomFolders();
  state.customPkgs    = readCustomPackages();
  state.steps   = steps.map((s) => ({ ...s }));
  state.edits   = { ...edits };
  state.skipped = [...skipped];
  return state;
}

function applyFormState(state) {
  if (!state || typeof state !== "object") return;
  if ("spatial" in state) $("#spatial").checked = !!state.spatial;
  FIELD_IDS.forEach((id) => {
    if (!(id in state)) return;
    const el = document.getElementById(id);
    if (el) el.value = state[id];
  });
  TOGGLE_IDS.forEach((id) => {
    if (!(id in state)) return;
    const el = document.getElementById(id);
    if (el) el.checked = !!state[id];
  });
  if (Array.isArray(state.pkgIds)) {
    $$("#pkgGrid input").forEach((i) => { i.checked = state.pkgIds.includes(i.value); });
  }
  syncSpatialPackages({ keep: Array.isArray(state.pkgIds) });
  document.getElementById("customVarList").innerHTML = "";
  document.getElementById("customFolderList").innerHTML = "";
  document.getElementById("customPkgList").innerHTML = "";
  (state.customVars || []).forEach((v) => addVarRow(v.name, v.value, v.comment));
  (state.customFolders || []).forEach((p) => addFolderRow(p));
  (state.customPkgs || []).forEach((p) => addPkgRow(p.name, p.comment));
  steps = readSavedSteps(state.steps);
  renderStepRows();
  edits = Object.fromEntries(Object.entries(state.edits || {}).filter(([, v]) => typeof v === "string"));
  skipped = Array.isArray(state.skipped) ? state.skipped.filter((k) => typeof k === "string" && !isRequired(k)) : [];
}

/* the account project this form belongs to: { id, saved: form state as last saved } */
let project = null;
const setProject = (p) => { project = p; };

/* stored together, so a form is never matched with another tab's project */
function saveState(state) {
  try { localStorage.setItem(STATE_KEY, JSON.stringify(project ? { ...state, project } : state)); } catch { /* storage unavailable */ }
}

function loadSavedState() {
  try {
    const raw = localStorage.getItem(STATE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

function encodeStateForUrl(state) {
  return encodeURIComponent(btoa(unescape(encodeURIComponent(JSON.stringify(state)))));
}

function decodeStateFromUrl(str) {
  try { return JSON.parse(decodeURIComponent(escape(atob(decodeURIComponent(str))))); }
  catch { return null; }
}

/* ── read the form into a config object ──────────────────────────────── */
/* a number field inside its own min and max, or its default */
function num(id) {
  const el = document.getElementById(id), v = Number.parseFloat(el.value);
  return v >= Number(el.min) && v <= Number(el.max) ? v : Number(el.defaultValue);
}

function readConfig() {
  const numbering = $("#numbering").value;
  const spatial = $("#spatial").checked;
  const chosen  = $$("#pkgGrid input:checked").map((i) => i.value);
  // keep catalogue order, drop spatial pkgs when not a spatial project
  const pkgs = PACKAGES.filter(
    (p) => chosen.includes(p.id) && (spatial || !p.spatial)
  );
  return {
    name:    $("#projName").value.trim(),
    slug:    slugify($("#projName").value || "my-project"),
    author:  $("#author").value.trim(),
    email:   $("#email").value.trim(),
    orcid:   $("#orcid").value.trim(),
    desc:    $("#description").value.trim(),
    spatial,
    pkgs,
    crsProj: $("#crsProj").value.trim() || "5070",
    crsGeo:  $("#crsGeo").value.trim()  || "4326",
    seed:    $("#seed").value.trim()    || "42",
    rver:    $("#rversion").value.trim() || "4.3",
    license: $("#license").value,
    runner:    $("#runner").value,
    numbering,
    steps:     resolveSteps(numbering),
    dirs:      resolveDirs(numbering),
    reportName: stepName($("#reportName").value, "report_data"),
    qTheme:    $("#qTheme").value,
    qToc:      $("#qToc").checked,
    qNumber:   $("#qNumber").checked,
    qEcho:     $("#qEcho").checked,
    qFold:     $("#qFold").checked,
    qEmbed:    $("#qEmbed").checked,
    plotTheme: $("#plotTheme").value,
    plotBase:  num("plotBase"),
    fig: { ext: $("#figFormat").value, width: num("figWidth"), height: num("figHeight"), dpi: Math.round(num("figDpi")) },
    dockerBase: $("#dockerBase").value,
    ciRun:     $("#ciRun").checked,
    ciWeekly:  $("#ciWeekly").checked,
    ciOs:      $("#ciOs").value,
    ciR:       $("#ciR").value,
    ignoreRaw: $("#ignoreRaw").checked,
    ignoreOutputs: $("#ignoreOutputs").checked,
    lineWidth:   Math.round(num("lineWidth")),
    indentWidth: Math.round(num("indentWidth")),
    nameStyle: $("#nameStyle").value,
    edits:     { ...edits },
    skipped:   [...skipped],
    quartoFmt: $("#quartoFmt").value,
    uvr:     $("#useUvr").checked,
    renv:    $("#useRenv").checked && !$("#useUvr").checked,
    quarto:  $("#useQuarto").checked,
    github:  $("#useGithub").checked,
    rprofile:$("#useRprofile").checked,
    docker:  $("#useDocker").checked,
    testthat:$("#useTestthat").checked,
    lintr:   $("#useLintr").checked,
    air:     $("#useAir").checked,
    airPersistentLineBreaks: $("#useAirPersistentLineBreaks").checked,
    precommit:$("#usePrecommit").checked,
    citation:$("#useCitation").checked,
    datadict:$("#useDataDict").checked,
    contributing:$("#useContributing").checked,
    zenodo:  $("#useZenodo").checked,
    sessioninfo:$("#useSessionInfo").checked,
    targets: $("#useTargets").checked,
    devcontainer: $("#useDevcontainer").checked,
    ghTemplates:  $("#useGhTemplates").checked,
    ghRepo:     ghRepoFor($("#ghOwner").value.trim(), slugify($("#projName").value || "my-project")),
    date:       today(),
    customVars:    readCustomVars(),
    customFolders: readCustomFolders(),
    customPkgs:    readCustomPackages(),
  };
}

/* "owner/name" when the owner is a valid GitHub login, otherwise "" */
function ghRepoFor(owner, repo) {
  return /^[a-z\d](?:[a-z\d-]{0,38})$/i.test(owner) && repo ? `${owner}/${repo}` : "";
}

const useMake = (c) => c.runner === "make" || c.runner === "both";
const useRunR = (c) => c.runner === "runr" || c.runner === "both";

/* ── file generators (faithful to setup.R) ───────────────────────────── */

function genRproj(c) {
  return [
    "Version: 1.0", "",
    "RestoreWorkspace: No", "SaveWorkspace: No", "AlwaysSaveHistory: Default", "",
    "EnableCodeIndexing: Yes", "UseSpacesForTab: Yes", `NumSpacesForTab: ${c.indentWidth}`, "Encoding: UTF-8", "",
    "RnwWeave: Sweave", "LaTeX: pdfLaTeX", "",
    "AutoAppendNewline: Yes", "StripTrailingWhitespace: Yes", "LineEndingConversion: Posix", "",
    "BuildType: None", "",
  ].join("\n");
}

function genConfig(c) {
  const L = [
    "# =============================================================================",
    "# R/config.R",
    `# Project:     ${c.name}`,
    "# Description: Universal project configuration — paths, constants, CRS, etc.",
    `# Author:      ${c.author}`,
    `# Date:        ${c.date}`,
    "# =============================================================================",
    "",
    "# Packages ----",
    "# Loaded in order; `here` first so project paths are available immediately.",
  ];
  const cp = c.customPkgs || [];
  const w = Math.max(...c.pkgs.map((p) => p.label.length), ...cp.map((p) => p.name.length), 1);
  c.pkgs.forEach((p) => L.push(`library(${pad(p.label + ")", w + 1)}  # ${p.comment}`));
  cp.forEach((p) => L.push(`library(${pad(p.name + ")", w + 1)}${p.comment ? `  # ${p.comment}` : ""}`));

  const hasConflicted = c.pkgs.some((p) => p.id === "conflicted");
  const hasTidy = c.pkgs.some((p) => p.id === "tidyverse");
  if (hasConflicted) {
    L.push(
      "",
      "# Conflicts ----",
      "# Make every ambiguous function call explicit. Edit / extend as needed."
    );
    if (hasTidy) {
      L.push(
        'conflicts_prefer(dplyr::filter)',
        'conflicts_prefer(dplyr::lag)',
        'conflicts_prefer(dplyr::select)'
      );
    } else {
      L.push("# e.g. conflicts_prefer(stats::filter)");
    }
  }
  const d = projDirs(c);
  L.push(
    "",
    "# Paths ----",
    "PROJ_ROOT   <- here::here()",
    `DATA_RAW    <- here::here("${d.data}", "${d.raw}")`,
    `DATA_CLEAN  <- here::here("${d.data}", "${d.clean}")`,
    `SCRIPTS     <- here::here("${d.scripts}")`,
    `OUT_FIGURES <- here::here("${d.outputs}", "${d.figures}")`,
    `OUT_TABLES  <- here::here("${d.outputs}", "${d.tables}")`,
    ""
  );
  if (c.spatial) {
    L.push(
      "# CRS ----",
      `CRS_GEO     <- ${c.crsGeo}   # geographic`,
      `CRS_PROJ    <- ${c.crsProj}   # projected — change as needed`,
      ""
    );
  }
  L.push(
    "# Visual theme ----",
    hasTidy
      ? `theme_set(theme_${c.plotTheme}(base_size = ${c.plotBase}))`
      : `if (requireNamespace("ggplot2", quietly = TRUE)) ggplot2::theme_set(ggplot2::theme_${c.plotTheme}(base_size = ${c.plotBase}))`,
    "",
    "# Reproducibility ----",
    `set.seed(${c.seed})`,
    ""
  );
  if (c.customVars && c.customVars.length > 0) {
    L.push("# Custom ----");
    const nw = Math.max(...c.customVars.map((v) => v.name.length), 1);
    c.customVars.forEach((v) => {
      const line = `${pad(v.name, nw)} <- ${v.value}`;
      L.push(v.comment ? `${line}  # ${v.comment}` : line);
    });
    L.push("");
  }
  return L.join("\n");
}

function rHeader(c, filename, description) {
  return [
    "# =============================================================================",
    `# ${filename}`,
    `# Project:     ${c.name}`,
    `# Description: ${description}`,
    `# Author:      ${c.author}`,
    `# Date:        ${c.date}`,
    "# =============================================================================",
    "",
    'source(here::here("R", "config.R"))',
    "",
  ];
}

function genDownloadScript(c) {
  const d = projDirs(c);
  return rHeader(c, stepById(c, "dl").file, `Download raw data from source(s) to ${d.data}/${d.raw}/`).concat([
    "# Download ----",
    "",
    "# Example: download a file",
    '# url  <- "https://example.com/data.geojson"',
    '# dest <- file.path(DATA_RAW, "data.geojson")',
    '# if (!file.exists(dest)) download.file(url, dest, mode = "wb")',
    "",
  ]).join("\n");
}

function genCleanScript(c) {
  const d = projDirs(c);
  const read = c.spatial
    ? '# raw <- st_read(file.path(DATA_RAW, "data.geojson"))'
    : '# raw <- vroom(file.path(DATA_RAW, "data.csv"))';
  const clean = c.spatial
    ? ["# clean <- raw |>", "#   clean_names() |>", "#   st_transform(CRS_PROJ)"]
    : ["# clean <- raw |>", "#   clean_names()"];
  const write = c.spatial
    ? '# st_write(clean, file.path(DATA_CLEAN, "data_clean.gpkg"), delete_dsn = TRUE)'
    : '# vroom_write(clean, file.path(DATA_CLEAN, "data_clean.csv"), delim = ",")';
  return rHeader(c, stepById(c, "cl").file, `Read raw data, clean/transform, write to ${d.data}/${d.clean}/`).concat([
    "# Read ----", "", read, "",
    "# Clean ----", "", ...clean, "",
    "# Write ----", "", write, "",
  ]).join("\n");
}

function genModelScript(c) {
  const read = c.spatial
    ? '# clean <- st_read(file.path(DATA_CLEAN, "data_clean.gpkg"))'
    : '# clean <- vroom(file.path(DATA_CLEAN, "data_clean.csv"))';
  return rHeader(c, stepById(c, "mod").file, "Model / analyse cleaned data").concat([
    "# Read ----", "", read, "",
    "# Model ----", "", "# results <- lm(y ~ x, data = clean)", "# summary(results)", "",
    "# Save results ----", "", '# saveRDS(results, file.path(OUT_TABLES, "model_results.rds"))', "",
  ]).join("\n");
}

const figFile = (c) => `${c.spatial ? "map" : "chart"}.${c.fig.ext}`;
const figArgs = (c) => `width = ${c.fig.width}, height = ${c.fig.height}, dpi = ${c.fig.dpi}`;

function genCustomScript(c, step) {
  const d = projDirs(c);
  return rHeader(c, step.file, `${step.title} (describe this step here)`).concat([
    "# Read ----", "",
    c.spatial
      ? '# clean <- st_read(file.path(DATA_CLEAN, "data_clean.gpkg"))'
      : '# clean <- vroom(file.path(DATA_CLEAN, "data_clean.csv"))', "",
    `# ${step.title} ----`, "", "",
    `# Save to ${d.outputs}/ ----`, "", `# saveRDS(result, file.path(OUT_TABLES, "${step.name}.rds"))`, "",
  ]).join("\n");
}

function genVizScript(c) {
  const d = projDirs(c);
  const read = c.spatial
    ? '# clean <- st_read(file.path(DATA_CLEAN, "data_clean.gpkg"))'
    : '# clean <- vroom(file.path(DATA_CLEAN, "data_clean.csv"))';
  const plot = c.spatial
    ? ["# p <- ggplot(clean) +", "#   geom_sf(aes(fill = variable)) +",
       "#   scale_fill_viridis_c() +", '#   labs(title = "My Map", fill = "Value")']
    : ["# p <- ggplot(clean, aes(x = x, y = y)) +", "#   geom_point() +",
       '#   labs(title = "My Chart")'];
  return rHeader(c, stepById(c, "viz").file, `Produce maps, charts, and figures → ${d.outputs}/${d.figures}/`).concat([
    "library(ggplot2)", "",
    "# Read ----", "", read, "",
    "# Plot ----", "", ...plot, "",
    "# Save ----", "", `# ggsave(file.path(OUT_FIGURES, "${figFile(c)}"), p, ${figArgs(c)})`, "",
  ]).join("\n");
}

function qmdFormatBlock(c) {
  const fmt = c.quartoFmt;
  const common = [...(c.qToc ? ["    toc: true"] : []), ...(c.qNumber ? ["    number-sections: true"] : [])];
  const html = ["  html:", ...common, ...(c.qToc ? ["    toc-depth: 3"] : []), `    code-fold: ${c.qFold}`,
    ...(c.qEmbed ? ["    embed-resources: true"] : []), `    theme: ${c.qTheme}`];
  const block = (name) => (common.length ? [`  ${name}:`, ...common] : [`  ${name}: default`]);
  const pdf = block("pdf"), docx = block("docx");
  switch (fmt) {
    case "pdf":  return ["format:", ...pdf];
    case "docx": return ["format:", ...docx];
    case "both": return ["format:", ...html, ...pdf];
    default:     return ["format:", ...html]; // html
  }
}

function genQmd(c) {
  return [
    "---",
    `title: "${c.name}"`,
    `author: "${c.author}"`,
    `date: "${c.date}"`,
    ...qmdFormatBlock(c),
    "execute:",
    `  echo: ${c.qEcho}`,
    "  warning: false",
    "  message: false",
    "---",
    "",
    "```{r setup}",
    "#| include: false",
    'source(here::here("R", "config.R"))',
    "```",
    "",
    "## Introduction",
    "",
    c.desc || "Describe your project here.",
    "",
    "## Data", "",
    "```{r load-data}",
    c.spatial
      ? '# clean <- st_read(file.path(DATA_CLEAN, "data_clean.gpkg"))'
      : '# clean <- vroom(file.path(DATA_CLEAN, "data_clean.csv"))',
    "```",
    "",
    "## Results", "", "```{r results}", "# Your analysis output here", "```",
    "",
    "## Maps & Figures", "", "```{r figures}",
    `# knitr::include_graphics(file.path(OUT_FIGURES, "${figFile(c)}"))`, "```",
    "",
  ].join("\n");
}

function genReadme(c, paths) {
  const tree = buildTree(c, paths);
  const badges = [];
  if (c.ghRepo && c.github && isKept(c, ".github/workflows/ci.yml")) badges.push(`[![CI](https://github.com/${c.ghRepo}/actions/workflows/ci.yml/badge.svg)](https://github.com/${c.ghRepo}/actions/workflows/ci.yml)`);
  if (c.ghRepo && c.devcontainer) badges.push(`[![Open in GitHub Codespaces](https://github.com/codespaces/badge.svg)](https://codespaces.new/${c.ghRepo})`);
  badges.push("![R](https://img.shields.io/badge/R-%E2%89%A5" + c.rver + "-276DC3?logo=r&logoColor=white)");
  if (c.uvr)    badges.push("![uvr](https://img.shields.io/badge/reproducible-uvr-2C8E5A)");
  if (c.renv)   badges.push("![renv](https://img.shields.io/badge/reproducible-renv-2C8E5A)");
  if (c.targets) badges.push("![targets](https://img.shields.io/badge/pipeline-targets-8b7bff)");
  if (c.docker) badges.push("![Docker](https://img.shields.io/badge/container-Docker-2496ED?logo=docker&logoColor=white)");
  if (c.devcontainer) badges.push("![Dev Container](https://img.shields.io/badge/Dev%20Container-VS%20Code-2C8E5A?logo=visualstudiocode)");
  if (c.license !== "none") badges.push(`![License](https://img.shields.io/badge/license-${encodeURIComponent(c.license)}-blue)`);

  const L = [
    `# ${c.name}`, "",
    badges.join(" "), "",
    `> Created: ${c.date}  `,
    `> Author:  ${c.author}${c.email ? ` <${c.email}>` : ""}`,
  ];
  if (c.orcid) L.push(`> ORCID:   ${c.orcid}`);
  L.push(
    "",
    "## Overview", "",
    c.desc || "A short description of the project, its goals, and key outputs.", "",
    ...(c.ghRepo ? ["## Get the code", "", "```sh",
      `git clone https://github.com/${c.ghRepo}.git`, "```", ""] : []),
    "## Project Structure", "", "```", ...tree, "```", "",
    "## Workflow", "", "Run scripts in numbered order:", ""
  );
  if (useMake(c) && isKept(c, "Makefile")) {
    L.push("```sh", "make all          # run the whole pipeline", "```", "");
  }
  const rd = projDirs(c);
  L.push("Or from R:", "", "```r",
    ...c.steps.map((s) => `source("${rd.scripts}/${s.file}")`));
  if (c.quarto) L.push(`# Then render ${reportFile(c)} in RStudio or via quarto::quarto_render()`);
  L.push("```", "");
  if (useRunR(c) && isKept(c, "run.R")) L.push("Or run everything at once:", "", "```sh", "Rscript run.R", "```", "");
  if (c.targets) {
    L.push("Or as a DAG that skips steps whose inputs haven't changed:", "",
      "```r", "targets::tar_make()      # run the pipeline", "targets::tar_visnetwork() # inspect the dependency graph", "```", "");
  }
  if (c.docker) {
    L.push("## Docker", "",
      "Build and run the whole project in a pinned container:", "",
      "```sh",
      `docker build -t ${c.slug} .`,
      `docker run --rm -v "$(pwd)":/project ${c.slug} make all`,
      "```", "");
  }
  if (c.devcontainer) {
    L.push("## Dev Container", "",
      "Open this folder in VS Code and choose **Reopen in Container** (or launch a",
      "GitHub Codespace) for a fully pre-configured, reproducible R environment —",
      "no local R install required.", "");
  }
  L.push("## Requirements", "", `- R >= ${c.rver}`);
  if (c.quarto) L.push("- Quarto >= 1.3");
  if (c.uvr)    L.push("- `uvr` for package management (`uvr sync` to install packages)");
  if (c.renv)   L.push("- `renv` for package management (`renv::restore()` to install packages)");
  if (c.targets) L.push("- `targets` (+ `tarchetypes` if using Quarto) for the DAG pipeline");
  if (c.docker) L.push("- Docker (optional, for the containerised workflow)");
  if (c.devcontainer) L.push("- VS Code + Dev Containers extension, or GitHub Codespaces (optional)");
  L.push("", "## License", "");
  L.push(c.license === "none" ? "Unlicensed." : `${c.license}${isKept(c, "LICENSE") ? " — see [LICENSE](LICENSE)" : ""}`, "");
  return L.join("\n");
}

/* what a file is for, shown next to it in the README tree */
function treeNotes(c) {
  const d = projDirs(c);
  return {
    [`${c.slug}.Rproj`]: "RStudio project file (open this to launch)",
    "R/config.R": "Universal config: paths, CRS, theme",
    "R/functions.R": "pipeline step functions used by _targets.R",
    "CONTRIBUTING.md": "how to contribute",
    "CITATION.cff": "how to cite this work",
    ".zenodo.json": "archival metadata for a DOI",
    ".Rprofile": "session defaults / renv autoload",
    ".Renviron": "environment variables (template)",
    "Makefile": "run the pipeline with `make`",
    "run.R": "run the whole pipeline with one Rscript",
    "_targets.R": "DAG pipeline, run with targets::tar_make()",
    "Dockerfile": "pinned rocker image",
    ".devcontainer/devcontainer.json": "VS Code / Codespaces environment",
    ".lintr": "lintr rules",
    "air.toml": "air formatter config",
    ".editorconfig": "editor whitespace rules",
    ".pre-commit-config.yaml": "git pre-commit hooks",
    ".github/workflows/ci.yml": "pipeline CI",
    "renv.lock": "pinned versions (created by renv::init())",
    "uvr.toml": "uvr manifest (created by uvr init)",
    "uvr.lock": "pinned package versions",
    [`${d.data}/README.md`]: "what lives where + data dictionary",
    [`${d.data}/${d.raw}`]: "downloaded / original data (do not edit)",
    [`${d.data}/${d.clean}`]: "processed data ready for analysis",
  };
}

/* ascii project tree, drawn from the files that are really written */
function buildTree(c, paths) {
  const notes = treeNotes(c), root = { dirs: {}, files: [] };
  const all = [...paths, ...(c.renv ? ["renv.lock"] : []), ...(c.uvr ? ["uvr.toml", "uvr.lock"] : [])];
  all.forEach((path) => {
    const parts = path.split("/"), file = parts.pop();
    let node = root;
    parts.forEach((d) => (node = node.dirs[d] ??= { dirs: {}, files: [] }));
    if (file !== ".gitkeep") node.files.push(file);
  });
  const rows = [];
  const draw = (node, prefix, indent) => {
    const items = [...Object.keys(node.dirs).sort(byName).map((d) => [d, node.dirs[d]]), ...node.files.sort(byName).map((f) => [f])];
    items.forEach(([name, dir], i) => {
      const last = i === items.length - 1;
      rows.push([`${indent}${last ? "└──" : "├──"} ${name}${dir ? "/" : ""}`, notes[prefix + name]]);
      if (dir) draw(dir, `${prefix}${name}/`, `${indent}${last ? "    " : "│   "}`);
    });
  };
  draw(root, "", "");
  const w = Math.max(...rows.filter(([, note]) => note).map(([line]) => line.length)) + 2;
  return [`${c.slug}/`, ...rows.map(([line, note]) => (note ? `${line.padEnd(w)}# ${note}` : line))];
}

function genLicense(c) {
  if (c.license === "none") return null;
  if (c.license === "MIT") {
    return [
      "MIT License", "",
      `Copyright (c) ${year()} ${c.author}`, "",
      "Permission is hereby granted, free of charge, to any person obtaining a copy",
      'of this software and associated documentation files (the "Software"), to deal',
      "in the Software without restriction, including without limitation the rights",
      "to use, copy, modify, merge, publish, distribute, sublicense, and/or sell",
      "copies of the Software, and to permit persons to whom the Software is",
      "furnished to do so, subject to the following conditions:", "",
      "The above copyright notice and this permission notice shall be included in all",
      "copies or substantial portions of the Software.", "",
      'THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR',
      "IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,",
      "FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE",
      "AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER",
      "LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,",
      "OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE",
      "SOFTWARE.", "",
    ].join("\n");
  }
  // For Apache / GPL / CC, ship a pointer rather than a wrong full text.
  const url = {
    "Apache-2.0": "https://www.apache.org/licenses/LICENSE-2.0.txt",
    "GPL-3.0":    "https://www.gnu.org/licenses/gpl-3.0.txt",
    "CC-BY-4.0":  "https://creativecommons.org/licenses/by/4.0/legalcode.txt",
  }[c.license];
  return [
    `${c.license} License`, "",
    `Copyright (c) ${year()} ${c.author}`, "",
    `This project is licensed under the ${c.license} license.`,
    `Replace this file with the full license text from:`,
    `  ${url}`, "",
  ].join("\n");
}

function genMakefile(c) {
  const md = projDirs(c), targets = c.steps.map((s) => s.make).join(" ");
  const L = [
    "# ====================", "# Makefile",
    `# Project: ${c.name}`, `# Author:  ${c.author}`, `# Date:    ${c.date}`,
    "# ====================", "",
    "# Default target — run the full pipeline",
    `.PHONY: all clean ${targets}${c.quarto ? " report" : ""}${c.testthat ? " test" : ""}${c.lintr ? " lint" : ""}${c.air ? " style" : ""}${c.renv || c.uvr ? " restore snapshot" : ""}${c.sessioninfo ? " session" : ""}${c.targets ? " pipeline" : ""} help`, "",
    `all: ${targets}${c.quarto ? " report" : ""}${c.sessioninfo ? " session" : ""}`, "",
    "# Run individual steps ----", "",
    ...c.steps.flatMap((s) => [`${s.make}:`, `\tRscript -e 'source("${md.scripts}/${s.file}")'`, ""]),
  ];
  if (c.quarto) L.push("report:", `\tquarto render ${md.scripts}/${reportFile(c)}`, "");
  if (c.testthat) L.push("test:", "\tRscript -e 'testthat::test_dir(\"tests/testthat\")'", "");
  if (c.lintr) {
    L.push("lint:", `\tRscript -e 'lintr::lint_dir("${md.scripts}")'`, "");
  }
  if (c.air) L.push("style:", `\tair format ${md.scripts}`, "");
  L.push(
    "# Helpers ----", "",
    "# Delete all outputs and cleaned data (raw data is preserved)",
    "clean:",
    `\tRscript -e 'unlink("${md.data}/${md.clean}/*")'`,
    `\tRscript -e 'unlink("${md.outputs}/${md.figures}/*")'`,
    `\tRscript -e 'unlink("${md.outputs}/${md.tables}/*")'`,
    "\t@echo \"Outputs cleared. Raw data preserved.\"", ""
  );
  if (c.renv) {
    L.push("restore:", "\tRscript -e 'renv::restore()'", "");
    L.push("snapshot:", "\tRscript -e 'renv::snapshot()'", "");
  }
  if (c.uvr) {
    L.push("restore:", "\tuvr sync", "");
    L.push("snapshot:", "\tuvr lock", "");
  }
  if (c.sessioninfo) {
    L.push("session:",
      "\tRscript -e 'writeLines(capture.output(sessionInfo()), \"session-info.txt\")'", "");
  }
  if (c.targets) {
    L.push("# Run the DAG pipeline instead (skips steps whose inputs haven't changed)",
      "pipeline:", "\tRscript -e 'targets::tar_make()'", "");
  }
  L.push(
    "help:", "\t@echo \"\"", `\t@echo \"  ${c.name}\"`, "\t@echo \"\"",
    "\t@echo \"  Targets:\"",
    "\t@echo \"    make all          Run the full pipeline\"",
    ...c.steps.map((s) => `\t@echo "    make ${s.make.padEnd(12)} ${s.help}"`)
  );
  if (c.quarto) L.push("\t@echo \"    make report       Render Quarto report\"");
  if (c.testthat) L.push("\t@echo \"    make test         Run testthat tests\"");
  if (c.lintr) {
    L.push("\t@echo \"    make lint         Lint scripts\"");
  }
  if (c.air) L.push("\t@echo \"    make style        Auto-format scripts (air)\"");
  L.push("\t@echo \"    make clean        Delete outputs (raw data preserved)\"");
  if (c.targets) L.push("\t@echo \"    make pipeline     Run the targets DAG (tar_make)\"");
  if (c.sessioninfo) L.push("\t@echo \"    make session      Write session-info.txt\"");
  if (c.uvr) {
    L.push("\t@echo \"    make restore      Install locked packages (uvr sync)\"");
    L.push("\t@echo \"    make snapshot     Update uvr.lock (uvr lock)\"");
  }
  if (c.renv) {
    L.push("\t@echo \"    make restore      Restore renv packages\"");
    L.push("\t@echo \"    make snapshot     Snapshot renv packages\"");
  }
  L.push("\t@echo \"\"", "");
  return L.join("\n");
}

function genRunR(c) {
  const L = [
    "# =============================================================================",
    "# run.R",
    `# Project:     ${c.name}`,
    "# Description: Run the whole pipeline end-to-end with a single Rscript run.R",
    `# Author:      ${c.author}`,
    `# Date:        ${c.date}`,
    "# =============================================================================",
    "",
  ];
  const rrd = projDirs(c);
  L.push(
    "steps <- c(",
    ...c.steps.map((s, i) => `  "${rrd.scripts}/${s.file}"${i < c.steps.length - 1 ? "," : ""}`),
    ")",
    "",
    "for (s in steps) {",
    '  message("\\n==> ", s)',
    "  source(here::here(s))",
    "}",
    "",
  );
  if (c.quarto) L.push(`quarto::quarto_render(here::here("${rrd.scripts}/${reportFile(c)}"))`, "");
  if (c.sessioninfo) {
    L.push(
      "# Capture the exact environment this run used (reproducibility log)",
      'writeLines(capture.output(sessionInfo()), here::here("session-info.txt"))',
      ""
    );
  }
  L.push('message("\\n[done] pipeline complete.")', "");
  return L.join("\n");
}

/* target names, kept apart from the function names: targets rejects a clash */
function targetNames(c) {
  const fixed = { dl: "raw_data", cl: "clean", mod: "model_fit", viz: "figures" };
  const taken = new Set([...c.steps.map((s) => s.name.toLowerCase()), "report"]);
  return Object.fromEntries(c.steps.map((s) => [s.id, unique(fixed[s.id] || `${s.name}_result`, taken)]));
}

/* what a step reads: clean data, or raw data when there is no cleaning step */
function inputOf(c, step) {
  const from = step.id === "dl" ? null : (step.id !== "cl" && stepById(c, "cl")) || stepById(c, "dl");
  return from && { target: targetNames(c)[from.id], param: from.id === "cl" ? "clean" : "raw_path" };
}

function genTargetsFunctions(c) {
  const read = c.spatial
    ? 'st_read(file.path(DATA_RAW, "data.geojson"))'
    : 'vroom(file.path(DATA_RAW, "data.csv"))';
  const clean = c.spatial
    ? ["    clean_names() |>", "    st_transform(CRS_PROJ)"]
    : ["    clean_names()"];
  const write = c.spatial
    ? 'st_write(clean, file.path(DATA_CLEAN, "data_clean.gpkg"), delete_dsn = TRUE)'
    : 'vroom_write(clean, file.path(DATA_CLEAN, "data_clean.csv"), delim = ",")';
  const plot = c.spatial
    ? ["p <- ggplot(clean) +", "  geom_sf(aes(fill = variable)) +",
       "  scale_fill_viridis_c() +", '  labs(title = "My Map", fill = "Value")']
    : ["p <- ggplot(clean, aes(x = x, y = y)) +", "  geom_point() +",
       '  labs(title = "My Chart")'];
  const bodies = {
    dl: [
      `  dest <- file.path(DATA_RAW, "data.${c.spatial ? "geojson" : "csv"}")`,
      `  # url <- "https://example.com/data.${c.spatial ? "geojson" : "csv"}"`,
      '  # download.file(url, dest, mode = "wb")',
      "  if (!file.exists(dest)) file.create(dest) # placeholder until download logic is added",
      "  dest",
    ],
    cl: [
      `  # raw <- ${read}`,
      "  # clean <- raw |>",
      ...clean.map((l) => "  #" + l.slice(3)),
      `  # ${write}`,
      "  # clean",
    ],
    mod: ["  # results <- lm(y ~ x, data = clean)", "  # results"],
    viz: [
      "  # library(ggplot2)",
      ...plot.map((l) => "  # " + l),
      `  out <- file.path(OUT_FIGURES, "${figFile(c)}")`,
      `  # ggsave(out, p, ${figArgs(c)})`,
      "  if (!file.exists(out)) file.create(out) # placeholder until plotting logic is added",
      "  out",
    ],
  };
  const custom = ["  # return the result of this step"];
  return [
    "# =============================================================================",
    "# R/functions.R",
    `# Project:     ${c.name}`,
    "# Description: Pure(ish) functions used as targets in _targets.R. Each one",
    "#              mirrors the matching script, but takes inputs",
    "#              as arguments and returns a value instead of relying on globals.",
    `# Author:      ${c.author}`,
    `# Date:        ${c.date}`,
    "# =============================================================================",
    "",
    ...c.steps.flatMap((s) => [
      `${s.name} <- function(${inputOf(c, s)?.param || ""}) {`, ...(bodies[s.id] || custom), "}", "",
    ]),
  ].join("\n");
}

function genTargetsFile(c) {
  const names = targetNames(c);
  const pkgList = c.pkgs.map((p) => `"${p.label}"`)
    .concat((c.customPkgs || []).map((p) => `"${p.name}"`))
    .join(", ");
  const L = [
    "# =============================================================================",
    "# _targets.R",
    `# Project:     ${c.name}`,
    "# Description: DAG-based reproducible pipeline. Run with targets::tar_make(),",
    "#              inspect with targets::tar_visnetwork().",
    `# Author:      ${c.author}`,
    `# Date:        ${c.date}`,
    "# =============================================================================",
    "",
    "library(targets)",
  ];
  if (c.quarto) L.push("library(tarchetypes) # tar_quarto()");
  L.push(
    "",
    'source(here::here("R", "config.R"))',
    'source(here::here("R", "functions.R"))',
    "",
    "tar_option_set(",
    `  packages = c(${pkgList}),`,
    '  format = "rds"',
    ")",
    ""
  );
  const targets = c.steps.map((s) =>
    `tar_target(${names[s.id]}, ${s.name}(${inputOf(c, s)?.target || ""})${["dl", "viz"].includes(s.id) ? ', format = "file"' : ""})`);
  if (c.quarto) {
    targets.push(`tar_quarto(report, path = here::here("${projDirs(c).scripts}", "${reportFile(c)}"))`);
  }
  L.push("list(");
  targets.forEach((t, i) => L.push(`  ${t}${i < targets.length - 1 ? "," : ""}`));
  L.push(")", "");
  return L.join("\n");
}

/* ignores what is in a folder but keeps the folder itself */
const keepFolder = (dir) => [`${dir}/*`, `!${dir}/.gitkeep`];

function genGitignore(c) {
  const gd = projDirs(c);
  const L = [
    "# History files", ".Rhistory", ".Rapp.history", "",
    ...(c.sessioninfo ? ["# Per-run reproducibility log", "session-info.txt", ""] : []),
    "# Session Data files", ".RData", ".RDataTmp", "",
    "# User-specific files", ".Ruserdata", "",
    "# RStudio files", ".Rproj.user/", "",
    "# knitr and R markdown caches", "*_cache/", "/cache/",
    "*.utf8.md", "*.knit.md", "",
    "# Quarto", "/.quarto/", "*_files/", "",
    "# R Environment Variables (keep template, ignore real secrets)", ".Renviron.local", "",
    ...(c.ignoreRaw ? ["# Raw data", ...keepFolder(`${gd.data}/${gd.raw}`), ""] : []),
    ...(c.ignoreOutputs
      ? ["# Outputs", ...keepFolder(`${gd.outputs}/${gd.figures}`), ...keepFolder(`${gd.outputs}/${gd.tables}`), ""]
      : ["# Outputs (uncomment to keep generated artefacts out of git)",
        `# ${gd.outputs}/${gd.figures}/*`, `# ${gd.outputs}/${gd.tables}/*`, ""]),
    "# renv library (the lockfile is committed; the library is not)",
    "renv/library/", "renv/staging/", "",
    ...(c.uvr ? ["# uvr library (uvr.toml and uvr.lock are committed; the library is not)", ".uvr/", ""] : []),
    ...(c.targets ? ["# targets pipeline cache (regenerated by tar_make())", "_targets/", "_targets_r/", ""] : []),
  ];
  return L.join("\n");
}

function genUvrReadme(c) {
  return [
    "# uvr", "",
    "This project uses [uvr](https://github.com/nbafrank/uvr) to manage R and",
    "package versions. Commit `uvr.toml` and `uvr.lock`; `.uvr/` is ignored.", "",
    "```bash",
    "uvr init            # once: creates uvr.toml",
    "uvr add dplyr       # declare a package",
    "uvr sync            # install from uvr.lock",
    "uvr sync --frozen   # CI: fail if the lockfile is stale",
    `uvr run ${projDirs(c).scripts}/script.R`,
    "```", "",
  ].join("\n");
}

function genRenvReadme(c) {
  return [
    "# renv", "",
    "This project uses [renv](https://rstudio.github.io/renv/) to pin package",
    "versions for reproducibility.", "",
    "First time setup, run once in R from the project root:", "",
    "```r",
    'if (!requireNamespace("renv", quietly = TRUE)) install.packages("renv")',
    "renv::init()        # creates renv.lock from your installed packages",
    "```", "",
    "Collaborators then restore the exact environment with:", "",
    "```r", "renv::restore()", "```", "",
    "After installing or updating packages, capture them with `renv::snapshot()`.",
    "",
  ].join("\n");
}

function genRprofile(c) {
  const L = [
    "# .Rprofile — sourced at the start of every R session in this project.",
    "",
    "# Quieter, friendlier defaults",
    "options(",
    "  stringsAsFactors = FALSE,",
    "  scipen = 999,",
    '  warnPartialMatchArgs = TRUE,',
    "  # CI sets RSPM to a mirror with prebuilt binaries",
    '  repos = c(CRAN = Sys.getenv("RSPM", "https://cloud.r-project.org"))',
    ")",
    "",
  ];
  if (c.renv) {
    L.push(
      "# Activate renv if present",
      'if (file.exists("renv/activate.R")) source("renv/activate.R")',
      ""
    );
  }
  L.push(
    'if (interactive()) {',
    `  message("Project: ${c.name}  |  R ", getRversion())`,
    "}",
    ""
  );
  return L.join("\n");
}

function genRenviron(c) {
  return [
    "# .Renviron — environment variables for this project.",
    "# Do NOT commit real secrets. Put real values in .Renviron.local",
    "# (gitignored) or your system environment.",
    "",
    "# Example:",
    "# DATA_API_KEY=replace-me",
    "# AWS_DEFAULT_REGION=us-east-1",
    "",
    "# Grow vroom's read buffer for very wide/awkward files if needed",
    "# VROOM_CONNECTION_SIZE=500000",
    "",
  ].join("\n");
}

function genDockerfile(c) {
  const L = [
    `# Pinned, reproducible image for ${c.name}`,
    `FROM rocker/${c.dockerBase}:${c.rver}`,
    "",
    "# System libraries commonly needed by R spatial / build tooling",
    "RUN apt-get update && apt-get install -y --no-install-recommends \\",
    "    make \\",
  ];
  if (c.spatial && c.dockerBase !== "geospatial") {
    L.push(
      "    gdal-bin libgdal-dev \\",
      "    libgeos-dev libproj-dev libudunits2-dev \\"
    );
  }
  L.push(
    "    && rm -rf /var/lib/apt/lists/*",
    "",
    "WORKDIR /project",
    ""
  );
  if (c.renv) {
    L.push(
      "# Restore the exact package versions from the lockfile",
      'RUN R -e "install.packages(\'renv\', repos = \'https://cloud.r-project.org\')"',
      "COPY renv.lock renv.lock",
      'RUN R -e "renv::restore()"',
      ""
    );
  } else {
    const ids = c.pkgs.map((p) => `'${p.label}'`)
      .concat((c.customPkgs || []).map((p) => `'${p.name}'`))
      .concat(c.targets ? ["'targets'", ...(c.quarto ? ["'tarchetypes'"] : [])] : [])
      .join(", ");
    L.push(
      "# Install packages directly (no renv lockfile)",
      `RUN R -e "install.packages(c(${ids}), repos = 'https://cloud.r-project.org')"`,
      ""
    );
  }
  L.push("COPY . .", "", dockerCmd(c), "");
  return L.join("\n");
}

function dockerCmd(c) {
  if (c.targets) return 'CMD ["Rscript", "-e", "targets::tar_make()"]';
  return `CMD ["${useMake(c) ? "make" : "Rscript"}", "${useMake(c) ? "all" : "run.R"}"]`;
}

function genTestthatRunner() {
  return [
    "library(testthat)",
    "",
    'test_dir("tests/testthat")',
    "",
  ].join("\n");
}

function genTestthatTest(c) {
  return [
    "# Tests for the cleaning step.",
    "# Run with: testthat::test_dir(\"tests/testthat\")  or  make test",
    "",
    'test_that("cleaned data has no duplicate rows", {',
    "  # clean <- " + (c.spatial
      ? 'st_read(file.path(DATA_CLEAN, "data_clean.gpkg"))'
      : 'vroom(file.path(DATA_CLEAN, "data_clean.csv"))') + "",
    "  # expect_equal(anyDuplicated(clean), 0)",
    "  expect_true(TRUE)  # replace with a real assertion",
    "})",
    "",
  ].join("\n");
}

function genLintr(c) {
  return [
    "linters: linters_with_defaults(",
    `    line_length_linter(${c.lineWidth}),`,
    `    object_name_linter(c("${c.nameStyle}", "symbols")),`,
    "    commented_code_linter = NULL",
    "  )",
    "encoding: \"UTF-8\"",
    "",
  ].join("\n");
}

function genAirToml(c) {
  return [
    "[format]",
    `line-width = ${c.lineWidth}`,
    `indent-width = ${c.indentWidth}`,
    `persistent-line-breaks = ${c.airPersistentLineBreaks ? "true" : "false"}`,
    "",
  ].join("\n");
}

function genEditorconfig(c) {
  return [
    "root = true",
    "",
    "[*]",
    "charset = utf-8",
    "end_of_line = lf",
    "insert_final_newline = true",
    "trim_trailing_whitespace = true",
    "indent_style = space",
    `indent_size = ${c.indentWidth}`,
    "",
    "[Makefile]",
    "indent_style = tab",
    "",
  ].join("\n");
}

function genPrecommit(c) {
  const L = [
    "# See https://lorenzwalthert.github.io/precommit/ for the R hooks.",
    "# Install once:  uvx pre-commit install   (or: R -e 'precommit::use_precommit()')",
    "repos:",
    "  - repo: https://github.com/lorenzwalthert/precommit",
    "    rev: v0.4.3",
    "    hooks:",
  ];
  if (c.lintr) L.push("      - id: lintr");
  L.push(
    "      - id: no-browser-statement",
    "      - id: parsable-R",
    "  - repo: https://github.com/posit-dev/air",
    "    rev: 0.3.0",
    "    hooks:",
    "      - id: air-format",
    "  - repo: https://github.com/pre-commit/pre-commit-hooks",
    "    rev: v4.6.0",
    "    hooks:",
    "      - id: end-of-file-fixer",
    "      - id: trailing-whitespace",
    "      - id: check-added-large-files",
    "",
  );
  return L.join("\n");
}

function genCitation(c) {
  const L = [
    "cff-version: 1.2.0",
    'message: "If you use this project, please cite it as below."',
    `title: "${c.name}"`,
    "type: software",
    "authors:",
  ];
  // best-effort split of "First Last"
  const parts = c.author.split(/\s+/);
  const family = parts.length > 1 ? parts.pop() : c.author;
  const given  = parts.join(" ") || c.author;
  L.push(`  - given-names: "${given}"`);
  if (parts.length > 0) L.push(`    family-names: "${family}"`);
  if (c.email) L.push(`    email: "${c.email}"`);
  if (c.orcid) L.push(`    orcid: "https://orcid.org/${c.orcid}"`);
  if (c.ghRepo) L.push(`repository-code: "https://github.com/${c.ghRepo}"`);
  L.push(`date-released: "${c.date}"`);
  if (c.license !== "none") L.push(`license: ${c.license}`);
  if (c.desc) L.push(`abstract: "${c.desc.replace(/"/g, "'")}"`);
  L.push("");
  return L.join("\n");
}

function genDataDictCsv() {
  return [
    "file,variable,type,units,description",
    "data_clean.csv,id,integer,,unique record identifier",
    "data_clean.csv,date,date,YYYY-MM-DD,observation date",
    "data_clean.csv,value,double,,measured value",
    "",
  ].join("\n");
}

function genDataReadme(c) {
  const d = projDirs(c);
  return [
    "# Data", "",
    "| Folder | Contents | Editable? |",
    "|--------|----------|-----------|",
    `| \`${d.raw}/\`   | Original, downloaded data | **Never edit by hand** |`,
    `| \`${d.clean}/\` | Processed, analysis-ready data | Regenerated by scripts |`,
    "",
    "See [`data_dictionary.csv`](data_dictionary.csv) for the meaning, type, and",
    "units of every variable in the cleaned data.",
    "",
    "## Provenance", "",
    "- Source(s): _describe where the raw data came from_",
    "- Retrieved: _date / script_",
    "- License / terms of use: _note any restrictions_",
    "",
  ].join("\n");
}

/* every package the workflow needs, for runs before a lockfile exists */
function ciPackages(c) {
  const p = [...c.pkgs.map((x) => x.label), ...(c.customPkgs || []).map((x) => x.name), "here", "ggplot2"];
  if (c.targets) p.push("targets");
  if (c.targets && c.quarto) p.push("tarchetypes", "quarto");
  if (c.quarto) p.push("rmarkdown");
  if (c.testthat) p.push("testthat");
  if (c.lintr) p.push("lintr");
  p.push("sessioninfo");
  return [...new Set(p)].map((n) => (n.includes("/") ? n : `any::${n}`));
}

function genCI(c) {
  const cid = projDirs(c);
  const ciScript = stepById(c, "cl") || c.steps[0];
  const os = { ubuntu: ["ubuntu-latest"], mac: ["ubuntu-latest", "macos-latest"], all: ["ubuntu-latest", "macos-latest", "windows-latest"] }[c.ciOs];
  const rs = { release: ["release"], min: [c.rver], both: [c.rver, "release"] }[c.ciR];
  const matrix = os.length > 1 || rs.length > 1;
  const lock = c.uvr ? "uvr.lock" : c.renv ? "renv.lock" : "";
  const branches = [...new Set(["main", "master", c.branch].filter(Boolean))];
  const steps = [
    "name: pipeline", "",
    "on:",
    "  push:",
    `    branches: [${branches.join(", ")}]`,
    "  pull_request:",
    "  workflow_dispatch:",
    ...(c.ciWeekly ? ["  schedule:", '    - cron: "17 6 * * 1"'] : []), "",
    "permissions:",
    "  contents: read", "",
    "concurrency:",
    "  group: ${{ github.workflow }}-${{ github.ref }}",
    "  cancel-in-progress: true", "",
    "jobs:",
    "  run:",
    ...(matrix ? ["    strategy:", "      fail-fast: false", "      matrix:",
      `        os: [${os.join(", ")}]`, `        r: [${rs.map((v) => `"${v}"`).join(", ")}]`] : []),
    `    runs-on: ${matrix ? "${{ matrix.os }}" : os[0]}`,
    ...(os.length > 2 ? ["    defaults:", "      run:", "        shell: bash"] : []),
    "    steps:",
    "      - uses: actions/checkout@v4",
    "      - uses: r-lib/actions/setup-r@v2",
    "        with:",
    ...(matrix ? ["          r-version: ${{ matrix.r }}"] : c.ciR === "min" ? [`          r-version: "${c.rver}"`] : []),
    "          use-public-rspm: true",
  ];
  if (c.uvr) {
    steps.push(
      "      - name: Install uvr",
      "        if: hashFiles('uvr.lock') != ''",
      "        run: curl -fsSL https://raw.githubusercontent.com/nbafrank/uvr/main/install.sh | sh",
      "      - name: Sync packages",
      "        if: hashFiles('uvr.lock') != ''",
      "        run: uvr sync --frozen"
    );
  } else if (c.renv) {
    steps.push(
      "      - uses: r-lib/actions/setup-renv@v2",
      "        if: hashFiles('renv.lock') != ''"
    );
  }
  steps.push(
    `      - name: Install packages${lock ? ` (until ${lock} is committed)` : ""}`,
    ...(lock ? [`        if: hashFiles('${lock}') == ''`] : []),
    "        uses: r-lib/actions/setup-r-dependencies@v2",
    "        with:",
    "          packages: |",
    ...ciPackages(c).map((p) => `            ${p}`)
  );
  if (c.quarto) steps.push("      - uses: quarto-dev/quarto-actions/setup@v2");
  if (c.air) {
    steps.push(
      "      - uses: posit-dev/setup-air@v1",
      "      - name: Check formatting",
      `        run: air format --check ${cid.scripts}`
    );
  }
  if (c.lintr) {
    steps.push(
      "      - name: Lint",
      `        run: Rscript -e 'lintr::lint_dir("${cid.scripts}")'`
    );
  }
  if (c.testthat) {
    steps.push(
      "      - name: Test",
      "        run: Rscript -e 'testthat::test_dir(\"tests/testthat\")'"
    );
  }
  if (c.ciRun && (c.targets || ciScript)) steps.push(
    "      - name: Run pipeline",
    "        run: |",
    c.targets
      ? "          Rscript -e 'targets::tar_make()'"
      : `          Rscript -e 'source("${cid.scripts}/${ciScript.file}")'`
  );
  return steps.join("\n") + "\n";
}

function genDevcontainer(c) {
  const obj = {
    name: c.name,
    image: `ghcr.io/rocker-org/devcontainer/tidyverse:${c.rver}`,
    postCreateCommand: "Rscript -e 'if (file.exists(\"renv.lock\")) renv::restore()'",
    customizations: {
      vscode: {
        extensions: ["REditorSupport.r", "quarto.quarto"],
      },
    },
  };
  return JSON.stringify(obj, null, 2) + "\n";
}

function genGhIssueBug() {
  return [
    "name: Bug report",
    "description: Something isn't working as expected",
    "labels: [bug]",
    "body:",
    "  - type: textarea",
    "    id: what-happened",
    "    attributes:",
    "      label: What happened?",
    "      description: Also tell us what you expected to happen.",
    "    validations:",
    "      required: true",
    "  - type: textarea",
    "    id: repro",
    "    attributes:",
    "      label: Steps to reproduce",
    "      description: Which script / target failed, and with what error?",
    "  - type: input",
    "    id: r-version",
    "    attributes:",
    "      label: R version (sessionInfo())",
    "",
  ].join("\n");
}

function genGhIssueFeature() {
  return [
    "name: Feature request",
    "description: Suggest an idea for this project",
    "labels: [enhancement]",
    "body:",
    "  - type: textarea",
    "    id: problem",
    "    attributes:",
    "      label: What problem would this solve?",
    "    validations:",
    "      required: true",
    "  - type: textarea",
    "    id: proposal",
    "    attributes:",
    "      label: Proposed solution",
    "",
  ].join("\n");
}

function genGhPrTemplate() {
  return [
    "## What changed",
    "",
    "## Why",
    "",
    "## Checklist",
    "",
    "- [ ] Scripts still run in numbered order (`make all` / `tar_make()`)",
    "- [ ] `renv::snapshot()` run if packages changed",
    "- [ ] Docs / README updated if needed",
    "",
  ].join("\n");
}

function genDependabot() {
  return [
    "version: 2",
    "updates:",
    "  - package-ecosystem: \"github-actions\"",
    "    directory: \"/\"",
    "    schedule:",
    "      interval: \"monthly\"",
    "",
  ].join("\n");
}

function genContributing(c) {
  const rd = projDirs(c);
  const L = [
    `# Contributing to ${c.name}`, "",
    "Thanks for taking the time to contribute!", "",
    "## Ground rules", "",
    ...(isKept(c, "CODE_OF_CONDUCT.md")
      ? ["- Be respectful — this project follows the", "  [Contributor Covenant](CODE_OF_CONDUCT.md)."]
      : ["- Be respectful."]),
    "- Open an issue before large changes so we can discuss the approach.",
    "", "## Getting set up", "", "```r",
  ];
  if (c.renv) L.push("renv::restore()   # install the pinned package versions");
  else        L.push('# install.packages(c(...))  # see R/config.R for required packages');
  L.push("```", "", "## Workflow", "",
    `Scripts live in \`${rd.scripts}/\` and run in numbered order — keep that order intact.`,
    "Raw data is never edited by hand; regenerate cleaned data from the scripts.", "");
  if (c.lintr)    L.push("Run `make style` and `make lint` before opening a pull request.", "");
  if (c.testthat) L.push("Make sure `make test` passes before opening a pull request.", "");
  L.push("## Pull requests", "",
    "1. Fork & branch from `main`.",
    "2. Make focused commits with clear messages.",
    "3. Open a pull request describing **what** changed and **why**.", "");
  return L.join("\n");
}

function genCodeOfConduct(c) {
  const contact = c.email || "the project maintainers";
  return [
    "# Contributor Covenant Code of Conduct", "",
    "## Our Pledge", "",
    "We as members, contributors, and leaders pledge to make participation in our",
    "community a harassment-free experience for everyone, regardless of age, body",
    "size, visible or invisible disability, ethnicity, sex characteristics, gender",
    "identity and expression, level of experience, education, socio-economic status,",
    "nationality, personal appearance, race, religion, or sexual identity and",
    "orientation.", "",
    "## Our Standards", "",
    "Examples of behavior that contributes to a positive environment include being",
    "respectful, giving and gracefully accepting constructive feedback, and focusing",
    "on what is best for the community.", "",
    "## Enforcement", "",
    `Instances of abusive or otherwise unacceptable behavior may be reported to ${contact}.`,
    "All complaints will be reviewed and investigated promptly and fairly.", "",
    "This Code of Conduct is adapted from the [Contributor Covenant][cc], version 2.1.", "",
    "[cc]: https://www.contributor-covenant.org/version/2/1/code_of_conduct.html",
    "",
  ].join("\n");
}

function genZenodo(c) {
  const parts = c.author.split(/\s+/);
  const family = parts.length > 1 ? parts.pop() : c.author;
  const given  = parts.join(" ");
  const name   = given ? `${family}, ${given}` : c.author;
  const licMap = { "MIT": "MIT", "Apache-2.0": "Apache-2.0", "GPL-3.0": "GPL-3.0-only", "CC-BY-4.0": "CC-BY-4.0" };
  const creator = { name };
  if (c.orcid) creator.orcid = c.orcid;
  const obj = {
    title: c.name,
    description: c.desc || "A reproducible R research project.",
    upload_type: "software",
    creators: [creator],
  };
  if (c.license !== "none" && licMap[c.license]) obj.license = licMap[c.license];
  return JSON.stringify(obj, null, 2) + "\n";
}

/* ── assemble the file map ───────────────────────────────────────────── */
/* every file the settings ask for, before edits and with left-out files */
function generateFiles(c) {
  const f = {};
  const fd = projDirs(c);
  const scripts = { dl: genDownloadScript, cl: genCleanScript, mod: genModelScript, viz: genVizScript };
  f[`${c.slug}.Rproj`] = genRproj(c);
  f["R/config.R"] = genConfig(c);
  c.steps.forEach((s) => { f[`${fd.scripts}/${s.file}`] = (scripts[s.id] || genCustomScript)(c, s); });
  if (c.quarto) f[`${fd.scripts}/${reportFile(c)}`] = genQmd(c);
  // keep empty dirs in the zip
  f[`${fd.data}/${fd.raw}/.gitkeep`] = "";
  f[`${fd.data}/${fd.clean}/.gitkeep`] = "";
  f[`${fd.outputs}/${fd.figures}/.gitkeep`] = "";
  f[`${fd.outputs}/${fd.tables}/.gitkeep`] = "";

  if (c.customFolders) {
    c.customFolders.forEach((p) => { f[`${p}/.gitkeep`] = ""; });
  }

  const lic = genLicense(c);
  if (lic) f["LICENSE"] = lic;
  if (useMake(c)) f["Makefile"] = genMakefile(c);
  if (useRunR(c)) f["run.R"] = genRunR(c);
  if (c.uvr) f["uvr/README.md"] = genUvrReadme(c);
  if (c.renv) f["renv/README.md"] = genRenvReadme(c);
  if (c.rprofile) { f[".Rprofile"] = genRprofile(c); f[".Renviron"] = genRenviron(c); }
  if (c.docker) f["Dockerfile"] = genDockerfile(c);
  if (c.testthat) {
    f["tests/testthat.R"] = genTestthatRunner();
    f["tests/testthat/test-clean.R"] = genTestthatTest(c);
  }
  if (c.lintr) f[".lintr"] = genLintr(c);
  if (c.air) f["air.toml"] = genAirToml(c);
  if (c.lintr || c.air) f[".editorconfig"] = genEditorconfig(c);
  if (c.precommit) f[".pre-commit-config.yaml"] = genPrecommit(c);
  if (c.citation) f["CITATION.cff"] = genCitation(c);
  if (c.datadict) {
    f[`${fd.data}/data_dictionary.csv`] = genDataDictCsv();
    f[`${fd.data}/README.md`] = genDataReadme(c);
  }
  if (c.contributing) {
    f["CONTRIBUTING.md"] = genContributing(c);
    f["CODE_OF_CONDUCT.md"] = genCodeOfConduct(c);
  }
  if (c.zenodo) f[".zenodo.json"] = genZenodo(c);
  if (c.github) {
    f[".gitignore"] = genGitignore(c);
    f[".github/workflows/ci.yml"] = genCI(c);
  }
  if (c.targets) {
    f["_targets.R"] = genTargetsFile(c);
    f["R/functions.R"] = genTargetsFunctions(c);
  }
  if (c.devcontainer) f[".devcontainer/devcontainer.json"] = genDevcontainer(c);
  if (c.ghTemplates) {
    f[".github/ISSUE_TEMPLATE/bug_report.yml"] = genGhIssueBug();
    f[".github/ISSUE_TEMPLATE/feature_request.yml"] = genGhIssueFeature();
    f[".github/PULL_REQUEST_TEMPLATE.md"] = genGhPrTemplate();
    f[".github/dependabot.yml"] = genDependabot();
  }
  f["README.md"] = ""; // listed in its own tree
  f["README.md"] = genReadme(c, Object.keys(f).filter((p) => isKept(c, fileKey(c, p))));
  return f;
}

/* the files that go in the zip or the repository */
function buildFiles(c) {
  return Object.fromEntries(Object.entries(generateFiles(c))
    .map(([path, text]) => [path, fileKey(c, path), text])
    .filter(([, key]) => isKept(c, key))
    .map(([path, key, text]) => [path, c.edits[key] ?? text]));
}

/* ── zip + download ──────────────────────────────────────────────────── */
async function saveZip(c) {
  const zip = new JSZip();
  const root = zip.folder(c.slug);
  Object.entries(buildFiles(c)).forEach(([path, content]) => root.file(path, content));
  const blob = await zip.generateAsync({ type: "blob", compression: "DEFLATE" });
  saveAs(blob, `${c.slug}.zip`);
}

async function downloadZip() {
  const c = readConfig();
  if (!checkForm(c)) return;
  const btn = $("#downloadBtn");
  btn.disabled = true;
  try {
    await saveZip(c);
  } catch (e) {
    showError("Could not build the zip: " + e.message);
  } finally {
    btn.disabled = false;
  }
}

function showError(msg) { $("#formError").textContent = msg; }

/* marks the first missing field, opens its section and focuses it */
function checkForm(c) {
  const problems = [
    [!c.name, "#projName", "Enter a project name."],
    [!c.author, "#author", "Enter an author name."],
    [c.pkgs.length === 0, "#pkgGrid input", "Select at least one package."],
    [c.steps.length === 0, "#stepList input", "Turn on at least one pipeline step."],
  ].filter(([bad]) => bad);
  ["#projName", "#author"].forEach((id) => $(id).removeAttribute("aria-invalid"));
  showError("");
  if (!problems.length) return true;
  const [, sel, msg] = problems[0];
  const el = $(sel);
  el.closest("details").open = true;
  if (el.type === "text") el.setAttribute("aria-invalid", "true");
  el.focus();
  showError(msg);
  return false;
}

/* ── syntax colouring ────────────────────────────────────────────────── */
const STR = `"(?:[^"\\\\\\n]|\\\\.)*"|'(?:[^'\\\\\\n]|\\\\.)*'`;
const GRAMMARS = {
  r: new RegExp(`(?<com>#.*)|(?<str>${STR})|(?<key>\\b(?:function|if|else|for|in|while|repeat|return|library|TRUE|FALSE|NULL|NA)\\b|<-|\\|>)|(?<fn>[\\w.]+(?=\\())|(?<num>\\b\\d+(?:\\.\\d+)?\\b)`, "g"),
  md: /(?<head>^#{1,6} .*)|(?<com>^>.*|^```.*)|(?<str>`[^`\n]+`)|(?<fn>\]\([^)\n]+\))|(?<key>\*\*[^*\n]+\*\*)/gm,
  yaml: new RegExp(`(?<com>(?:^|(?<=\\s))#.*)|(?<fn>^[ \\t-]*[\\w.-]+(?=:(?:\\s|$)))|(?<str>${STR})|(?<key>\\b(?:true|false|null)\\b)`, "gm"),
  json: new RegExp(`(?<fn>"[^"\\n]*"(?=:))|(?<str>${STR})|(?<num>\\b\\d+\\b)|(?<key>\\b(?:true|false|null)\\b)`, "g"),
  make: /(?<com>^#.*)|(?<head>^[.\w]+(?=:))|(?<str>"[^"\n]*")/gm,
  sh: new RegExp(`(?<com>(?:^|(?<=\\s))#.*)|(?<str>${STR})|(?<key>^[A-Z]+\\b)`, "gm"),
};

function grammarFor(path) {
  const base = path.split("/").pop();
  if (/\.R$|^\.Rprofile$|^\.lintr$/.test(base)) return GRAMMARS.r;
  if (/\.q?md$/.test(base)) return GRAMMARS.md;
  if (/\.(ya?ml|cff|Rproj)$/.test(base)) return GRAMMARS.yaml;
  if (/\.json$/.test(base)) return GRAMMARS.json;
  if (base === "Makefile") return GRAMMARS.make;
  if (/^(Dockerfile|\.gitignore|\.Renviron|\.editorconfig)$|\.toml$/.test(base)) return GRAMMARS.sh;
  return null;
}

/* every token stays on one line, so splitting the result on \n is safe */
function highlight(text, path) {
  const re = grammarFor(path);
  let html = "", at = 0;
  if (re) {
    for (const m of text.matchAll(re)) {
      if (!m[0]) continue;
      const kind = Object.keys(m.groups).find((k) => m.groups[k] !== undefined);
      html += escHtml(text.slice(at, m.index)) + `<span class="t-${kind}">${escHtml(m[0])}</span>`;
      at = m.index + m[0].length;
    }
  }
  html += escHtml(text.slice(at));
  return html.replace(/\n$/, "").split("\n").map((l) => `<span class="ln">${l}\n</span>`).join("");
}

/* ── live preview ────────────────────────────────────────────────────── */
const view = { files: {}, keys: {}, selected: "R/config.R", closed: new Set(), editing: false };

const byName = (a, b) => a.localeCompare(b);
const isKeep = (p) => p.endsWith(".gitkeep");

function renderTree(added) {
  const root = { dirs: {}, files: [] };
  Object.keys(view.files).forEach((path) => {
    const parts = path.split("/"), file = parts.pop();
    let node = root;
    parts.forEach((d) => (node = node.dirs[d] ??= { dirs: {}, files: [] }));
    if (file !== ".gitkeep") node.files.push(file);
  });
  const draw = (node, prefix) => {
    const dirs = Object.keys(node.dirs).sort(byName).map((d) => {
      const path = `${prefix}${d}`;
      const open = view.closed.has(path) ? "" : " open";
      return `<details data-dir="${escHtml(path)}"${open}><summary>${escHtml(d)}</summary><div>${draw(node.dirs[d], path + "/")}</div></details>`;
    });
    const files = node.files.sort(byName).map((f) => {
      const path = prefix + f;
      return `<button type="button" data-path="${escHtml(path)}"${path === view.selected ? ' aria-current="true"' : ""}` +
        ` class="${added.includes(path) ? "is-new " : ""}${skipped.includes(view.keys[path]) ? "is-out" : ""}">${escHtml(f)}` +
        `${view.keys[path] in edits ? '<span class="tag">edited</span>' : ""}</button>`;
    });
    return dirs.concat(files).join("") || '<span class="none">empty</span>';
  };
  const tree = $("#fileTree"), top = tree.scrollTop;
  tree.innerHTML = draw(root, "");
  tree.scrollTop = top;
}

function renderFile() {
  const key = view.keys[view.selected], out = skipped.includes(key), edited = key in edits;
  const text = edits[key] ?? view.files[view.selected] ?? "";
  if (out) view.editing = false;
  $("#filePath").textContent = view.selected;
  const pre = $("#fileView"), box = $("#fileEdit");
  pre.hidden = view.editing;
  box.hidden = !view.editing;
  if (view.editing) {
    if (box.value !== text) box.value = text;
  } else {
    pre.innerHTML = highlight(text, view.selected);
    // a tab stop only when there is something to scroll with the keyboard
    pre.tabIndex = pre.scrollHeight > pre.clientHeight || pre.scrollWidth > pre.clientWidth ? 0 : -1;
  }
  pre.classList.toggle("is-out", out);
  $("#editBtn").hidden = out;
  $("#editBtn").textContent = view.editing ? "Done" : "Edit";
  $("#skipBtn").hidden = isRequired(key) && !out;
  $("#skipBtn").textContent = out ? "Put back" : "Leave out";
  $("#fileNote").hidden = !out && !edited;
  $("#fileNoteText").textContent = out
    ? "Left out of the download and the repository."
    : "Edited by hand. Settings no longer change this file.";
  $("#revertBtn").hidden = out || !edited;
}

function renderCount() {
  const keys = Object.entries(view.keys).filter(([p]) => !isKeep(p)).map(([, k]) => k);
  const out = keys.filter((k) => skipped.includes(k)).length;
  const changed = keys.filter((k) => k in edits && !skipped.includes(k)).length;
  $("#fileCount").textContent = [`${keys.length - out} files`, changed && `${changed} edited`, out && `${out} left out`]
    .filter(Boolean).join(", ");
}

function saveEdit(text) {
  const key = view.keys[view.selected], had = key in edits;
  if (text === view.files[view.selected]) delete edits[key];
  else edits[key] = text;
  if (had !== key in edits) { renderTree([]); renderFile(); }
  renderCount();
  recordHistory(`edit:${key}`);
  saveState(getFormState());
  document.dispatchEvent(new Event("setup-change"));
}

/* `reveal`: open the first file that this change added. `tag` groups typing in
 * one field into one undo step. */
function refreshPreview({ reveal = false, tag = "" } = {}) {
  const c = readConfig();
  const known = new Set(Object.values(view.keys)), oldKey = view.keys[view.selected];
  view.files = generateFiles(c);
  view.keys = Object.fromEntries(Object.keys(view.files).map((p) => [p, fileKey(c, p)]));
  const paths = Object.keys(view.files);
  const added = known.size ? paths.filter((p) => !isKeep(p) && !known.has(view.keys[p])) : [];

  const old = view.selected;
  if (reveal && added.length) view.selected = added[0];
  else view.selected = paths.find((p) => view.keys[p] === oldKey) || "R/config.R";
  if (view.keys[view.selected] !== oldKey) view.editing = false;
  renderTree(added);
  renderFile();
  if (reveal && added.length) {
    const tree = $("#fileTree"), row = $(".is-new", tree);
    if (row) tree.scrollTop += row.getBoundingClientRect().top - tree.getBoundingClientRect().top - tree.clientHeight / 2;
  }
  if (view.selected !== old) $("#fileView").scrollTop = 0;

  $("#slugEcho").textContent = c.slug;
  renderCount();

  // parts of the form that depend on other choices
  const shown = { crsFs: c.spatial, reportFields: c.quarto, htmlFields: c.quarto && ["html", "both"].includes(c.quartoFmt),
    ciFields: c.github, dockerFields: c.docker, styleFields: c.lintr || c.air, nameStyleField: c.lintr };
  Object.entries(shown).forEach(([id, on]) => { $(`#${id}`).hidden = !on; });
  Object.values(TOGGLES).flat().filter((t) => t.needs).forEach((t) => {
    $(`#${t.id}`).closest(".opt").hidden = !$(`#${t.needs}`).checked;
  });
  const on = [...c.steps];
  $$("#stepList .step-row").forEach((row) => {
    const step = on.find((s) => s.id === row.dataset.step);
    $(".st-num", row).textContent = step ? numPrefix(on.indexOf(step) + 1, c.numbering) : "off";
  });

  renderSummaries(c);
  renderSteps(c);
  drawRidges(Number(c.seed) || 0);
  recordHistory(tag);
  saveState(getFormState());
  document.dispatchEvent(new Event("setup-change"));
}

/* ── undo and redo ───────────────────────────────────────────────────── */
const past = { states: [], at: -1, tag: "", time: 0 };

function renderHistory() {
  $("#undoBtn").disabled = past.at <= 0;
  $("#redoBtn").disabled = past.at >= past.states.length - 1;
}

function recordHistory(tag = "") {
  const state = JSON.stringify(getFormState());
  if (state === past.states[past.at]) return;
  const typing = tag && tag === past.tag && Date.now() - past.time < 1000 && past.at > 0;
  past.states.length = past.at + 1;
  if (typing) past.states[past.at] = state;
  else past.states.push(state);
  if (past.states.length > 100) past.states.shift();
  past.at = past.states.length - 1;
  past.tag = tag;
  past.time = Date.now();
  renderHistory();
}

/* called when another saved project opens, so undo can't put one project's setup in another */
function clearHistory() {
  Object.assign(past, { states: [], at: -1, tag: "" });
  renderHistory();
}

function travel(by) {
  const state = past.states[past.at + by];
  if (!state) return;
  past.at += by;
  past.tag = "";
  applyFormState(JSON.parse(state));
  markPreset(null);
  showError("");
  refreshPreview();
  renderHistory();
}

/* ── finding a setting ───────────────────────────────────────────────── */
const UNITS = ".opt, .field, .pkg, [data-find]";
let openBefore = null;

function filterSettings() {
  const query = $("#findSetting").value.trim().toLowerCase();
  const secs = $$("#cfgForm .sec");
  if (query && !openBefore) openBefore = secs.map((s) => s.open);
  let hits = 0;
  secs.forEach((sec, i) => {
    const all = $("h3", sec).textContent.toLowerCase().includes(query);
    const units = $$(UNITS, sec).filter((u) => !u.parentElement.closest("[data-find]"));
    let any = all;
    units.forEach((u) => {
      const text = `${u.textContent} ${u.title} ${u.dataset.find || ""}`.toLowerCase();
      const hit = all || text.includes(query);
      u.classList.toggle("miss", !hit);
      if (hit && !u.closest("[hidden]")) any = true;
    });
    $$(".pkg-group", sec).forEach((g) => g.classList.toggle("miss", !$(".pkg:not(.miss, [hidden])", g)));
    sec.classList.toggle("miss", !any);
    if (any) hits++;
    if (query) sec.open = any;
    else if (openBefore) sec.open = openBefore[i];
  });
  if (!query) openBefore = null;
  $("#cfgForm").classList.toggle("finding", !!query);
  $("#findNone").hidden = hits > 0;
  // the form got shorter, so a scrolled page could end up below the results
  const form = $("#cfgForm");
  if (query && form.getBoundingClientRect().top < 0) form.scrollIntoView({ behavior: "instant" });
}

function renderSummaries(c) {
  const on = (group) => TOGGLES[group]
    .filter((t) => $(`#${t.id}`).checked && !t.needs && !(t.id === "useRenv" && c.uvr))
    .map((t) => t.label);
  const extra = c.customVars.length + c.customFolders.length;
  const text = {
    project: c.name ? c.slug : "Needs a name",
    packages: `${c.pkgs.length + c.customPkgs.length} selected`,
    pipeline: [`${c.steps.length} step${c.steps.length === 1 ? "" : "s"}`, useMake(c) && "Makefile", useRunR(c) && "run.R", c.targets && "targets"].filter(Boolean).join(", "),
    folders: [c.dirs.data, c.dirs.scripts, c.dirs.outputs].join(", "),
    report: [c.quarto ? "Quarto" : "No report", `${c.fig.ext.toUpperCase()} ${c.fig.width} × ${c.fig.height} in`].join(", "),
    env: [`R ${c.rver}`, ...on("env")].join(", "),
    github: on("github").join(", ") || "Off",
    quality: on("quality").join(", ") || "Off",
    sharing: [c.license === "none" ? "No license" : c.license, ...on("sharing")].join(", "),
    custom: extra ? `${extra} added` : "None",
  };
  Object.entries(text).forEach(([k, v]) => ($(`#sum-${k}`).textContent = v));
}

function renderSteps(c) {
  const d = projDirs(c);
  const about = {
    dl: `Raw data goes to ${d.data}/${d.raw} and is never edited by hand.`,
    cl: `Tidy data goes to ${d.data}/${d.clean}.`,
    mod: `Results go to ${d.outputs}/${d.tables}.`,
    viz: `Figures go to ${d.outputs}/${d.figures}.`,
  };
  const list = c.steps.map((s) => [s.title, s.file, about[s.id] || "A step you added."]);
  if (c.quarto) list.push(["Report", reportFile(c), "A Quarto document collects the results."]);
  $("#steps").innerHTML = list
    .map(([t, f, p]) => `<li><b>${escHtml(t)}</b><code>${escHtml(f)}</code><p>${escHtml(p)}</p></li>`).join("");
}

/* header art: a ridgeline plot drawn from the project's random seed */
let ridgeSeed = null;
function drawRidges(seed) {
  if (seed === ridgeSeed) return;
  ridgeSeed = seed;
  let a = seed >>> 0;
  const rnd = () => { // mulberry32
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const fills = ["#2f74c4", "#3f86d4", "#579ae0", "#72aeea", "#8fc1f1", "#ffd23f", "#aed3f6", "#cbe3fa", "#e4f1fd"];
  $("#ridges").innerHTML = fills.map((fill, i) => {
    const base = 150 + i * 24;
    const bumps = [0, 1, 2].map(() => [120 + rnd() * 400, 22 + rnd() * 48, 18 + rnd() * 52]);
    let d = `M0 ${base + 40}`;
    for (let x = 0; x <= 640; x += 8) {
      const y = bumps.reduce((sum, [m, sd, h]) => sum + h * Math.exp(-((x - m) ** 2) / (2 * sd * sd)), 0);
      d += `L${x} ${(base - y).toFixed(1)}`;
    }
    return `<path fill="${fill}" d="${d}L640 ${base + 40}Z"/>`;
  }).join("");
}

/* ── form rendering ──────────────────────────────────────────────────── */
function renderToggles() {
  $$("[data-toggles]").forEach((box) => {
    box.innerHTML = TOGGLES[box.dataset.toggles].map((t) =>
      `<label class="opt${t.needs ? " child" : ""}"><span><b>${t.label}</b><small>${t.hint}</small></span>` +
      `<input id="${t.id}" type="checkbox"${t.on ? " checked" : ""} /></label>`).join("");
  });
}

function renderPackages() {
  const groups = [...new Set(PACKAGES.map((p) => p.group))];
  $("#pkgGrid").innerHTML = groups.map((g) =>
    `<div class="pkg-group"><p>${g}</p>` + PACKAGES.filter((p) => p.group === g).map((p) =>
      `<label class="pkg" title="${escHtml(p.comment)}"><input type="checkbox" value="${p.id}"${p.core ? " checked" : ""} /><code>${p.label}</code></label>`).join("") +
    "</div>").join("");
}

function syncSpatialPackages({ keep = false } = {}) {
  const on = $("#spatial").checked;
  PACKAGES.filter((p) => p.spatial).forEach((p) => {
    const input = $(`#pkgGrid input[value="${p.id}"]`);
    if (!keep || !on) input.checked = on && !!p.core;
    input.closest(".pkg").hidden = !on;
    input.closest(".pkg-group").hidden = !on;
  });
}

const markPreset = (name) =>
  $$(".preset").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.preset === name)));

function applyPreset(name) {
  const p = PRESETS[name];
  if (!p) return;
  $("#spatial").checked = p.spatial;
  $("#runner").value = p.runner;
  $("#numbering").value = p.numbering;
  Object.entries(p.flags).forEach(([id, val]) => { $(`#${id}`).checked = val; });
  $$("#pkgGrid input").forEach((input) => { input.checked = p.pkgs.includes(input.value); });
  syncSpatialPackages({ keep: true });
  markPreset(name);
  refreshPreview();
}

function resetForm() {
  $("#cfgForm").reset();
  syncSpatialPackages();
  markPreset(null);
  ["#customVarList", "#customFolderList", "#customPkgList"].forEach((id) => { $(id).innerHTML = ""; });
  steps = defaultSteps();
  renderStepRows();
  edits = {};
  skipped = [];
  showError("");
  project = null;
}

/* ── small UI pieces ─────────────────────────────────────────────────── */
function flash(btn, text) {
  if (btn.dataset.busy) return;
  const old = btn.innerHTML;
  btn.dataset.busy = "1";
  btn.innerHTML = `${CHECK_SVG}${text}`;
  setTimeout(() => { btn.innerHTML = old; delete btn.dataset.busy; }, 1400);
}

async function copyText(text, btn) {
  try {
    await navigator.clipboard.writeText(text);
    flash(btn, "Copied");
  } catch {
    showError("The browser blocked the clipboard. Select the text and copy it by hand.");
  }
}

function initTheme() {
  const root = document.documentElement, btn = $("#themeToggle");
  const sync = () => btn.setAttribute("aria-label", `Switch to ${root.dataset.theme === "light" ? "dark" : "light"} theme`);
  sync();
  btn.addEventListener("click", () => {
    root.dataset.theme = root.dataset.theme === "light" ? "dark" : "light";
    try { localStorage.setItem("rps-theme", root.dataset.theme); } catch { /* storage unavailable */ }
    sync();
  });
}

function initPreview() {
  const tree = $("#fileTree");
  tree.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-path]");
    if (!btn) return;
    view.selected = btn.dataset.path;
    $$("button[aria-current]", tree).forEach((b) => b.removeAttribute("aria-current"));
    btn.setAttribute("aria-current", "true");
    view.editing = false;
    renderFile();
    $("#fileView").scrollTop = 0;
  });
  // toggle events don't bubble, so listen in the capture phase
  tree.addEventListener("toggle", (e) => {
    const dir = e.target.dataset.dir;
    if (dir) view.closed[e.target.open ? "delete" : "add"](dir);
  }, true);
  $("#copyBtn").addEventListener("click", (e) => copyText(edits[view.keys[view.selected]] ?? view.files[view.selected], e.currentTarget));
  $("#wrapBtn").addEventListener("click", (e) => {
    const on = $("#fileView").classList.toggle("wrap");
    $("#fileEdit").classList.toggle("wrap", on);
    e.currentTarget.setAttribute("aria-pressed", String(on));
  });
  $("#editBtn").addEventListener("click", () => {
    view.editing = !view.editing;
    renderFile();
    if (!view.editing) return;
    const box = $("#fileEdit");
    box.setSelectionRange(0, 0);
    box.scrollTop = 0;
    box.focus();
  });
  $("#fileEdit").addEventListener("input", (e) => saveEdit(e.target.value));
  $("#revertBtn").addEventListener("click", () => {
    delete edits[view.keys[view.selected]];
    refreshPreview();
  });
  $("#skipBtn").addEventListener("click", () => {
    const key = view.keys[view.selected];
    skipped = skipped.includes(key) ? skipped.filter((k) => k !== key) : [...skipped, key];
    refreshPreview(); // the README tree lists only the files that are kept
  });
}

function initSteps() {
  const list = $("#stepList");
  const at = (e) => {
    const id = e.target.closest(".step-row")?.dataset.step;
    return [steps.findIndex((s) => s.id === id), id];
  };
  // runs before the form's own input handler, which refreshes the preview
  list.addEventListener("input", (e) => {
    const [i] = at(e);
    if (e.target.matches(".st-name")) steps[i].name = e.target.value;
    else {
      steps[i].on = e.target.checked;
      e.target.closest(".step-row").classList.toggle("off", !e.target.checked);
    }
  });
  list.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-move], [data-remove]");
    if (!btn) return;
    const [i, id] = at(e);
    const [step] = steps.splice(i, 1);
    if ("remove" in btn.dataset) {
      renderStepRows("#addStepBtn");
    } else {
      steps.splice(i + Number(btn.dataset.move), 0, step);
      renderStepRows();
      const row = $(`[data-step="${id}"]`, list);
      ($(`[data-move="${btn.dataset.move}"]:not(:disabled)`, row) || $("[data-move]:not(:disabled)", row)).focus();
    }
    refreshPreview();
  });
  $("#addStepBtn").addEventListener("click", () => {
    let n = 1;
    while (steps.some((s) => s.id === `x${n}`)) n++;
    steps.push({ id: `x${n}`, name: "", on: true });
    renderStepRows(`[data-step="x${n}"] .st-name`);
    refreshPreview();
  });
}

function initTools() {
  $("#undoBtn").addEventListener("click", () => travel(-1));
  $("#redoBtn").addEventListener("click", () => travel(1));
  document.addEventListener("keydown", (e) => {
    // text fields keep the browser's own undo
    if (!(e.ctrlKey || e.metaKey) || e.altKey || $("#builder").hidden || $("dialog[open]") ||
      e.target.closest("textarea, input:not([type=checkbox])")) return;
    const key = e.key.toLowerCase();
    if (key !== "z" && key !== "y") return;
    e.preventDefault();
    travel(key === "y" || e.shiftKey ? 1 : -1);
  });

  const menu = $("#moreMenu");
  document.addEventListener("click", (e) => {
    if (menu.open && (!menu.contains(e.target) || e.target.closest("button"))) menu.open = false;
  });
  menu.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    menu.open = false;
    $("summary", menu).focus();
  });
  $("#expandBtn").addEventListener("click", () => $$("#cfgForm .sec").forEach((s) => { s.open = true; }));
  $("#collapseBtn").addEventListener("click", () => $$("#cfgForm .sec").forEach((s) => { s.open = false; }));

  const find = $("#findSetting");
  find.addEventListener("input", filterSettings);
  find.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { find.value = ""; filterSettings(); }
  });
}

function initPersistence() {
  $("#shareLinkBtn").addEventListener("click", (e) =>
    copyText(`${location.origin}${location.pathname}#cfg=${encodeStateForUrl(getFormState())}`, e.currentTarget));

  $("#exportCfgBtn").addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(getFormState(), null, 2)], { type: "application/json" });
    saveAs(blob, `${readConfig().slug}.config.json`);
  });

  $("#importCfgBtn").addEventListener("click", () => $("#importCfgFile").click());
  $("#importCfgFile").addEventListener("change", async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      applyFormState(JSON.parse(await file.text()));
      project = null;
      markPreset(null);
      showError("");
      refreshPreview();
    } catch {
      showError("Could not read that file. Use a JSON file exported from this page.");
    }
    e.target.value = "";
  });
}

/* ── boot ────────────────────────────────────────────────────────────── */
document.addEventListener("DOMContentLoaded", () => {
  renderToggles();
  renderPackages();
  initTheme();
  initPreview();
  initPersistence();
  initSteps();
  initTools();
  renderStepRows();

  // restore a previous setup: a share link wins over the autosave
  const hashMatch = location.hash.match(/cfg=([^&]+)/);
  const shared = hashMatch && decodeStateFromUrl(hashMatch[1]);
  const restored = shared || loadSavedState();
  if (restored) applyFormState(restored);
  if (!shared) project = restored?.project ?? null;
  if (hashMatch) history.replaceState(null, "", location.pathname); // later edits live in the autosave

  const form = $("#cfgForm");
  form.addEventListener("submit", (e) => e.preventDefault());
  form.addEventListener("input", (e) => {
    const el = e.target;
    if (el.id === "importCfgFile" || el.id === "findSetting") return;
    if (el.value) el.removeAttribute("aria-invalid");
    if (el.id === "spatial") syncSpatialPackages();
    if (el.id === "useRenv" && el.checked) $("#useUvr").checked = false;
    if (el.id === "useUvr" && el.checked) $("#useRenv").checked = false;
    const isOption = !!el.closest(".opt, .pkg") || ["runner", "numbering"].includes(el.id);
    const isText = el.matches("input:not([type=checkbox])");
    if (isOption) markPreset(null);
    showError("");
    refreshPreview({ reveal: isOption, tag: isText ? el.id || el.closest("[data-step]")?.dataset.step || "row" : "" });
  });
  $("#downloadBtn").addEventListener("click", downloadZip);
  $("#resetBtn").addEventListener("click", () => {
    if (!confirm("Clear this setup and start over?")) return;
    resetForm();
    refreshPreview();
  });
  $$(".preset").forEach((b) => b.addEventListener("click", () => applyPreset(b.dataset.preset)));
  [["#addVarBtn", addVarRow, "#customVarList"], ["#addFolderBtn", addFolderRow, "#customFolderList"],
   ["#addPkgBtn", addPkgRow, "#customPkgList"]].forEach(([btn, add, list]) =>
    $(btn).addEventListener("click", () => { add(); $(`${list} .custom-row:last-child input`).focus(); }));

  refreshPreview();
});
