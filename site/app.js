/* =============================================================================
 *  R Project Scaffolder — client-side project generator
 *  Mirrors the output of setup.R, parameterized by the form. Builds a zip
 *  entirely in the browser (JSZip). github.js handles the optional push.
 * ========================================================================== */

"use strict";

/* ── icons ───────────────────────────────────────────────────────────────
 * Lucide icons, drawn from the <symbol> list at the top of index.html.
 * ----------------------------------------------------------------------- */
const icon = (name, cls = "") => `<svg class="ic ${cls}" aria-hidden="true"><use href="#i-${name}"/></svg>`;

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

/* catalogue packages that are installed without library() */
let installOnly = new Set();

/* ── on/off options ──────────────────────────────────────────────────────
 * Rendered into [data-toggles="<group>"]. `id` is also the saved-state key.
 * ----------------------------------------------------------------------- */
const TOGGLES = {
  type: [
    { id: "spatial", label: "Spatial project", hint: "Adds sf, terra, leaflet and CRS settings", on: true },
  ],
  load: [
    { id: "quietLibs", adv: true, label: "Hide startup messages", hint: "Loads packages without their console output" },
    { id: "pkgComments", adv: true, label: "Package comments", hint: "Says what each package is for in R/config.R", on: true },
  ],
  pipeline: [
    { id: "useTargets", label: "targets", hint: "Reruns only the steps whose inputs changed" },
    { id: "tarLean", adv: true, label: "Free memory between targets", hint: "Unloads each result after use. Slower, for large data", needs: "useTargets" },
    { id: "useSessionInfo", adv: true, label: "Session log", hint: "Writes sessionInfo() on every run" },
  ],
  report: [
    { id: "useQuarto", label: "Quarto report", hint: "A report document as the last step", on: true },
    { id: "qToc", label: "Table of contents", hint: "Lists the headings at the start", on: true, needs: "useQuarto" },
    { id: "qNumber", adv: true, label: "Numbered headings", hint: "1, 1.1, 1.2 and so on", needs: "useQuarto" },
    { id: "qEcho", label: "Show code", hint: "Prints each chunk's code in the report", needs: "useQuarto" },
    { id: "qDark", adv: true, label: "Dark mode switch", hint: "HTML only. Readers can change to a dark theme", needs: "useQuarto" },
    { id: "qFold", adv: true, label: "Fold code", hint: "HTML only. Readers click to open it", on: true, needs: "useQuarto" },
    { id: "qWarn", adv: true, label: "Show warnings", hint: "Prints R warnings and messages in the report", needs: "useQuarto" },
    { id: "qTools", adv: true, label: "Code menu", hint: "HTML only. Readers can show, hide or copy all the code", needs: "useQuarto" },
    { id: "qCache", adv: true, label: "Cache chunks", hint: "Reruns a chunk only when its code changes, not when its data does", needs: "useQuarto" },
    { id: "qBib", label: "References", hint: "Adds references.bib and a bibliography", needs: "useQuarto" },
    { id: "qEmbed", adv: true, label: "Single HTML file", hint: "Images and styles go inside the file, so you can email it", needs: "useQuarto" },
  ],
  env: [
    { id: "useRenv", label: "renv", hint: "Pins R package versions", on: true },
    { id: "useUvr", label: "uvr", hint: "Fast package manager, replaces renv" },
    { id: "useRprofile", label: ".Rprofile and .Renviron", hint: "Session defaults and a secrets template", on: true },
    { id: "noSci", adv: true, label: "Write numbers in full", hint: "100000 and not 1e+05", on: true, needs: "useRprofile" },
    { id: "useDocker", label: "Dockerfile", hint: "Pins the operating system and R version" },
  ],
  github: [
    { id: "useGithub", label: "Git and CI", hint: ".gitignore and a GitHub Actions workflow", on: true },
    { id: "ciRun", label: "Run the pipeline in CI", hint: "Off keeps the install, lint and test steps", on: true, needs: "useGithub" },
    { id: "ciPR", adv: true, label: "Check pull requests", hint: "Off runs CI on pushes only", on: true, needs: "useGithub" },
    { id: "ciSkipDocs", adv: true, label: "Skip text-only changes", hint: "No run when a commit changes only Markdown files", needs: "useGithub" },
    { id: "ciCancel", adv: true, label: "Cancel outdated runs", hint: "A new push stops the run before it", on: true, needs: "useGithub" },
    { id: "ciWeekly", label: "Scheduled run", hint: "Catches packages that break between commits", needs: "useGithub" },
    { id: "ciArtifacts", adv: true, label: "Keep CI outputs", hint: "Attaches figures and tables to each run", needs: "ciRun" },
    { id: "ciPages", label: "Publish the report", hint: "Puts the HTML report on GitHub Pages", needs: "useGithub" },
    { id: "ignoreRaw", label: "Keep raw data out of Git", hint: "For large or private data", needs: "useGithub" },
    { id: "ignoreOutputs", adv: true, label: "Keep outputs out of Git", hint: "Figures and tables are rebuilt by the scripts", needs: "useGithub" },
    { id: "useLfs", adv: true, label: "Git LFS", hint: "Stores large files outside the Git history" },
    { id: "useDevcontainer", label: "Codespaces", hint: "Dev container for Codespaces and VS Code" },
    { id: "useGhTemplates", adv: true, label: "Issue and PR templates", hint: "Also turns on Dependabot for Actions" },
    { id: "useContributing", label: "Community files", hint: "CONTRIBUTING and a code of conduct" },
  ],
  quality: [
    { id: "useTestthat", label: "testthat", hint: "A tests/ folder with a first test" },
    { id: "useLintr", label: "lintr", hint: ".lintr and .editorconfig" },
    { id: "ciLint", adv: true, label: "Lint problems fail CI", hint: "Off only lists them in the log", needs: "useLintr", also: "useGithub" },
    { id: "useAir", label: "air", hint: "Formatter settings and a CI format check" },
    { id: "useAirPersistentLineBreaks", adv: true, label: "Keep manual line breaks", hint: "air leaves your own line breaks alone", on: true, needs: "useAir" },
    { id: "usePrecommit", adv: true, label: "pre-commit", hint: "Checks on every commit" },
  ],
  readme: [
    { id: "rdBadges", label: "Badges", hint: "R version, CI, license and tools", on: true },
    { id: "rdTree", label: "Project structure", hint: "A folder tree with notes", on: true },
    { id: "rdRun", label: "How to run it", hint: "Commands for each way to run the pipeline", on: true },
    { id: "rdReqs", label: "Requirements", hint: "What to install first", on: true },
  ],
  sharing: [
    { id: "useDescription", label: "DESCRIPTION", hint: "Lists the packages, so pak and renv can install them" },
    { id: "useCitation", label: "CITATION.cff", hint: "Gives the repository a citation button on GitHub" },
    { id: "useZenodo", adv: true, label: "Zenodo metadata", hint: "For archiving releases with a DOI" },
    { id: "useDataDict", label: "Data dictionary", hint: "A variable table and a README for the data folder" },
  ],
};

/* an option is hidden unless the one it needs is on, and so on up */
const isMet = (t) => !t.needs || ((!t.also || $(`#${t.also}`).checked) && $(`#${t.needs}`).checked && isMet(Object.values(TOGGLES).flat().find((x) => x.id === t.needs)));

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
const defaultSteps = () => Object.entries(BUILTIN_STEPS).map(([id, b]) => ({ id, name: b.name, on: true, note: "" }));
let steps = defaultSteps();
const openNotes = new Set(); // steps whose options were opened by hand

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

const PKG_NAME = /^[A-Za-z][\w.]*$/;
const stepPkgs = (s) => (s.pkgs || "").split(/[\s,]+/).filter(Boolean);

/* the steps that are on, with every name the generators need */
function resolveSteps(numbering) {
  const names = new Set(["config", "functions"]); // would overwrite files when the folder is R/
  const makes = new Set(["all", "help", "clean", "test", "lint", "style", "restore", "snapshot", "session", "pipeline", "report",
    ...Object.values(BUILTIN_STEPS).map((b) => b.make)]);
  const active = steps.filter((s) => s.on);
  return active.map((s, i) => {
    const b = BUILTIN_STEPS[s.id];
    const name = unique(stepName(s.name, b?.name || "new_step"), names);
    const words = name.replaceAll("_", " ");
    return {
      id: s.id, name,
      file: `${numPrefix(i + 1, numbering)}${name}.R`,
      make: b?.name === name ? b.make : unique(name, makes),
      title: b?.name === name ? b.title : words[0].toUpperCase() + words.slice(1),
      note: s.note.trim(),
      from: active.slice(0, i).some((x) => x.id === s.from) ? s.from : "", // "" is the clean data
      pkgs: stepPkgs(s).filter((p) => PKG_NAME.test(p)),
      cue: s.cue || "",
      help: s.note.trim() || (b?.name === name ? b.help : `Run ${name}`),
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

const CUES = [["", "When its inputs change"], ["always", "Every time"], ["never", "Only if it has no result"]];
const cueOptions = (now) => CUES.map(([v, t]) => `<option value="${v}"${v === now ? " selected" : ""}>${t}</option>`).join("");

function renderStepRows(focus) {
  $("#stepList").innerHTML = steps.map((s, i) => {
    const b = BUILTIN_STEPS[s.id];
    const label = escHtml(s.name || b?.name || "new step");
    const open = !!s.note || !!s.from || !!s.pkgs || !!s.cue || openNotes.has(s.id);
    return `<li class="step-row${s.on ? "" : " off"}${open ? " open" : ""}" data-step="${escHtml(s.id)}">` +
      `<span class="st-grip" title="Drag to reorder" aria-hidden="true">${icon("grip-vertical")}</span>` +
      `<span class="opt"><input type="checkbox" class="st-on"${s.on ? " checked" : ""} aria-label="Include ${label}" /></span>` +
      `<code class="st-num"></code>` +
      `<input type="text" class="st-name" value="${escHtml(s.name)}" placeholder="${b?.name || "explore_data"}" aria-label="Step ${i + 1} name" spellcheck="false" autocapitalize="none" />` +
      `<span class="st-acts"><button type="button" class="icon-btn" data-move="-1" aria-label="Move ${label} up"${i ? "" : " disabled"}>${icon("chevron-up")}</button>` +
      `<button type="button" class="icon-btn" data-move="1" aria-label="Move ${label} down"${i < steps.length - 1 ? "" : " disabled"}>${icon("chevron-down")}</button>` +
      `<button type="button" class="icon-btn" data-copy aria-label="Duplicate ${label}" title="Duplicate"${steps.length >= MAX_STEPS ? " disabled" : ""}>${icon("copy-plus")}</button>` +
      (b ? "" : `<button type="button" class="icon-btn" data-remove aria-label="Remove ${label}">${icon("x")}</button>`) + "</span>" +
      `<button type="button" class="icon-btn st-more" data-note aria-expanded="${open}" aria-label="Options for ${label}" title="Options">${icon("settings-2")}</button>` +
      `<div class="st-opts"${open ? "" : " hidden"}><input type="text" class="st-note" value="${escHtml(s.note)}" maxlength="200" placeholder="What this step does" aria-label="Step ${i + 1} description" />` +
      `<label class="st-reads"><span>Packages</span><input type="text" class="st-pkgs" value="${escHtml(s.pkgs)}" maxlength="200" placeholder="Used only in this step" autocapitalize="none" spellcheck="false" /></label>` +
      (b ? "" : `<label class="st-reads"><span>Reads</span><select class="st-from"></select></label>`) +
      `<label class="st-reads st-rerun"><span>Reruns</span><select class="st-cue">${cueOptions(s.cue || "")}</select></label></div></li>`;
  }).join("");
  $("#addStepBtn").disabled = steps.length >= MAX_STEPS;
  if (focus) $(focus)?.focus();
}

/* a step the user added can read from any step before it */
function renderStepInputs() {
  steps.forEach((s, i) => {
    const box = $(`[data-step="${s.id}"] .st-from`);
    if (!box) return;
    const from = steps.slice(0, i).filter((x) => x.on && x.id !== "cl" && x.id !== "viz");
    if (s.from && !from.some((x) => x.id === s.from)) from.push(steps.find((x) => x.id === s.from) || { id: s.from, name: "A removed step" });
    const name = (x) => (x.id === "dl" ? "Raw data" : `Result of ${x.name || "new_step"}`);
    box.innerHTML = '<option value="">Clean data</option>' + from.map((x) => `<option value="${escHtml(x.id)}">${escHtml(name(x))}</option>`).join("");
    box.value = s.from || "";
  });
}

/* saved setups and share links can hold anything, so check the shape */
function readSavedSteps(saved) {
  if (!Array.isArray(saved)) return defaultSteps();
  const seen = new Set();
  const out = saved.slice(0, MAX_STEPS)
    .filter((s) => s && /^\w{1,20}$/.test(s.id) && s.id !== "rpt" && !seen.has(s.id) && seen.add(s.id))
    .map((s) => ({ id: s.id, name: String(s.name ?? "").slice(0, 60), on: s.on !== false, note: String(s.note ?? "").slice(0, 200),
      ...(s.pkgs ? { pkgs: String(s.pkgs).slice(0, 200) } : {}),
      ...(["always", "never"].includes(s.cue) ? { cue: s.cue } : {}),
      ...(typeof s.from === "string" && /^\w{1,20}$/.test(s.from) && !BUILTIN_STEPS[s.id] ? { from: s.from } : {}) }));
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
  const own = ownKey(c, path);
  if (own in c.ownFiles) return `own:${own}`;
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

/* ── files the user added ────────────────────────────────────────────────
 * { key: text }. The key is the path with a configurable folder written as a
 * token, such as {scripts}/helpers.R, so the file follows a folder rename.
 * ----------------------------------------------------------------------- */
let ownFiles = {};
const MAX_OWN_FILES = 50;

/* deepest folders first, so {raw} wins over {data} */
const dirTokens = ({ data, scripts, outputs, raw, clean, figures, tables }) => [
  ["{raw}", `${data}/${raw}`], ["{clean}", `${data}/${clean}`],
  ["{figures}", `${outputs}/${figures}`], ["{tables}", `${outputs}/${tables}`],
  ["{data}", data], ["{scripts}", scripts], ["{outputs}", outputs],
];

function ownKey(c, path) {
  const hit = dirTokens(c.dirs).find(([, dir]) => path.startsWith(`${dir}/`));
  return hit ? hit[0] + path.slice(hit[1].length) : path;
}

function ownPath(c, key) {
  const hit = dirTokens(c.dirs).find(([token]) => key.startsWith(`${token}/`));
  return hit ? hit[1] + key.slice(hit[0].length) : key;
}

/* a relative path that stays inside the project */
const cleanPath = (raw) => String(raw).split(/[\\/]+/).map((seg) => seg.trim())
  .filter((seg) => seg && seg !== "." && seg !== "..").join("/");

/* why a new file can't have this path, or "" */
function pathProblem(path, files) {
  if (!path) return "Enter a file name.";
  if (/[<>:"|?*{}\p{Cc}]/u.test(path)) return "File names can't contain < > : \" | ? * { or }.";
  if (/^\.git(\/|$)/i.test(path)) return "Git manages the .git folder.";
  const low = path.toLowerCase();
  for (const p of Object.keys(files)) {
    const other = p.toLowerCase();
    if (other === low) return `${p} already exists.`;
    if (other.startsWith(`${low}/`)) return `${path} is a folder.`;
    if (low.startsWith(`${other}/`)) return `${p} is a file, so it can't contain other files.`;
  }
  return Object.keys(ownFiles).length >= MAX_OWN_FILES ? `You can add up to ${MAX_OWN_FILES} files.` : "";
}

function readSavedFiles(saved) {
  if (!saved || typeof saved !== "object") return {};
  return Object.fromEntries(Object.entries(saved).slice(0, MAX_OWN_FILES)
    .filter(([key, text]) => typeof text === "string" && key && cleanPath(key) === key && !/^\.git(\/|$)/i.test(key)));
}

/* ── custom var / folder row builders ───────────────────────────────── */
function addVarRow(name = "", value = "", comment = "") {
  const row = document.createElement("div");
  row.className = "custom-row";
  row.innerHTML =
    `<input type="text" aria-label="Variable name" class="cv-name"  placeholder="VAR_NAME" value="${escHtml(name)}" />` +
    `<input type="text" aria-label="Variable value" class="cv-value" placeholder="value or &quot;string&quot;" value="${escHtml(value)}" />` +
    `<input type="text" aria-label="Variable comment" class="cv-comment" placeholder="comment (optional)" value="${escHtml(comment)}" />` +
    `<button type="button" class="icon-btn remove-btn" aria-label="Remove">${icon("x")}</button>`;
  row.querySelector(".remove-btn").addEventListener("click", () => { row.remove(); refreshPreview(); });
  document.getElementById("customVarList").appendChild(row);
}

function addFolderRow(path = "") {
  const row = document.createElement("div");
  row.className = "custom-row";
  row.innerHTML =
    `<input type="text" aria-label="Folder path" class="cf-path" placeholder="04_docs/notes" value="${escHtml(path)}" />` +
    `<button type="button" class="icon-btn remove-btn" aria-label="Remove">${icon("x")}</button>`;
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
    .map((r) => cleanPath(r.querySelector(".cf-path").value))
    .filter(Boolean);
}

function addPkgRow(name = "", comment = "", load = true) {
  const row = document.createElement("div");
  row.className = "custom-row";
  row.innerHTML =
    `<input type="text" aria-label="Package name" class="cp-name" placeholder="pkgname" value="${escHtml(name)}" />` +
    `<input type="text" aria-label="Package comment" class="cp-comment" placeholder="comment (optional)" value="${escHtml(comment)}" />` +
    `<label class="check" title="Off installs it without library(), for pkg::function() calls"><input type="checkbox" class="cp-load"${load ? " checked" : ""} />Load</label>` +
    `<button type="button" class="icon-btn remove-btn" aria-label="Remove">${icon("x")}</button>`;
  row.querySelector(".remove-btn").addEventListener("click", () => { row.remove(); refreshPreview(); });
  document.getElementById("customPkgList").appendChild(row);
}

function readCustomPackages() {
  return $$(".custom-row", document.getElementById("customPkgList"))
    .map((r) => ({
      name:    r.querySelector(".cp-name").value.trim(),
      comment: r.querySelector(".cp-comment").value.trim(),
      load:    r.querySelector(".cp-load").checked,
    }))
    .filter((p) => p.name);
}

/* "owner/repo@ref" installs from GitHub and loads as "repo" */
const withLib = (p) => ({ ...p, lib: p.name.split(/[@#]/)[0].split("/").pop(), remote: p.name.includes("/") });

/* package names in pasted text: a list, or library() and require() calls */
function parsePackages(text) {
  const calls = [...text.matchAll(/\b(?:library|require|requireNamespace|p_load)\(\s*["']?([\w.]+)/g)].map((m) => m[1]);
  const names = calls.length ? calls : text.replace(/\bc\(|["'()]/g, " ").split(/[\s,;]+/);
  return [...new Set(names)].filter((n) => /^[A-Za-z][\w.]*$|^[\w.-]+\/[\w.-]+(@[\w./-]+)?$/.test(n));
}

const BASE_PACKAGES = new Set(["base", "compiler", "datasets", "graphics", "grDevices", "grid", "methods", "parallel", "splines", "stats", "stats4", "tcltk", "tools", "utils"]);

/* packages used in one file: [name, whether the code attaches it] */
function packagesInFile(name, text) {
  let found;
  if (/^Package:/m.test(text) || name === "DESCRIPTION") {
    const fields = [...text.matchAll(/^(Depends|Imports|Suggests):((?:.*\n?)(?:[ \t]+.*\n?)*)/gm)];
    found = fields.flatMap(([, field, list]) => list.split(",").map((x) => [x.replace(/\(.*/s, "").trim(), field === "Depends"]));
  } else {
    const code = text.replace(/^[ \t]*#(?!\|).*/gm, "");
    found = [...code.matchAll(/\b(?:library|require)\(\s*["']?([\w.]+)/g)].map((m) => [m[1], true])
      .concat([...code.matchAll(/\b([A-Za-z][\w.]*):::?[\w.`]/g)].map((m) => [m[1], false]));
  }
  return found.filter(([n]) => /^[A-Za-z][\w.]*$/.test(n) && n !== "R" && !BASE_PACKAGES.has(n));
}

/* selects a package in the grid, or adds a row for it. Returns false if it was there already */
function addPackage(name, load = true) {
  const chip = $(`#pkgGrid input[value="${CSS.escape(name)}"]`);
  if (chip && !chip.closest("[hidden]")) {
    if (chip.checked) return false;
    chip.checked = true;
    installOnly[load ? "delete" : "add"](name);
    return true;
  }
  if (readCustomPackages().some((p) => p.name === name)) return false;
  addPkgRow(name, "", load);
  return true;
}

async function readPackageFiles(files) {
  const found = new Map();
  for (const file of files) {
    packagesInFile(file.name, await file.text()).forEach(([n, load]) => found.set(n, load || !!found.get(n)));
  }
  const added = [...found].filter(([n, load]) => addPackage(n, load)).length, known = found.size - added;
  const were = added === 1 ? "package" : "packages";
  const message = [`Added ${added} ${were}.`, known && `${known} already selected.`].filter(Boolean).join(" ");
  $("#readPkgMsg").textContent = found.size ? message : "No packages found in those files.";
  if (!added) return;
  markPreset(null);
  refreshPreview({ follow: true });
}

/* one chip per selected package; off means installed but not attached */
function renderAttach(c) {
  const box = $("#attachList"), ids = c.pkgs.map((p) => p.id);
  if ($$("input", box).map((i) => i.value).join() !== ids.join()) {
    box.innerHTML = ids.map((id) => `<label class="pkg"><input type="checkbox" value="${id}" checked /><code>${id}</code></label>`).join("");
  }
  $$("input", box).forEach((i) => { i.checked = !installOnly.has(i.value); });
}

function addAuthorRow(name = "", email = "", orcid = "") {
  const row = document.createElement("div");
  row.className = "custom-row";
  row.innerHTML =
    `<input type="text" aria-label="Co-author name" class="ca-name" placeholder="Name" value="${escHtml(name)}" />` +
    `<input type="email" aria-label="Co-author email" class="ca-email" placeholder="Email" value="${escHtml(email)}" />` +
    `<input type="text" aria-label="Co-author ORCID" class="ca-orcid" placeholder="ORCID" value="${escHtml(orcid)}" />` +
    `<button type="button" class="icon-btn remove-btn" aria-label="Remove">${icon("x")}</button>`;
  row.querySelector(".remove-btn").addEventListener("click", () => { row.remove(); refreshPreview(); });
  document.getElementById("coauthorList").appendChild(row);
}

function readCoauthors() {
  return $$(".custom-row", document.getElementById("coauthorList"))
    .map((r) => ({
      name:  r.querySelector(".ca-name").value.trim(),
      email: r.querySelector(".ca-email").value.trim(),
      orcid: r.querySelector(".ca-orcid").value.trim(),
    }))
    .filter((a) => a.name);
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
  "plotTheme", "plotBase", "figFormat", "figWidth", "figHeight", "figDpi", "figUnits", "figAlso", "figBg", "qDate", "qLang",
  "dockerBase", "ciOs", "ciR", "lineWidth", "indentWidth", "nameStyle",
  "starter", "scriptHeader", "ignoreExtra",
  "workers", "tarError", "tarWorkers", "qTocDepth", "figPalette", "figLegend", "cranRepo", "cranDate", "envVars",
  "ciFreq", "ciTimeout", "lfsPatterns", "readmeExtra",
  "conflictPrefs", "qSections", "qTocSide", "pdfPaper", "pdfFont", "pdfMargin", "rWarn", "rprofileExtra", "aptPkgs", "ciBranch", "licHolder",
  "dataUrl", "rawFile", "cleanFmt",
  "keywords", "cleanName", "figName", "qSubtitle", "qTables", "qLayout", "ciHour", "ciKeepDays", "depFreq", "lintOff", "maxFileMb",
];

function getFormState() {
  const state = { spatial: $("#spatial").checked, pkgIds: $$("#pkgGrid input:checked").map((i) => i.value) };
  FIELD_IDS.forEach((id) => { const el = document.getElementById(id); if (el) state[id] = el.value; });
  TOGGLE_IDS.forEach((id) => { const el = document.getElementById(id); if (el) state[id] = el.checked; });
  state.customVars    = readCustomVars();
  state.customFolders = readCustomFolders();
  state.customPkgs    = readCustomPackages();
  state.installOnly = [...installOnly];
  state.steps   = steps.map((s) => ({ ...s }));
  state.coauthors = readCoauthors();
  state.ownFiles  = { ...ownFiles };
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
  installOnly = new Set((Array.isArray(state.installOnly) ? state.installOnly : []).filter((id) => PACKAGES.some((p) => p.id === id)));
  syncSpatialPackages({ keep: Array.isArray(state.pkgIds) });
  document.getElementById("customVarList").innerHTML = "";
  document.getElementById("customFolderList").innerHTML = "";
  document.getElementById("customPkgList").innerHTML = "";
  document.getElementById("coauthorList").innerHTML = "";
  (state.customVars || []).forEach((v) => addVarRow(v.name, v.value, v.comment));
  (state.customFolders || []).forEach((p) => addFolderRow(p));
  (state.customPkgs || []).forEach((p) => addPkgRow(p.name, p.comment, p.load !== false));
  (state.coauthors || []).forEach((a) => addAuthorRow(a.name, a.email, a.orcid));
  ownFiles = readSavedFiles(state.ownFiles);
  openNotes.clear();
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

/* the filled-in lines of a text box */
const lines = (sel) => $(sel).value.split("\n").map((l) => l.trim()).filter(Boolean);

/* where the raw data comes from, and the data file names */
function readData(spatial) {
  const typed = $("#dataUrl").value.trim();
  const dataUrl = /^https?:\/\/[^\s"'\\]+$/.test(typed) ? typed : "";
  const fileName = (v) => v.trim().replace(/[^\w.-]+/g, "_").replace(/^[._-]+/, "");
  const fromUrl = dataUrl && fileName(dataUrl.split(/[?#]/)[0].split("/").slice(3).pop() || "");
  const zipFile = /\.zip$/i.test(fromUrl) ? fromUrl : ""; // rawFile is then a file inside it
  const named = zipFile || !/\.\w+$/.test(fromUrl) ? "" : fromUrl;
  return {
    dataUrl, zipFile,
    rawFile: fileName($("#rawFile").value) || named || `data.${spatial ? "geojson" : "csv"}`,
    cleanFmt: $("#cleanFmt").value,
    cleanName: stepName($("#cleanName").value, "data_clean"),
  };
}

function readConfig() {
  const numbering = $("#numbering").value;
  const spatial = $("#spatial").checked;
  const chosen  = $$("#pkgGrid input:checked").map((i) => i.value);
  // keep catalogue order, drop spatial pkgs when not a spatial project
  const pkgs = PACKAGES.filter(
    (p) => chosen.includes(p.id) && (spatial || !p.spatial)
  ).map((p) => ({ ...p, lib: p.id, load: !installOnly.has(p.id) }));
  const lead = { name: $("#author").value.trim(), email: $("#email").value.trim(), orcid: $("#orcid").value.trim() };
  const authors = [lead, ...readCoauthors()];
  return {
    name:    $("#projName").value.trim(),
    slug:    slugify($("#projName").value || "my-project"),
    author:  authors.map((a) => a.name).filter(Boolean).join(", "), // everyone, for file headers
    authors,
    email:   lead.email,
    desc:    $("#description").value.trim(),
    keywords: [...new Set($("#keywords").value.split(",").map((k) => k.trim()).filter(Boolean))],
    spatial,
    pkgs,
    crsProj: $("#crsProj").value.trim() || "5070",
    crsGeo:  $("#crsGeo").value.trim()  || "4326",
    seed:    $("#seed").value.trim()    || "42",
    rver:    $("#rversion").value.trim() || "4.3",
    license: $("#license").value,
    runner:    $("#runner").value,
    numbering,
    ...readData(spatial),
    steps:     resolveSteps(numbering),
    dirs:      resolveDirs(numbering),
    reportName: stepName($("#reportName").value, "report_data"),
    qSubtitle: $("#qSubtitle").value.trim(),
    qTables:   $("#qTables").value,
    qLayout:   $("#qLayout").value,
    qTools:    $("#qTools").checked,
    qCache:    $("#qCache").checked,
    figName:   stepName($("#figName").value, spatial ? "map" : "chart"),
    noSci:     $("#noSci").checked,
    tarLean:   $("#tarLean").checked,
    ciCancel:  $("#ciCancel").checked,
    ciHour:    Math.round(num("ciHour")),
    ciKeepDays: Math.round(num("ciKeepDays")),
    depFreq:   $("#depFreq").value,
    lintOff:   lines("#lintOff").flatMap((l) => l.split(/[\s,]+/)).filter(Boolean),
    maxFileMb: num("maxFileMb"),
    qTheme:    $("#qTheme").value,
    qToc:      $("#qToc").checked,
    qNumber:   $("#qNumber").checked,
    qEcho:     $("#qEcho").checked,
    qFold:     $("#qFold").checked,
    qEmbed:    $("#qEmbed").checked,
    qDark:     $("#qDark").checked,
    qTocSide:  $("#qTocSide").value,
    qSections: lines("#qSections"),
    pdf: { paper: $("#pdfPaper").value, font: $("#pdfFont").value, margin: num("pdfMargin") },
    conflictPrefs: lines("#conflictPrefs"),
    rWarn:     $("#rWarn").value,
    rprofileExtra: $("#rprofileExtra").value.trim(),
    aptPkgs:   $("#aptPkgs").value.split(/[\s,]+/).filter(Boolean),
    ciPR:      $("#ciPR").checked,
    ciSkipDocs: $("#ciSkipDocs").checked,
    ciBranch:  $("#ciBranch").value.split(/[\s,]+/).filter(Boolean),
    licHolder: $("#licHolder").value.trim(),
    rdRun:     $("#rdRun").checked,
    plotTheme: $("#plotTheme").value,
    plotBase:  num("plotBase"),
    fig: { ext: $("#figFormat").value, width: num("figWidth"), height: num("figHeight"), dpi: Math.round(num("figDpi")),
      units: $("#figUnits").value, bg: $("#figBg").value, also: $("#figAlso").value === $("#figFormat").value ? "" : $("#figAlso").value },
    qDate:     $("#qDate").value,
    qLang:     $("#qLang").value.trim() || "en",
    ciLint:    $("#ciLint").checked,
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
    starter:   $("#starter").value,
    scriptHeader: $("#scriptHeader").value,
    quietLibs: $("#quietLibs").checked,
    pkgComments: $("#pkgComments").checked,
    workers:    Math.round(num("workers")) || 0,
    tarError:   $("#tarError").value,
    tarWorkers: Math.round(num("tarWorkers")),
    qTocDepth: Math.round(num("qTocDepth")),
    qWarn:     $("#qWarn").checked,
    qBib:      $("#qBib").checked,
    palette:   $("#figPalette").value,
    legend:    $("#figLegend").value,
    cranRepo:  $("#cranRepo").value,
    cranDate:  $("#cranDate").value,
    envVars:   lines("#envVars"),
    ciFreq:    $("#ciFreq").value,
    ciTimeout: Math.round(num("ciTimeout")),
    ciArtifacts: $("#ciArtifacts").checked,
    ciPages:   $("#ciPages").checked,
    lfs:       $("#useLfs").checked ? lines("#lfsPatterns") : [],
    description: $("#useDescription").checked,
    rdBadges:  $("#rdBadges").checked,
    rdTree:    $("#rdTree").checked,
    rdReqs:    $("#rdReqs").checked,
    readmeExtra: $("#readmeExtra").value.trim(),
    ignoreExtra: $("#ignoreExtra").value.split("\n").map((l) => l.trimEnd()).join("\n").trim(),
    ownFiles:  { ...ownFiles },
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
    customPkgs:    readCustomPackages().map(withLib),
  };
}

/* "owner/name" when the owner is a valid GitHub login, otherwise "" */
function ghRepoFor(owner, repo) {
  return /^[a-z\d](?:[a-z\d-]{0,38})$/i.test(owner) && repo ? `${owner}/${repo}` : "";
}

const useMake = (c) => c.runner === "make" || c.runner === "both";
const useRunR = (c) => c.runner === "runr" || c.runner === "both";

const hasFuture = (c) => [...c.pkgs.map((p) => p.id), ...c.customPkgs.map((p) => p.lib)].some((n) => n === "future" || n === "furrr");
/* only an HTML report can be a web page */
const publishesReport = (c) => c.github && c.ciPages && c.quarto && ["html", "both"].includes(c.quartoFmt);

/* where packages come from */
function cranUrl(c) {
  if (c.cranRepo === "latest") return "https://packagemanager.posit.co/cran/latest";
  if (c.cranRepo === "snapshot" && c.cranDate) return `https://packagemanager.posit.co/cran/${c.cranDate}`;
  return "https://cloud.r-project.org";
}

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

/* plot settings beyond the theme: legend position and default colours */
function plotDefaults(c, attached) {
  const out = [];
  if (c.legend !== "right") {
    out.push(attached ? `theme_update(legend.position = "${c.legend}")`
      : `if (requireNamespace("ggplot2", quietly = TRUE)) ggplot2::theme_update(legend.position = "${c.legend}")`);
  }
  if (c.palette === "viridis") {
    out.push("options(", '  ggplot2.continuous.colour = "viridis",', '  ggplot2.continuous.fill = "viridis",',
      "  ggplot2.discrete.colour = function(...) ggplot2::scale_colour_viridis_d(...),",
      "  ggplot2.discrete.fill = function(...) ggplot2::scale_fill_viridis_d(...)", ")");
  }
  if (c.palette === "okabe") {
    out.push("# Okabe-Ito colours, for up to 7 groups", 'pal <- unname(grDevices::palette.colors(8, "Okabe-Ito"))[-1]',
      "options(ggplot2.discrete.colour = pal, ggplot2.discrete.fill = pal)");
  }
  return out;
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
  const all = [...c.pkgs, ...c.customPkgs];
  const attached = all.filter((p) => p.load), installed = all.filter((p) => !p.load);
  const w = Math.max(...attached.map((p) => p.lib.length), 1);
  const calls = attached.map((p) => [p.lib, p.comment])
    .map(([name, note]) => (c.pkgComments && note ? `library(${pad(name + ")", w + 1)}  # ${note}` : `library(${name})`));
  L.push(...(c.quietLibs && calls.length ? ["suppressPackageStartupMessages({", ...calls.map((l) => "  " + l), "})"] : calls));
  // requireNamespace() is how renv finds a package that is never attached
  if (installed.length) {
    const note = (p) => (c.pkgComments && p.comment ? ` # ${p.comment}` : "");
    L.push("", "# Installed but not attached. Call these as pkg::function().",
      ...installed.map((p) => `invisible(requireNamespace("${p.lib}", quietly = TRUE))${note(p)}`));
  }

  const hasConflicted = hasPkg(c, "conflicted"), hasTidy = hasPkg(c, "tidyverse");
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
    } else if (!c.conflictPrefs.length) {
      L.push("# e.g. conflicts_prefer(stats::filter)");
    }
    L.push(...c.conflictPrefs.map((f) => `conflicts_prefer(${f})`));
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
    ...plotDefaults(c, hasTidy),
    ...(usesSvg(c) ? ['invisible(requireNamespace("svglite", quietly = TRUE)) # ggsave() writes SVG files with it'] : []),
    "",
    "# Reproducibility ----",
    `set.seed(${c.seed})`,
    ...(c.workers && hasFuture(c) ? [`future::plan(future::multisession, workers = ${c.workers})`] : []),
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
  const load = ['source(here::here("R", "config.R"))', ""];
  if (c.scriptHeader === "none") return load;
  if (c.scriptHeader === "short") return [`# ${filename}: ${description}`, "", ...load];
  return [
    "# =============================================================================",
    `# ${filename}`,
    `# Project:     ${c.name}`,
    `# Description: ${description}`,
    `# Author:      ${c.author}`,
    `# Date:        ${c.date}`,
    "# =============================================================================",
    "",
    ...load,
  ];
}

/* ── what goes inside each step ──────────────────────────────────────────
 * "template": commented-out code to fill in. "example": code that runs on a
 * dataset that ships with R (airquality) or sf (North Carolina counties).
 * "blank": section headings only.
 * ----------------------------------------------------------------------- */
/* whether config.R attaches a catalogue package, so scripts can use its functions */
const hasPkg = (c, id) => c.pkgs.some((p) => p.id === id && p.load);
const isExample = (c) => c.starter === "example";
const exampleIsSpatial = (c) => c.spatial && hasPkg(c, "sf");

/* the function that reads a file, by extension. st_read and vroom are attached in config.R */
const READERS = {
  csv: "vroom", tsv: "vroom", txt: "vroom", rds: "readRDS", parquet: "arrow::read_parquet", json: "jsonlite::fromJSON",
  xlsx: "readxl::read_excel", xls: "readxl::read_excel", sav: "haven::read_sav", dta: "haven::read_dta", sas7bdat: "haven::read_sas",
  geojson: "st_read", gpkg: "st_read", shp: "st_read", kml: "st_read", tif: "terra::rast", tiff: "terra::rast",
};
function readerFor(c, file) {
  const fn = READERS[file.replace(/\.gz$/i, "").split(".").pop().toLowerCase()] || "readLines";
  return fn === "st_read" && !c.spatial ? "sf::st_read" : fn;
}
const readRaw = (c) => `${readerFor(c, c.rawFile)}(file.path(DATA_RAW, "${c.rawFile}"))`;

/* Parquet can't hold sf geometry, so spatial data stays in a GeoPackage */
function cleanFile(c, geo = c.spatial) {
  if (c.cleanFmt === "rds" || (c.cleanFmt === "parquet" && !geo)) return `${c.cleanName}.${c.cleanFmt}`;
  return `${c.cleanName}.${geo ? "gpkg" : "csv"}`;
}
const cleanPathR = (c, geo) => `file.path(DATA_CLEAN, "${cleanFile(c, geo)}")`;
const readClean = (c) => `${readerFor(c, cleanFile(c))}(${cleanPathR(c)})`;

/* the call that saves `clean` as RDS or Parquet, or nothing for the other formats */
function writeOther(c, geo) {
  const file = cleanFile(c, geo);
  if (file.endsWith(".rds")) return `saveRDS(clean, ${cleanPathR(c, geo)})`;
  return file.endsWith(".parquet") ? `arrow::write_parquet(clean, ${cleanPathR(c, geo)})` : "";
}
const writeClean = (c) => writeOther(c, c.spatial) || (c.spatial
  ? `st_write(clean, ${cleanPathR(c)}, delete_dsn = TRUE)` : `vroom_write(clean, ${cleanPathR(c)}, delim = ",")`);

/* the download code when the user gave a URL */
function downloadLines(c) {
  const file = c.zipFile || c.rawFile;
  return [
    `url <- "${c.dataUrl}"`,
    `dest <- file.path(DATA_RAW, "${file}")`,
    'options(timeout = max(600, getOption("timeout"))) # seconds',
    'if (!file.exists(dest)) download.file(url, dest, mode = "wb")',
    ...(c.zipFile ? ["unzip(dest, exdir = DATA_RAW)"] : []),
  ];
}

/* packages that only one step or one data file needs */
function extraPackages(c) {
  const calls = [isExample(c) ? "" : readRaw(c), readClean(c)];
  const named = calls.filter((x) => x.includes("::")).map((x) => x.split("::")[0]);
  const have = new Set([...c.pkgs.map((p) => p.label), ...c.customPkgs.map((p) => p.lib)]);
  return [...new Set([...named, ...c.steps.flatMap((s) => s.pkgs), ...(usesSvg(c) ? ["svglite"] : [])])].filter((p) => !have.has(p));
}

/* a call on one line, or one argument per line when that is too long: the same
 * layout as `air format`, which the generated CI checks */
function callLines(c, name, args, indent = "") {
  const one = `${indent}${name}(${args.join(", ")})`;
  if (one.length <= c.lineWidth) return [one];
  const step = " ".repeat(c.indentWidth);
  return [`${indent}${name}(`, ...args.map((a, i) => `${indent}${step}${a}${i < args.length - 1 ? "," : ""}`), `${indent})`];
}

const saveFigure = (c, file) => callLines(c, "ggsave",
  [file, "p", ...figOpts(c)]);
const figOpts = ({ fig }) => [`width = ${fig.width}`, `height = ${fig.height}`, ...(fig.units === "in" ? [] : [`units = "${fig.units}"`]),
  `dpi = ${fig.dpi}`, ...(fig.bg ? [`bg = "${fig.bg}"`] : [])];

/* the code for one step of the example. Without cleaning or download steps,
 * a step reads the raw data or the built-in dataset. */
function exampleCode(c) {
  const geo = exampleIsSpatial(c), vroom = hasPkg(c, "vroom"), janitor = hasPkg(c, "janitor");
  const step = " ".repeat(c.indentWidth);
  const read = (dir, name) => {
    if (dir === "DATA_CLEAN" && writeOther(c, geo)) return `${readerFor(c, cleanFile(c, geo))}(${cleanPathR(c, geo)})`;
    if (geo) return `st_read(file.path(${dir}, "${name}.${dir === "DATA_RAW" ? "geojson" : "gpkg"}"), quiet = TRUE)`;
    const path = `file.path(${dir}, "${name}.csv")`;
    return vroom ? `vroom(${path}, show_col_types = FALSE)` : `read.csv(${path})`;
  };
  let writer = "write.csv", writerArgs = ["row.names = FALSE"];
  if (geo) [writer, writerArgs] = ["st_write", ["delete_dsn = TRUE", "quiet = TRUE"]];
  else if (vroom) [writer, writerArgs] = ["vroom_write", ['delim = ","']];
  const source = geo ? 'st_read(system.file("shape/nc.shp", package = "sf"), quiet = TRUE)' : "airquality";
  const clean = [
    janitor ? "clean <- clean_names(raw)" : "clean <- raw",
    ...(janitor ? [] : ['names(clean) <- gsub("[^a-z0-9]+", "_", tolower(names(clean)))']),
    ...(geo
      ? ["clean <- st_transform(clean, CRS_PROJ)", "clean$sid_rate <- 1000 * clean$sid74 / clean$bir74"]
      : ["clean <- na.omit(clean)"]),
  ];
  return {
    raw: stepById(c, "dl") ? read("DATA_RAW", "data") : source,
    readClean: read("DATA_CLEAN", c.cleanName),
    clean,
    download: geo
      ? [`raw <- ${source}`, "unlink(dest)", "st_write(st_transform(raw, CRS_GEO), dest, quiet = TRUE)"]
      : [vroom ? 'vroom_write(airquality, dest, delim = ",")' : "write.csv(airquality, dest, row.names = FALSE)"],
    write: writeOther(c, geo) ? [writeOther(c, geo)] : callLines(c, writer, ["clean", cleanPathR(c, geo), ...writerArgs]),
    model: geo ? "results <- lm(sid74 ~ bir74, data = clean)" : "results <- lm(ozone ~ temp + wind, data = clean)",
    plot: geo
      ? ["p <- ggplot(clean) +", `${step}geom_sf(aes(fill = sid_rate)) +`, `${step}scale_fill_viridis_c() +`,
         ...callLines(c, "labs", ['title = "SIDS deaths by county, 1974 to 1978"', 'fill = "Per 1,000 births"'], step)]
      : ["p <- ggplot(clean, aes(x = temp, y = ozone)) +", `${step}geom_point() +`, `${step}geom_smooth(method = "lm", formula = y ~ x) +`,
         ...callLines(c, "labs", ['title = "Ozone rises with temperature"', 'x = "Temperature (F)"', 'y = "Ozone (ppb)"'], step)],
  };
}

const exampleData = (c) => (exampleIsSpatial(c) ? "sf's North Carolina counties" : "R's built-in airquality data");

/* lines that give a later step its `clean` data */
function exampleInput(c) {
  const ex = exampleCode(c);
  return stepById(c, "cl") ? [`clean <- ${ex.readClean}`] : [`raw <- ${ex.raw}`, ...ex.clean];
}

/* joins headed sections; a blank starter keeps the headings only */
function sections(c, list) {
  return list.flatMap(([title, ...body]) => [`# ${title} ----`, "", ...(c.starter === "blank" ? [] : body), ""]);
}

function genDownloadScript(c) {
  const d = projDirs(c), step = stepById(c, "dl"), geo = exampleIsSpatial(c);
  const template = c.dataUrl ? downloadLines(c)
    : ["# Example: download a file",
       `# url  <- "https://example.com/${c.rawFile}"`,
       `# dest <- file.path(DATA_RAW, "${c.rawFile}")`,
       '# if (!file.exists(dest)) download.file(url, dest, mode = "wb")'];
  const body = isExample(c)
    ? [`# Example data: ${exampleData(c)}. Replace this with your own source.`,
       `dest <- file.path(DATA_RAW, "data.${geo ? "geojson" : "csv"}")`, ...exampleCode(c).download]
    : template;
  return rHeader(c, step.file, step.note || `Download raw data from source(s) to ${d.data}/${d.raw}/`)
    .concat(sections(c, [["Download", ...body]])).join("\n");
}

const templateRead = (c) => `# clean <- ${readClean(c)}`;

function genCleanScript(c) {
  const d = projDirs(c), step = stepById(c, "cl"), ex = exampleCode(c);
  const read = `# raw <- ${readRaw(c)}`;
  const clean = c.spatial
    ? ["# clean <- raw |>", "#   clean_names() |>", "#   st_transform(CRS_PROJ)"]
    : ["# clean <- raw |>", "#   clean_names()"];
  const write = `# ${writeClean(c)}`;
  return rHeader(c, step.file, step.note || `Read raw data, clean/transform, write to ${d.data}/${d.clean}/`)
    .concat(sections(c, isExample(c)
      ? [["Read", `raw <- ${ex.raw}`], ["Clean", ...ex.clean], ["Write", ...ex.write]]
      : [["Read", read], ["Clean", ...clean], ["Write", write]])).join("\n");
}

function genModelScript(c) {
  const step = stepById(c, "mod");
  const save = 'saveRDS(results, file.path(OUT_TABLES, "model_results.rds"))';
  return rHeader(c, step.file, step.note || "Model / analyse cleaned data")
    .concat(sections(c, isExample(c)
      ? [["Read", ...exampleInput(c)], ["Model", exampleCode(c).model, "print(summary(results))"], ["Save results", save]]
      : [["Read", templateRead(c)], ["Model", "# results <- lm(y ~ x, data = clean)", "# summary(results)"], ["Save results", `# ${save}`]]))
    .join("\n");
}

const figFile = (c, ext = c.fig.ext) => `${c.figName}.${ext}`;
const figArgs = (c) => figOpts(c).join(", ");
const figExts = (c) => [c.fig.ext, c.fig.also].filter(Boolean);
const usesSvg = (c) => !!stepById(c, "viz") && figExts(c).includes("svg");
/* one path, or a vector of them when figures are saved in 2 formats */
const figPaths = (c) => (c.fig.also ? `file.path(OUT_FIGURES, c("${figFile(c)}", "${figFile(c, c.fig.also)}"))` : `file.path(OUT_FIGURES, "${figFile(c)}")`);

/* the object a custom step works on, and the code that reads it in a script */
function customInput(c, step) {
  if (!step.from) return { name: "clean", example: exampleInput(c), template: templateRead(c) };
  if (step.from === "dl") return { name: "raw", example: [`raw <- ${exampleCode(c).raw}`], template: `# raw <- ${readRaw(c)}` };
  const file = step.from === "mod" ? "model_results" : stepById(c, step.from).name;
  const read = `input <- readRDS(file.path(OUT_TABLES, "${file}.rds"))`;
  return { name: "input", example: [read], template: `# ${read}` };
}

function genCustomScript(c, step) {
  const d = projDirs(c), input = customInput(c, step);
  const save = (v) => `saveRDS(${v}, file.path(OUT_TABLES, "${step.name}.rds"))`;
  return rHeader(c, step.file, step.note || `${step.title} (describe this step here)`)
    .concat(sections(c, isExample(c)
      ? [["Read", ...input.example], [step.title, `result <- summary(${input.name})`], [`Save to ${d.outputs}/`, save("result")]]
      : [["Read", input.template], [step.title, ""], [`Save to ${d.outputs}/`, `# ${save("result")}`]]))
    .join("\n");
}

function genVizScript(c) {
  const d = projDirs(c), step = stepById(c, "viz");
  const plot = c.spatial
    ? ["# p <- ggplot(clean) +", "#   geom_sf(aes(fill = variable)) +",
       "#   scale_fill_viridis_c() +", '#   labs(title = "My Map", fill = "Value")']
    : ["# p <- ggplot(clean, aes(x = x, y = y)) +", "#   geom_point() +",
       '#   labs(title = "My Chart")'];
  const figPath = figExts(c).map((ext) => `file.path(OUT_FIGURES, "${figFile(c, ext)}")`);
  return rHeader(c, step.file, step.note || `Produce maps, charts, and figures → ${d.outputs}/${d.figures}/`)
    .concat(["library(ggplot2)", ""], sections(c, isExample(c)
      ? [["Read", ...exampleInput(c)], ["Plot", ...exampleCode(c).plot], ["Save", ...figPath.flatMap((p) => saveFigure(c, p))]]
      : [["Read", templateRead(c)], ["Plot", ...plot], ["Save", ...figPath.map((p) => `# ggsave(${p}, p, ${figArgs(c)})`)]]))
    .join("\n");
}

/* HTML options for the code menu, tables and page width */
const qmdPage = (c) => [c.qTools && "code-tools: true", c.qTables && `df-print: ${c.qTables}`, c.qLayout && `page-layout: ${c.qLayout}`]
  .filter(Boolean).map((l) => `    ${l}`);

function qmdFormatBlock(c) {
  const fmt = c.quartoFmt;
  const common = [...(c.qToc ? ["    toc: true"] : []), ...(c.qNumber ? ["    number-sections: true"] : [])];
  const html = ["  html:", ...common, ...(c.qToc ? [`    toc-depth: ${c.qTocDepth}`] : []),
    ...(c.qToc && c.qTocSide !== "right" ? [`    toc-location: ${c.qTocSide}`] : []), `    code-fold: ${c.qFold}`,
    ...(c.qEmbed ? ["    embed-resources: true"] : []),
    ...qmdPage(c),
    ...(c.qDark ? ["    theme:", `      light: ${c.qTheme === "darkly" ? "cosmo" : c.qTheme}`, "      dark: darkly"] : [`    theme: ${c.qTheme}`])];
  const block = (name, extra = []) => {
    const body = [...common, ...extra];
    return body.length ? [`  ${name}:`, ...body] : [`  ${name}: default`];
  };
  const pdf = block("pdf", [
    ...(c.pdf.paper ? [`    papersize: ${c.pdf.paper}`] : []),
    ...(c.pdf.font ? [`    fontsize: ${c.pdf.font}`] : []),
    ...(c.pdf.margin ? ["    geometry:", `      - margin=${c.pdf.margin}in`] : []),
  ]), docx = block("docx");
  switch (fmt) {
    case "pdf":  return ["format:", ...pdf];
    case "docx": return ["format:", ...docx];
    case "both": return ["format:", ...html, ...pdf];
    default:     return ["format:", ...html]; // html
  }
}

function qmdChunk(c, template, example) {
  if (c.starter === "blank") return [];
  return isExample(c) ? example : [template];
}

/* tar_make() finds tar_read() in the report and runs the cleaning step first */
function qmdData(c) {
  if (!c.targets || !stepById(c, "cl")) return exampleInput(c);
  return ['clean <- if (targets::tar_exist_objects("clean")) {', "  targets::tar_read(clean)", "} else {",
    `  ${exampleCode(c).readClean}`, "}"];
}

function genQmd(c) {
  return [
    "---",
    `title: "${c.name}"`,
    ...(c.qSubtitle ? [`subtitle: ${JSON.stringify(c.qSubtitle)}`] : []),
    ...(c.authors.length > 1
      ? ["author:", ...c.authors.flatMap((a) => [`  - name: "${a.name}"`, ...(a.email ? [`    email: "${a.email}"`] : []),
          ...(a.orcid ? [`    orcid: "${a.orcid}"`] : [])])]
      : [`author: "${c.author}"`]),
    ...(c.qDate === "none" ? [] : ["date: " + (c.qDate === "fixed" ? `"${c.date}"` : c.qDate)]),
    ...(c.keywords.length ? [`keywords: [${c.keywords.map((k) => JSON.stringify(k)).join(", ")}]`] : []),
    ...(c.qLang === "en" || badLang(c) ? [] : [`lang: ${c.qLang}`]),
    ...qmdFormatBlock(c),
    "execute:",
    `  echo: ${c.qEcho}`,
    `  warning: ${c.qWarn}`,
    `  message: ${c.qWarn}`,
    ...(c.qCache ? ["  cache: true"] : []),
    ...(c.qBib ? ["bibliography: references.bib"] : []),
    "---",
    "",
    "```{r setup}",
    "#| include: false",
    ...(c.qCache ? ["#| cache: false"] : []), // packages and the plot theme have to load on every render
    'source(here::here("R", "config.R"))',
    "```",
    "",
    "## Introduction",
    "",
    c.desc || "Describe your project here.",
    "",
    "## Data", "",
    "```{r load-data}",
    ...qmdChunk(c, templateRead(c), qmdData(c)),
    "```",
    "",
    "## Results", "", "```{r results}",
    ...qmdChunk(c, "# Your analysis output here", [exampleCode(c).model, "knitr::kable(coef(summary(results)), digits = 3)"]), "```",
    "",
    "## Maps & Figures", "", "```{r figures}",
    ...qmdChunk(c, `# knitr::include_graphics(file.path(OUT_FIGURES, "${figFile(c)}"))`,
      ["library(ggplot2)", ...exampleCode(c).plot, "p"]), "```",
    "",
    ...c.qSections.flatMap((h) => [`## ${h.replace(/^#+\s*/, "")}`, "", ""]),
    ...(c.qBib ? ["## References", "", "Cite an entry in `references.bib` with its key, such as @R-base.", "", "::: {#refs}", ":::", ""] : []),
  ].join("\n");
}

function genBib() {
  return [
    "% Get the entry for a package with toBibtex(citation(\"pkg\"))",
    "@Manual{R-base,",
    "  title = {R: A Language and Environment for Statistical Computing},",
    "  author = {{R Core Team}},",
    "  organization = {R Foundation for Statistical Computing},",
    "  address = {Vienna, Austria},",
    `  year = {${year()}},`,
    "  url = {https://www.R-project.org/}",
    "}",
    "",
  ].join("\n");
}

/* https://owner.github.io/repo/ */
const pagesUrl = (repo) => `https://${repo.split("/")[0].toLowerCase()}.github.io/${repo.split("/")[1]}/`;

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
    ...(c.rdBadges ? [badges.join(" "), ""] : []),
    `> Created: ${c.date}  `,
  ];
  const many = c.authors.length > 1;
  c.authors.forEach((a, i) => {
    const email = a.email ? ` <${a.email}>` : "", orcid = many && a.orcid ? ` (ORCID ${a.orcid})` : "";
    L.push(`> Author:  ${a.name}${email}${orcid}${i < c.authors.length - 1 ? "  " : ""}`);
    if (!many && a.orcid) L.push(`> ORCID:   ${a.orcid}`);
  });
  L.push(
    "",
    "## Overview", "",
    c.desc || "A short description of the project, its goals, and key outputs.", "",
    ...(c.ghRepo ? ["## Get the code", "", "```sh",
      `git clone https://github.com/${c.ghRepo}.git`, "```", ""] : []),
    ...(c.ghRepo && publishesReport(c) ? [`Read the report at <${pagesUrl(c.ghRepo)}>.`, ""] : []),
    ...(c.rdTree ? ["## Project Structure", "", "```", ...tree, "```", ""] : []),
    ...(c.steps.some((s) => s.note)
      ? ["## Steps", "", ...c.steps.map((s) => `- \`${s.file}\`: ${s.note || s.help}`), ""] : []),
    ...(isExample(c) ? [`The starter code runs on ${exampleData(c)}. Replace it with your own analysis.`, ""] : []),
  );
  if (c.rdRun) L.push(...readmeWorkflow(c));
  if (c.rdReqs) L.push(...readmeRequirements(c), "");
  if (c.readmeExtra) L.push(c.readmeExtra, "");
  L.push("## License", "");
  L.push(c.license === "none" ? "Unlicensed." : `${c.license}${isKept(c, "LICENSE") ? " — see [LICENSE](LICENSE)" : ""}`, "");
  return L.join("\n");
}

function readmeWorkflow(c) {
  const L = ["## Workflow", "", "Run scripts in numbered order:", ""];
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
  return L;
}

function readmeRequirements(c) {
  const L = ["## Requirements", "", `- R >= ${c.rver}`];
  if (c.quarto) L.push("- Quarto >= 1.3");
  if (c.uvr)    L.push("- `uvr` for package management (`uvr sync` to install packages)");
  if (c.renv)   L.push("- `renv` for package management (`renv::restore()` to install packages)");
  if (c.targets) L.push("- `targets` (+ `tarchetypes` if using Quarto) for the DAG pipeline");
  if (c.docker) L.push("- Docker (optional, for the containerised workflow)");
  if (c.devcontainer) L.push("- VS Code + Dev Containers extension, or GitHub Codespaces (optional)");
  if (c.lfs.length) L.push("- Git LFS (`git lfs install` once, before you clone)");
  return L;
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
    "DESCRIPTION": "project metadata and package list",
    ".gitattributes": "files that Git LFS stores",
    ".github/workflows/publish.yml": "puts the report on GitHub Pages",
    [`${d.scripts}/references.bib`]: "bibliography for the report",
    ".zenodo.json": "archival metadata for a DOI",
    ".Rprofile": "session defaults / renv autoload",
    ".Renviron": "environment variables (template)",
    "Makefile": "run the pipeline with `make`",
    "run.R": "run the whole pipeline with one Rscript",
    "_targets.R": "DAG pipeline, run with targets::tar_make()",
    "Dockerfile": "pinned rocker image",
    ".dockerignore": "files kept out of the Docker image",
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
      `Copyright (c) ${year()} ${c.licHolder || c.author}`, "",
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
    "CC0-1.0":    "https://creativecommons.org/publicdomain/zero/1.0/legalcode.txt",
  }[c.license];
  return [
    `${c.license} License`, "",
    ...(c.license === "CC0-1.0" ? [] : [`Copyright (c) ${year()} ${c.licHolder || c.author}`, ""]), // CC0 gives up copyright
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
    ...c.steps.map((s) => `\t@echo "    make ${s.make.padEnd(12)} ${s.help.replace(/["`\\]/g, "").replaceAll("$", "$$$$")}"`)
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
  if (step.from) return { target: targetNames(c)[step.from], param: step.from === "dl" ? "raw_path" : "input" };
  const from = step.id === "dl" ? null : (step.id !== "cl" && stepById(c, "cl")) || stepById(c, "dl");
  return from && { target: targetNames(c)[from.id], param: from.id === "cl" ? "clean" : "raw_path" };
}

function genTargetsFunctions(c) {
  const clean = c.spatial
    ? ["    clean_names() |>", "    st_transform(CRS_PROJ)"]
    : ["    clean_names()"];
  const plot = c.spatial
    ? ["p <- ggplot(clean) +", "  geom_sf(aes(fill = variable)) +",
       "  scale_fill_viridis_c() +", '  labs(title = "My Map", fill = "Value")']
    : ["p <- ggplot(clean, aes(x = x, y = y)) +", "  geom_point() +",
       '  labs(title = "My Chart")'];
  const bodies = {
    dl: c.dataUrl ? [...downloadLines(c), c.zipFile ? `file.path(DATA_RAW, "${c.rawFile}")` : "dest"].map((l) => "  " + l) : [
      `  dest <- file.path(DATA_RAW, "${c.rawFile}")`,
      `  # url <- "https://example.com/data.${c.spatial ? "geojson" : "csv"}"`,
      '  # download.file(url, dest, mode = "wb")',
      "  if (!file.exists(dest)) file.create(dest) # placeholder until download logic is added",
      "  dest",
    ],
    cl: [
      `  # raw <- ${readRaw(c)}`,
      "  # clean <- raw |>",
      ...clean.map((l) => "  #" + l.slice(3)),
      `  # ${writeClean(c)}`,
      "  # clean",
    ],
    mod: ["  # results <- lm(y ~ x, data = clean)", "  # results"],
    viz: [
      "  # library(ggplot2)",
      ...plot.map((l) => "  # " + l),
      `  out <- ${figPaths(c)}`,
      c.fig.also ? `  # for (f in out) ggsave(f, p, ${figArgs(c)})` : `  # ggsave(out, p, ${figArgs(c)})`,
      `  if (${c.fig.also ? "!all(file.exists(out))" : "!file.exists(out)"}) file.create(out) # placeholder until plotting logic is added`,
      "  out",
    ],
  };
  const custom = ["  # return the result of this step"];
  const ex = exampleCode(c);
  const exampleBodies = {
    dl: [`dest <- file.path(DATA_RAW, "data.${exampleIsSpatial(c) ? "geojson" : "csv"}")`, ...ex.download, "dest"],
    cl: [`raw <- ${inputOf(c, { id: "cl" }) ? ex.raw.replace(/file\.path\(DATA_RAW, "data\.\w+"\)/, "raw_path") : ex.raw}`, ...ex.clean, ...ex.write, "clean"],
    mod: [ex.model, "results"],
    viz: [...ex.plot, `out <- ${figPaths(c)}`,
      ...(c.fig.also ? ["for (f in out) {", ...saveFigure(c, "f").map((l) => " ".repeat(c.indentWidth) + l), "}"] : saveFigure(c, "out")), "out"],
  };
  const body = (s) => {
    if (c.starter === "blank") return [s.id === "dl" || s.id === "viz" ? "  character() # return the path of the file you write" : "  NULL # return the result of this step"];
    if (!isExample(c)) return bodies[s.id] || custom;
    // without a cleaning step, later steps clean the data they read
    const toPath = (l) => l.replace(/file\.path\(DATA_RAW, "data\.\w+"\)/, "raw_path");
    if (s.from) return [...(s.from === "dl" ? customInput(c, s).example.map(toPath) : []), `summary(${customInput(c, s).name})`].map((l) => "  " + l);
    const needsClean = s.id !== "dl" && s.id !== "cl" && !stepById(c, "cl");
    const input = needsClean ? exampleInput(c).map(toPath) : [];
    return [...input, ...(exampleBodies[s.id] || ["summary(clean)"])].map((l) => "  " + l);
  };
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
    ...(isExample(c) && stepById(c, "viz") && !hasPkg(c, "tidyverse") ? ["library(ggplot2)", ""] : []),
    ...c.steps.flatMap((s) => [
      ...(s.note ? [`# ${s.note}`] : []),
      `${s.name} <- function(${inputOf(c, s)?.param || ""}) {`, ...body(s), "}", "",
    ]),
  ].join("\n");
}

function genTargetsFile(c) {
  const names = targetNames(c);
  const pkgList = [...c.pkgs, ...c.customPkgs].filter((p) => p.load).map((p) => `"${p.lib}"`).join(", ");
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
    ...(c.tarError !== "stop" ? [`  error = "${c.tarError}",`] : []),
    ...(c.tarLean ? ['  memory = "transient",', "  garbage_collection = TRUE,"] : []),
    ...(c.tarWorkers > 1 ? [`  controller = crew::crew_controller_local(workers = ${c.tarWorkers}),`] : []),
    '  format = "rds"',
    ")",
    ""
  );
  const targets = c.steps.map((s) => {
    const args = [names[s.id], `${s.name}(${inputOf(c, s)?.target || ""})`];
    if (["dl", "viz"].includes(s.id)) args.push('format = "file"');
    if (s.pkgs.length) args.push(`packages = c(tar_option_get("packages"), ${s.pkgs.map((p) => JSON.stringify(p)).join(", ")})`);
    if (s.cue) args.push(`cue = tar_cue(mode = "${s.cue}")`);
    return `tar_target(${args.join(", ")})`;
  });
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
    ...(c.ignoreExtra ? ["# Project-specific", c.ignoreExtra, ""] : []),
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
  const remotes = c.customPkgs.filter((p) => p.remote).map((p) => `"${p.name}"`).join(", ");
  return [
    "# renv", "",
    "This project uses [renv](https://rstudio.github.io/renv/) to pin package",
    "versions for reproducibility.", "",
    "First time setup, run once in R from the project root:", "",
    "```r",
    'if (!requireNamespace("renv", quietly = TRUE)) install.packages("renv")',
    ...(remotes ? [`renv::install(c(${remotes})) # from GitHub`] : []),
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
    "# Your own values, which Git ignores",
    'if (file.exists(".Renviron.local")) readRenviron(".Renviron.local")',
    "",
    "# Quieter, friendlier defaults",
    "options(",
    "  stringsAsFactors = FALSE,",
    ...(c.noSci ? ["  scipen = 999,"] : []),
    '  warnPartialMatchArgs = TRUE,',
    ...(c.rWarn ? [`  warn = ${c.rWarn}, # ${c.rWarn === "1" ? "show warnings as they happen" : "turn warnings into errors"}`] : []),
    ...(c.cranRepo === "snapshot" && c.cranDate
      ? [`  # CRAN as it was on ${c.cranDate}`, `  repos = c(CRAN = "${cranUrl(c)}")`]
      : ["  # CI sets RSPM to a mirror with prebuilt binaries", `  repos = c(CRAN = Sys.getenv("RSPM", "${cranUrl(c)}"))`]),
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
    "",
    ...(c.rprofileExtra ? ["# Project-specific", c.rprofileExtra, ""] : [])
  );
  return L.join("\n");
}

function genRenviron(c) {
  return [
    "# .Renviron — environment variables for this project.",
    "# Do NOT commit real secrets. Put real values in .Renviron.local",
    "# (gitignored) or your system environment.",
    "",
    ...(c.envVars.length
      ? ["# Used by this project. Set them in .Renviron.local:", ...c.envVars.map((v) => `# ${v}=`)]
      : ["# Example:", "# DATA_API_KEY=replace-me", "# AWS_DEFAULT_REGION=us-east-1"]),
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
  if (c.aptPkgs.length) L.push(`    ${c.aptPkgs.join(" ")} \\`);
  L.push(
    "    && rm -rf /var/lib/apt/lists/*",
    "",
    "WORKDIR /project",
    ""
  );
  if (c.renv) {
    L.push(
      "# Restore the exact package versions from the lockfile",
      `RUN R -e "install.packages('renv', repos = '${cranUrl(c)}')"`,
      "COPY renv.lock renv.lock",
      'RUN R -e "renv::restore()"',
      ""
    );
  } else {
    const remotes = c.customPkgs.filter((p) => p.remote).map((p) => `'${p.name}'`).join(", ");
    const ids = c.pkgs.map((p) => `'${p.label}'`)
      .concat(c.customPkgs.filter((p) => !p.remote).map((p) => `'${p.name}'`))
      .concat(extraPackages(c).map((p) => `'${p}'`))
      .concat(c.targets ? ["'targets'", ...(c.quarto ? ["'tarchetypes'"] : []), ...(c.tarWorkers > 1 ? ["'crew'"] : [])] : [])
      .join(", ");
    L.push(
      "# Install packages directly (no renv lockfile)",
      `RUN R -e "install.packages(c(${ids}), repos = '${cranUrl(c)}')"`,
      ...(remotes
        ? [`RUN R -e "install.packages('remotes', repos = '${cranUrl(c)}'); remotes::install_github(c(${remotes}))"`] : []),
      ""
    );
  }
  L.push("COPY . .", "", dockerCmd(c), "");
  return L.join("\n");
}

/* what `COPY . .` leaves out: local secrets, Git history and files that R rebuilds */
function genDockerignore(c) {
  return [".git", ".Renviron.local", ".Rproj.user", ".Rhistory", ".RData", ".quarto",
    ...(c.renv ? ["renv/library", "renv/staging"] : []), ...(c.uvr ? [".uvr"] : []), ...(c.targets ? ["_targets"] : []), ""].join("\n");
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
    `  ${templateRead(c)}`,
    "  # expect_equal(anyDuplicated(clean), 0)",
    "  expect_true(TRUE)  # replace with a real assertion",
    "})",
    "",
  ].join("\n");
}

const isLinter = (name) => /^[a-z]\w*_linter$/.test(name);

function genLintr(c) {
  const off = [...new Set([...c.lintOff.filter(isLinter), "commented_code_linter"])];
  return [
    "linters: linters_with_defaults(",
    ...(off.includes("line_length_linter") ? [] : [`    line_length_linter(${c.lineWidth}),`]),
    ...(off.includes("object_name_linter") ? [] : [`    object_name_linter(c("${c.nameStyle}", "symbols")),`]),
    ...off.map((name, i) => `    ${name} = NULL${i < off.length - 1 ? "," : ""}`),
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
    ...(c.maxFileMb === 0.5 ? [] : [`        args: ["--maxkb=${Math.round(c.maxFileMb * 1000)}"]`]), // 500 KB is the hook's own limit
    "",
  );
  return L.join("\n");
}

/* best-effort split of "First Last" */
function splitName(name) {
  const parts = name.split(/\s+/), family = parts.pop();
  return { given: parts.join(" "), family };
}

function genCitation(c) {
  const L = [
    "cff-version: 1.2.0",
    'message: "If you use this project, please cite it as below."',
    `title: "${c.name}"`,
    "type: software",
    "authors:",
  ];
  c.authors.forEach((a) => {
    const { given, family } = splitName(a.name);
    L.push(...(given ? [`  - given-names: "${given}"`, `    family-names: "${family}"`] : [`  - name: "${a.name}"`]));
    if (a.email) L.push(`    email: "${a.email}"`);
    if (a.orcid) L.push(`    orcid: "https://orcid.org/${a.orcid}"`);
  });
  if (c.ghRepo) L.push(`repository-code: "https://github.com/${c.ghRepo}"`);
  L.push(`date-released: "${c.date}"`);
  if (c.license !== "none") L.push(`license: ${c.license}`);
  if (c.keywords.length) L.push("keywords:", ...c.keywords.map((k) => `  - ${JSON.stringify(k)}`));
  if (c.desc) L.push(`abstract: "${c.desc.replace(/"/g, "'")}"`);
  L.push("");
  return L.join("\n");
}

function genDataDictCsv(c) {
  const file = c.cleanFmt ? cleanFile(c) : `${c.cleanName}.csv`;
  return [
    "file,variable,type,units,description",
    `${file},id,integer,,unique record identifier`,
    `${file},date,date,YYYY-MM-DD,observation date`,
    `${file},value,double,,measured value`,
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
    "- Source(s): " + (c.dataUrl && !isExample(c) ? `<${c.dataUrl}>` : "_describe where the raw data came from_"),
    "- Retrieved: _date / script_",
    "- License / terms of use: _note any restrictions_",
    "",
  ].join("\n");
}

/* every package the workflow needs, for runs before a lockfile exists */
function projectPackages(c) {
  const p = [...c.pkgs.map((x) => x.label), ...(c.customPkgs || []).map((x) => x.name), "here", "ggplot2"];
  p.push(...extraPackages(c));
  if (c.targets) p.push("targets");
  if (c.targets && c.tarWorkers > 1) p.push("crew");
  if (c.targets && c.quarto) p.push("tarchetypes", "quarto");
  if (c.quarto) p.push("rmarkdown");
  if (c.testthat) p.push("testthat");
  if (c.lintr) p.push("lintr");
  return [...new Set(p)];
}

const ciPackages = (c) => [...projectPackages(c), "sessioninfo"].map((n) => (n.includes("/") ? n : `any::${n}`));

/* the example can run end to end; a template only has comments to run */
function ciRunLines(c, script) {
  if (c.targets) return ["Rscript -e 'targets::tar_make()'"];
  const dir = projDirs(c).scripts;
  return [
    ...(isExample(c) ? c.steps : [script]).map((s) => `Rscript -e 'source("${dir}/${s.file}")'`),
    ...(isExample(c) && c.quarto ? [`quarto render ${dir}/${reportFile(c)}`] : []),
  ];
}

/* a name with a wildcard needs quotes in YAML */
const ciBranches = (c) => [...new Set([...(c.ciBranch.length ? c.ciBranch : ["main", "master"]), c.branch].filter(Boolean))]
  .map((b) => (/^[\w./-]+$/.test(b) ? b : JSON.stringify(b))).join(", ");

/* the steps that get R, the packages and Quarto ready */
function ciInstall(c, version) {
  const lock = c.uvr ? "uvr.lock" : c.renv ? "renv.lock" : "";
  const steps = [
    "      - uses: actions/checkout@v4",
    ...(c.lfs.length ? ["        with:", "          lfs: true"] : []),
    "      - uses: r-lib/actions/setup-r@v2",
    "        with:",
    ...(version ? [`          r-version: ${version}`] : []),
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
  if (c.quarto) {
    steps.push("      - uses: quarto-dev/quarto-actions/setup@v2",
      ...(["pdf", "both"].includes(c.quartoFmt) ? ["        with:", "          tinytex: true"] : []));
  }
  return steps;
}

const CI_CRON = { daily: "* * *", weekly: "* * 1", monthly: "1 * *" };

function genCI(c) {
  const cid = projDirs(c);
  const ciScript = stepById(c, "cl") || c.steps[0];
  const os = { ubuntu: ["ubuntu-latest"], mac: ["ubuntu-latest", "macos-latest"], all: ["ubuntu-latest", "macos-latest", "windows-latest"] }[c.ciOs];
  const rs = { release: ["release"], min: [c.rver], both: [c.rver, "release"] }[c.ciR];
  const matrix = os.length > 1 || rs.length > 1;
  const single = c.ciR === "min" ? `"${c.rver}"` : "";
  const skipDocs = c.ciSkipDocs ? ['    paths-ignore: ["**.md"]'] : [];
  const steps = [
    "name: pipeline", "",
    "on:",
    "  push:",
    `    branches: [${ciBranches(c)}]`,
    ...skipDocs,
    ...(c.ciPR ? ["  pull_request:", ...skipDocs] : []),
    "  workflow_dispatch:",
    ...(c.ciWeekly ? ["  schedule:", `    - cron: "17 ${c.ciHour} ${CI_CRON[c.ciFreq] || CI_CRON.weekly}"`] : []), "",
    "permissions:",
    "  contents: read", "",
    ...(c.ciCancel ? ["concurrency:", "  group: ${{ github.workflow }}-${{ github.ref }}", "  cancel-in-progress: true", ""] : []),
    "jobs:",
    "  run:",
    ...(matrix ? ["    strategy:", "      fail-fast: false", "      matrix:",
      `        os: [${os.join(", ")}]`, `        r: [${rs.map((v) => `"${v}"`).join(", ")}]`] : []),
    `    runs-on: ${matrix ? "${{ matrix.os }}" : os[0]}`,
    ...(c.ciTimeout === 360 ? [] : [`    timeout-minutes: ${c.ciTimeout}`]), // 360 is GitHub's own limit
    ...(os.length > 2 ? ["    defaults:", "      run:", "        shell: bash"] : []),
    "    steps:",
    ...ciInstall(c, matrix ? "${{ matrix.r }}" : single),
  ];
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
      ...(c.ciLint ? ["        env:", '          LINTR_ERROR_ON_LINT: "true"'] : []),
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
    ...ciRunLines(c, ciScript).map((l) => `          ${l}`),
    ...(c.ciArtifacts ? [
      "      - name: Keep outputs",
      "        uses: actions/upload-artifact@v4",
      "        with:",
      `          name: outputs${matrix ? "-${{ matrix.os }}-${{ matrix.r }}" : ""}`,
      `          path: ${cid.outputs}/`,
      "          if-no-files-found: ignore",
      ...(c.ciKeepDays === 90 ? [] : [`          retention-days: ${c.ciKeepDays}`])] : [])
  );
  return steps.join("\n") + "\n";
}

/* renders the report and puts it on GitHub Pages */
function genPublish(c) {
  const dir = projDirs(c).scripts, report = reportFile(c), base = `${dir}/${report.replace(/\.qmd$/, "")}`;
  const run = c.targets ? ["Rscript -e 'targets::tar_make()'"]
    : [...c.steps.map((s) => `Rscript -e 'source("${dir}/${s.file}")'`), `quarto render ${dir}/${report} --to html`];
  return [
    "name: publish report", "",
    "on:",
    "  push:",
    `    branches: [${ciBranches(c)}]`,
    "  workflow_dispatch:", "",
    "permissions:",
    "  contents: read",
    "  pages: write",
    "  id-token: write", "",
    "concurrency:",
    "  group: pages",
    "  cancel-in-progress: false", "",
    "jobs:",
    "  publish:",
    "    environment:",
    "      name: github-pages",
    "      url: ${{ steps.deploy.outputs.page_url }}",
    "    runs-on: ubuntu-latest",
    ...(c.ciTimeout === 360 ? [] : [`    timeout-minutes: ${c.ciTimeout}`]),
    "    steps:",
    ...ciInstall(c, c.ciR === "min" ? `"${c.rver}"` : ""),
    "      - name: Render",
    "        run: |",
    ...[...run, "mkdir _site", `cp ${base}.html _site/index.html`,
      `if [ -d ${base}_files ]; then cp -R ${base}_files _site/; fi`].map((l) => `          ${l}`),
    "      # needs Settings > Pages > Source set to GitHub Actions",
    "      - uses: actions/configure-pages@v5",
    "      - uses: actions/upload-pages-artifact@v3",
    "        with:",
    "          path: _site",
    "      - id: deploy",
    "        uses: actions/deploy-pages@v4",
    "",
  ].join("\n");
}

const genGitattributes = (c) => ["# Git LFS", ...c.lfs.map((p) => `${p.replace(/\s/g, "[[:space:]]")} filter=lfs diff=lfs merge=lfs -text`), ""].join("\n");

/* DESCRIPTION has its own names for licenses */
const DCF_LICENSE = { "MIT": "MIT + file LICENSE", "Apache-2.0": "Apache License (>= 2)", "GPL-3.0": "GPL-3", "CC-BY-4.0": "CC BY 4.0", "CC0-1.0": "CC0" };

function genDescription(c) {
  const pkg = c.slug.replace(/[^A-Za-z0-9]+/g, ".").replace(/^[^A-Za-z]+/, "");
  const people = c.authors.filter((a) => a.name).map((a, i) => {
    const { given, family } = splitName(a.name);
    const args = [`"${given}"`, `"${family}"`, ...(a.email ? [`email = "${a.email}"`] : []),
      `role = ${i ? '"aut"' : 'c("aut", "cre")'}`, ...(a.orcid ? [`comment = c(ORCID = "${a.orcid}")`] : [])];
    return `    person(${args.join(", ")})`;
  });
  const pkgs = projectPackages(c), remotes = pkgs.filter((p) => p.includes("/"));
  const names = [...new Set(pkgs.map((p) => p.split(/[@#]/)[0].split("/").pop()))].sort(byName);
  const list = (items) => items.map((n, i) => `    ${n}${i < items.length - 1 ? "," : ""}`);
  return [
    `Package: ${pkg.length > 1 ? pkg : "my.project"}`,
    `Title: ${c.name || "My Project"}`,
    "Version: 0.0.1",
    ...(people.length ? ["Authors@R: c(", people.join(",\n"), "  )"] : []),
    `Description: ${c.desc || "Describe your project here."}`,
    ...(DCF_LICENSE[c.license] ? [`License: ${DCF_LICENSE[c.license]}`] : []),
    "Encoding: UTF-8",
    "Depends:", `    R (>= ${c.rver})`,
    "Imports:", ...list(names),
    ...(remotes.length ? ["Remotes:", ...list(remotes)] : []),
    "",
  ].join("\n");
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

function genDependabot(c) {
  return [
    "version: 2",
    "updates:",
    "  - package-ecosystem: \"github-actions\"",
    "    directory: \"/\"",
    "    schedule:",
    `      interval: "${c.depFreq}"`,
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
  const licMap = { "MIT": "MIT", "Apache-2.0": "Apache-2.0", "GPL-3.0": "GPL-3.0-only", "CC-BY-4.0": "CC-BY-4.0", "CC0-1.0": "CC0-1.0" };
  const creators = c.authors.map((a) => {
    const { given, family } = splitName(a.name);
    return { name: given ? `${family}, ${given}` : a.name, ...(a.orcid ? { orcid: a.orcid } : {}) };
  });
  const obj = {
    title: c.name,
    description: c.desc || "A reproducible R research project.",
    upload_type: "software",
    creators,
    ...(c.keywords.length ? { keywords: c.keywords } : {}),
  };
  if (c.license !== "none" && licMap[c.license]) obj.license = licMap[c.license];
  return JSON.stringify(obj, null, 2) + "\n";
}

/* ── assemble the file map ───────────────────────────────────────────── */
/* every file the settings ask for, before edits and with left-out files */
/* attaches a step's own packages right after config.R */
const addLibraries = (script, pkgs) => script.replace(/^source\(.*$/m, (line) => [line, ...pkgs.map((p) => `library(${p})`)].join("\n"));

function generateFiles(c) {
  const f = {};
  const fd = projDirs(c);
  const scripts = { dl: genDownloadScript, cl: genCleanScript, mod: genModelScript, viz: genVizScript };
  f[`${c.slug}.Rproj`] = genRproj(c);
  f["R/config.R"] = genConfig(c);
  c.steps.forEach((s) => { f[`${fd.scripts}/${s.file}`] = addLibraries((scripts[s.id] || genCustomScript)(c, s), s.pkgs); });
  if (c.quarto) f[`${fd.scripts}/${reportFile(c)}`] = genQmd(c);
  if (c.quarto && c.qBib) f[`${fd.scripts}/references.bib`] = genBib();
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
  if (c.docker) { f["Dockerfile"] = genDockerfile(c); f[".dockerignore"] = genDockerignore(c); }
  if (c.testthat) {
    f["tests/testthat.R"] = genTestthatRunner();
    f["tests/testthat/test-clean.R"] = genTestthatTest(c);
  }
  if (c.lintr) f[".lintr"] = genLintr(c);
  if (c.air) f["air.toml"] = genAirToml(c);
  if (c.lintr || c.air) f[".editorconfig"] = genEditorconfig(c);
  if (c.precommit) f[".pre-commit-config.yaml"] = genPrecommit(c);
  if (c.lfs.length) f[".gitattributes"] = genGitattributes(c);
  if (c.description) f["DESCRIPTION"] = genDescription(c);
  if (c.citation) f["CITATION.cff"] = genCitation(c);
  if (c.datadict) {
    f[`${fd.data}/data_dictionary.csv`] = genDataDictCsv(c);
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
    if (publishesReport(c)) f[".github/workflows/publish.yml"] = genPublish(c);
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
    f[".github/dependabot.yml"] = genDependabot(c);
  }
  Object.entries(c.ownFiles).forEach(([key, text]) => { f[ownPath(c, key)] = text; });
  if (f["README.md"] !== undefined) return f; // the user's own README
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
    toast("Zip downloaded", showNextSteps, `${icon("list-checks")}Next steps`);
  } catch (e) {
    showError("Could not build the zip: " + e.message);
  } finally {
    btn.disabled = false;
  }
}

/* ── what to do after the download ───────────────────────────────────── */
function installCode(c) {
  const all = projectPackages(c), cran = all.filter((p) => !p.includes("/")), remotes = all.filter((p) => p.includes("/"));
  const list = (names) => `c(${names.map((p) => JSON.stringify(p)).join(", ")})`;
  if (c.uvr) return ["Install the packages", `uvr init\nuvr add ${cran.join(" ")}`];
  if (c.renv) {
    return ["In R, install and pin the packages",
      ['install.packages("renv")', ...(remotes.length ? [`renv::install(${list(remotes)})`] : []), "renv::init()"].join("\n")];
  }
  return ["In R, install the packages",
    [`install.packages(${list(cran)})`, ...(remotes.length ? ['install.packages("remotes")', `remotes::install_github(${list(remotes)})`] : [])].join("\n")];
}

function runCode(c, files) {
  if (c.targets) return "Rscript -e 'targets::tar_make()'";
  if ("Makefile" in files) return "make all";
  return "run.R" in files ? "Rscript run.R" : "";
}

/* [title, commands], in order */
function nextSteps(c) {
  const run = runCode(c, buildFiles(c));
  return [
    ["Unzip it and open the folder", `unzip ${c.slug}.zip\ncd ${c.slug}`],
    installCode(c),
    ...(run ? [["Run the pipeline", run]] : []),
    ["Put it under Git", `git init -b main\n${c.lfs.length ? "git lfs install\n" : ""}git add .\ngit commit -m "Start project"`],
  ];
}

function showNextSteps() {
  $("#nextList").innerHTML = nextSteps(readConfig()).map(([title, code]) =>
    `<li><div><b>${title}</b><button type="button" class="btn btn-sm" aria-label="Copy: ${title}">${icon("copy")}Copy</button></div><pre>${escHtml(code)}</pre></li>`).join("");
  $("#nextDialog").showModal();
}

function initNextSteps() {
  const box = $("#nextDialog");
  $("#nextClose").addEventListener("click", () => box.close());
  box.addEventListener("click", (e) => {
    if (e.target === box) box.close();
    const btn = e.target.closest("#nextList button");
    if (btn) void copyText($("pre", btn.closest("li")).textContent, "Copied", btn);
  });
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
  setPane("form");
  el.closest("details").open = true;
  if (el.type === "text") el.setAttribute("aria-invalid", "true");
  el.scrollIntoView({ block: "center", behavior: "instant" });
  el.focus({ preventScroll: true });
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
  if (/\.(ya?ml|cff|Rproj)$|^DESCRIPTION$/.test(base)) return GRAMMARS.yaml;
  if (/\.json$/.test(base)) return GRAMMARS.json;
  if (base === "Makefile") return GRAMMARS.make;
  if (/^(Dockerfile|\.gitignore|\.gitattributes|\.Renviron|\.editorconfig)$|\.toml$/.test(base)) return GRAMMARS.sh;
  return null;
}

/* a line that ends in a long row of = or -, in highlighted HTML */
const isRule = (html) => /={30}$|-{30}$/.test(html.replace("</span>", ""));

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
  return html.replace(/\n$/, "").split("\n")
    .map((l) => `<span class="ln${isRule(l) ? " is-rule" : ""}">${l}\n</span>`).join("");
}

/* line by line: [" ", "-" or "+", text]. A longest common subsequence, after
 * the matching start and end are set aside */
function diffLines(before, after) {
  const a = before.split("\n"), b = after.split("\n");
  let head = 0, tail = 0;
  while (head < a.length && head < b.length && a[head] === b[head]) head++;
  while (tail < a.length - head && tail < b.length - head && a.at(-1 - tail) === b.at(-1 - tail)) tail++;
  const same = (list) => list.map((l) => [" ", l]);
  return [...same(a.slice(0, head)), ...diffMiddle(a.slice(head, a.length - tail), b.slice(head, b.length - tail)),
    ...same(a.slice(a.length - tail))];
}

function diffMiddle(x, y) {
  const removed = (list) => list.map((l) => ["-", l]), added = (list) => list.map((l) => ["+", l]);
  if (x.length * y.length > 4e6) return [...removed(x), ...added(y)]; // too long to compare
  const len = Array.from({ length: x.length + 1 }, () => new Uint32Array(y.length + 1));
  for (let i = x.length - 1; i >= 0; i--) {
    for (let j = y.length - 1; j >= 0; j--) len[i][j] = x[i] === y[j] ? len[i + 1][j + 1] + 1 : Math.max(len[i + 1][j], len[i][j + 1]);
  }
  const out = [];
  let i = 0, j = 0;
  while (i < x.length && j < y.length) {
    if (x[i] === y[j]) { out.push([" ", x[i++]]); j++; }
    else if (len[i + 1][j] >= len[i][j + 1]) out.push(["-", x[i++]]);
    else out.push(["+", y[j++]]);
  }
  return [...out, ...removed(x.slice(i)), ...added(y.slice(j))];
}

const DIFF_CLASS = { "-": " is-del", "+": " is-add", " ": "" };
const diffHtml = (before, after) => diffLines(before, after)
  .map(([kind, l]) => `<span class="ln${DIFF_CLASS[kind]}">${kind} ${escHtml(l)}\n</span>`).join("");

/* ── one view at a time on small screens ─────────────────────────────────
 * style.css uses the same widths. Wider windows ignore data-pane.
 * ----------------------------------------------------------------------- */
const narrow = matchMedia("(max-width: 860px)"), phone = matchMedia("(max-width: 560px)");
let formScroll = 0;

/* On small screens each view is a browser history entry, so the phone's own
 * back button goes back one view and does not leave the page. */
const pushView = (pane, file = false) => history.pushState({ pane, file }, "", "#builder");

function setPane(name, { push = true } = {}) {
  const was = document.body.dataset.pane;
  if (was === name) return;
  if (was === "form") formScroll = scrollY;
  document.body.dataset.pane = name;
  $$(".panes button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.pane === name)));
  if (!narrow.matches) return;
  if (push) pushView(name);
  if (name === "form") { scrollTo({ top: formScroll, behavior: "instant" }); return; }
  $('.panes [data-pane="files"]').classList.remove("has-news");
  $("#preview").classList.remove("show-file");
  showInTree();
}

/* phones show the file list or one file */
function showFile() {
  const box = $("#preview");
  if (phone.matches && !box.classList.contains("show-file")) pushView("files", true);
  box.classList.add("show-file");
}

function showFileList() {
  $("#preview").classList.remove("show-file");
  showInTree();
  $("#fileTree [aria-current]")?.focus({ preventScroll: true });
}

function initPanes() {
  document.body.dataset.pane = "form";
  $$(".panes button").forEach((b) => b.addEventListener("click", () => {
    // a second tap on Files goes back to the list
    if (b.dataset.pane !== document.body.dataset.pane) setPane(b.dataset.pane);
    else if (b.dataset.pane === "files" && phone.matches) showFileList();
  }));
  addEventListener("popstate", ({ state }) => {
    setPane(state?.pane || "form", { push: false });
    if (state?.file) $("#preview").classList.add("show-file");
    else if ($("#preview").classList.contains("show-file")) showFileList();
  });
  $$("#cfgForm .sec").forEach((sec) => {
    if (narrow.matches && sec.dataset.sec !== "project") sec.open = false;
    // its heading sticks to the top, so closing it from far down would leave the page further on
    $("summary", sec).addEventListener("click", () => {
      if (narrow.matches && sec.open && sec.getBoundingClientRect().top < 0) sec.scrollIntoView({ behavior: "instant" });
    });
  });
}

/* ── live preview ────────────────────────────────────────────────────── */
const view = { files: {}, keys: {}, selected: "R/config.R", closed: new Set(), editing: false, filter: "", follow: true, diff: false, pick: false };

const byName = (a, b) => a.localeCompare(b);
const isKeep = (p) => p.endsWith(".gitkeep");

const isOwn = (key) => key?.startsWith("own:");
/* what a file says now: the user's own text, a hand edit, or the generated text */
const textOf = (path) => edits[view.keys[path]] ?? view.files[path] ?? "";

/* one letter would match every file, so code search starts at 2 */
const hasText = (text) => view.filter.length > 1 && text.toLowerCase().includes(view.filter);

function renderFold() {
  const btn = $("#foldBtn"), open = !!$("#fileTree details[open]"), label = open ? "Close all folders" : "Open all folders";
  btn.innerHTML = icon(open ? "chevrons-down-up" : "chevrons-up-down");
  btn.title = label;
  btn.setAttribute("aria-label", label);
}

/* the icon for a file, from its name */
function fileIcon(name) {
  if (/\.(R|qmd)$/.test(name)) return "file-code";
  if (/\.(md|bib|txt)$/i.test(name)) return "file-text";
  if (/\.(csv|tsv)$/i.test(name)) return "file-spreadsheet";
  if (name.startsWith("LICENSE")) return "scale";
  if (/^(Makefile|Dockerfile)$/.test(name)) return "terminal";
  return /^\.|\.(ya?ml|json|toml|cff|Rproj)$|^DESCRIPTION$/.test(name) ? "file-cog" : "file";
}

/* a box that puts files in or out of the project. Files that others call stay in */
const canPick = (path) => !isKeep(path) && !isRequired(view.keys[path]);
const pickable = (prefix = "") => Object.keys(view.files).filter((p) => (p === prefix || ((!prefix || prefix.endsWith("/")) && p.startsWith(prefix))) && canPick(p) && isShown(p));
// by name only while choosing: clearing every match must not take a file that just mentions the word
const isShown = (p) => p.toLowerCase().includes(view.filter) || (!view.pick && hasText(textOf(p)));
const isIn = (path) => !skipped.includes(view.keys[path]);

function pickBox(prefix, name) {
  const free = pickable(prefix), on = free.every(isIn);
  return `<input type="checkbox" data-pick="${escHtml(prefix)}"${on ? " checked" : ""}${free.length ? "" : ' disabled title="Needed by the project"'} aria-label="Include ${escHtml(name)}" />`;
}

/* a folder that holds no files has no box */
const folderBox = (dir) => (Object.keys(view.files).some((p) => p.startsWith(dir) && !isKeep(p)) ? pickBox(dir, `all of ${dir}`) : "");

function renderPicks() {
  const all = $("#pickAll"), files = Object.keys(view.files).filter((p) => !isKeep(p) && isShown(p)), free = pickable();
  all.hidden = !view.pick;
  const box = $("input", all);
  box.disabled = !free.length;
  box.checked = free.every(isIn); // a click on a mixed box takes everything
  box.indeterminate = free.some(isIn) && !free.every(isIn);
  $("span", all).textContent = `${files.filter(isIn).length} of ${files.length} files${view.filter ? " in this search" : ""}`;
  $$("#fileTree [data-pick]").forEach((el) => {
    const free = pickable(el.dataset.pick);
    el.indeterminate = free.some(isIn) && !free.every(isIn);
  });
}

function pickFiles(prefix, on) {
  const keys = pickable(prefix).map((p) => view.keys[p]);
  skipped = skipped.filter((k) => !keys.includes(k));
  if (!on) skipped.push(...keys);
  refreshPreview(); // the README tree lists only the files that are kept
  $(`#fileTree [data-pick="${CSS.escape(prefix)}"]`)?.focus({ preventScroll: true });
}

function initPick() {
  $("#pickBtn").addEventListener("click", (e) => {
    view.pick = !view.pick;
    e.currentTarget.setAttribute("aria-pressed", String(view.pick));
    $("#fileFilter").placeholder = view.pick ? "Search file names" : "Search files and code";
    renderTree();
  });
  $("#pickAll input").addEventListener("change", (e) => pickFiles("", e.target.checked));
  $("#fileTree").addEventListener("change", (e) => {
    if ("pick" in e.target.dataset) pickFiles(e.target.dataset.pick, e.target.checked);
  });
}

function renderTree(added = [], updated = []) {
  const root = { dirs: {}, files: [] };
  const shown = Object.keys(view.files).filter(isShown);
  shown.forEach((path) => {
    const parts = path.split("/"), file = parts.pop();
    let node = root;
    parts.forEach((d) => (node = node.dirs[d] ??= { dirs: {}, files: [] }));
    if (file !== ".gitkeep") node.files.push(file);
  });
  const draw = (node, prefix) => {
    const dirs = Object.keys(node.dirs).sort(byName).map((d) => {
      const path = `${prefix}${d}`;
      const open = view.closed.has(path) && !view.filter ? "" : " open";
      return `<details data-dir="${escHtml(path)}"${open}><summary>${view.pick ? folderBox(path + "/") : ""}${icon("folder", "when-closed")}${icon("folder-open", "when-open")}<span>${escHtml(d)}</span></summary><div>${draw(node.dirs[d], path + "/")}</div></details>`;
    });
    const files = node.files.sort(byName).map((f) => {
      const path = prefix + f;
      const row = `<button type="button" data-path="${escHtml(path)}"${path === view.selected ? ' aria-current="true"' : ""}` +
        ` class="${added.includes(path) ? "is-new " : ""}${updated.includes(path) ? "is-upd " : ""}${skipped.includes(view.keys[path]) ? "is-out" : ""}">${icon(fileIcon(f))}<span>${escHtml(f)}</span>` +
        `${view.keys[path] in edits ? '<span class="tag">edited</span>' : ""}${isOwn(view.keys[path]) ? '<span class="tag">yours</span>' : ""}</button>`;
      return view.pick ? `<div class="pick-row">${pickBox(path, path)}${row}</div>` : row;
    });
    return dirs.concat(files).join("") || '<span class="none">empty</span>';
  };
  const tree = $("#fileTree"), top = tree.scrollTop;
  tree.innerHTML = shown.length ? draw(root, "") : '<span class="none">No file matches.</span>';
  tree.scrollTop = top;
  renderPicks();
  renderFold();
}

/* `before`: the previous text of this file, to mark the lines that changed */
function renderFile(before) {
  const key = view.keys[view.selected], out = skipped.includes(key);
  const text = textOf(view.selected);
  if (out) view.editing = false;
  $("#filePath").textContent = view.selected;
  const pre = $("#fileView"), box = $("#fileEdit");
  pre.hidden = view.editing;
  box.hidden = !view.editing;
  if (view.editing) {
    if (box.value !== text) box.value = text;
  } else if (view.diff && key in edits && !out) {
    pre.innerHTML = diffHtml(view.files[view.selected], text);
    $(".is-del, .is-add", pre)?.scrollIntoView({ block: "center", behavior: "instant" });
  } else {
    pre.innerHTML = highlight(text, view.selected);
    if (hasText(text)) $$(".ln", pre).forEach((l) => l.classList.toggle("is-hit", hasText(l.textContent)));
    if (before !== undefined && before !== text) markChanges(pre, before, text);
    // a tab stop only when there is something to scroll with the keyboard
    pre.tabIndex = pre.scrollHeight > pre.clientHeight || pre.scrollWidth > pre.clientWidth ? 0 : -1;
  }
  pre.classList.toggle("is-out", out);
  pre.classList.toggle("is-diff", view.diff && key in edits && !out);
  renderFileTools(key, out);
}

function renderFileTools(key, out) {
  const edited = key in edits;
  $("#editBtn").hidden = out;
  $("#editBtn").innerHTML = view.editing ? `${icon("check")}Done` : `${icon("pencil")}Edit`;
  $("#skipBtn").hidden = isRequired(key) && !out;
  $("#skipBtn").innerHTML = out ? `${icon("eye")}Put back` : `${icon("eye-off")}Leave out`;
  if (isOwn(key) && !out) $("#skipBtn").innerHTML = `${icon("trash-2")}Delete`;
  $("#fileNote").hidden = !out && !edited;
  $("#fileNoteText").textContent = out
    ? "Left out of the download and the repository."
    : "Edited by hand. Settings no longer change this file.";
  $("#revertBtn").hidden = out || !edited;
  $("#diffBtn").hidden = out || !edited || view.editing;
  $("#diffBtn").textContent = view.diff ? "Hide changes" : "Show changes";
}

function markChanges(pre, before, text) {
  const old = new Map();
  before.split("\n").forEach((l) => old.set(l, (old.get(l) || 0) + 1));
  const rows = $$(".ln", pre), lines = text.split("\n");
  const changed = rows.filter((_, i) => {
    const left = old.get(lines[i]) || 0;
    old.set(lines[i], left - 1);
    return left <= 0;
  });
  changed.forEach((row) => row.classList.add("is-changed"));
  if (!changed.length) return;
  const box = pre.getBoundingClientRect(), at = changed[0].getBoundingClientRect();
  if (at.top < box.top || at.bottom > box.bottom) pre.scrollTop += at.top - box.top - box.height / 3;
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
  if (isOwn(key)) {
    ownFiles[key.slice(4)] = text;
    view.files[view.selected] = text;
  } else if (text === view.files[view.selected]) delete edits[key];
  else edits[key] = text;
  if (had !== key in edits) { renderTree([]); renderFile(); }
  renderCount();
  recordHistory(`edit:${key}`);
  saveState(getFormState());
  document.dispatchEvent(new Event("setup-change"));
}

/* the open file, unless the change only touched others */
function fileToShow(added, updated) {
  if (added.length) return added[0];
  if (!updated.length || updated.includes(view.selected)) return view.selected;
  return updated.find((p) => p !== "README.md") || updated[0];
}

function showInTree() {
  const tree = $("#fileTree"), row = $("[aria-current]", tree);
  if (!row) return;
  const box = tree.getBoundingClientRect(), at = row.getBoundingClientRect();
  if (at.top < box.top || at.bottom > box.bottom) tree.scrollTop += at.top - box.top - tree.clientHeight / 2;
}

/* a dot on the Files button when a setting changed a file out of sight */
function markNews(changed) {
  if (changed && $("#cfgForm").offsetParent) $('.panes [data-pane="files"]').classList.add("has-news");
}

/* shows the parts of the form that depend on other choices */
function showFields(c) {
  const shown = { crsFs: c.spatial, reportFields: c.quarto, htmlFields: c.quarto && ["html", "both"].includes(c.quartoFmt),
    ciFields: c.github, ignoreField: c.github, dockerFields: c.docker, aptField: c.docker, styleFields: c.lintr || c.air, nameStyleField: c.lintr,
    conflictField: hasPkg(c, "conflicted"), attachGroup: c.pkgs.length > 0, tocSideField: c.qToc,
    pdfFields: c.quarto && ["pdf", "both"].includes(c.quartoFmt), holderField: !["none", "CC0-1.0"].includes(c.license),
    rprofileFields: c.rprofile, workerField: hasFuture(c), targetsFields: c.targets, tocField: c.qToc, cranDateField: c.cranRepo === "snapshot",
    ciFreqField: c.ciWeekly, ciHourField: c.ciWeekly, keepDaysField: c.ciRun && c.ciArtifacts, depField: c.ghTemplates,
    lintOffField: c.lintr, maxFileField: c.precommit, lfsField: c.lfs.length > 0 || $("#useLfs").checked };
  $("#cranNote").textContent = c.rprofile || c.docker ? "Written to .Rprofile and the Dockerfile" : "Has no effect until .Rprofile or Dockerfile is on";
  Object.entries(shown).forEach(([id, on]) => { $(`#${id}`).hidden = !on; });
  Object.values(TOGGLES).flat().filter((t) => t.needs).forEach((t) => {
    $(`#${t.id}`).closest(".opt").hidden = !isMet(t);
  });
}

/* `reveal`: open the first file that this change added. `tag` groups typing in
 * one field into one undo step. `follow`: when the open file did not change,
 * open one that did. */
function refreshPreview({ reveal = false, tag = "", follow = false } = {}) {
  const c = readConfig();
  const before = new Map(Object.keys(view.files).map((p) => [view.keys[p], textOf(p)]));
  const known = new Set(Object.values(view.keys)), oldKey = view.keys[view.selected];
  view.files = generateFiles(c);
  view.keys = Object.fromEntries(Object.keys(view.files).map((p) => [p, fileKey(c, p)]));
  const paths = Object.keys(view.files);
  const added = known.size ? paths.filter((p) => !isKeep(p) && !known.has(view.keys[p])) : [];

  const updated = paths.filter((p) => before.has(view.keys[p]) && before.get(view.keys[p]) !== textOf(p));

  const old = view.selected;
  view.selected = paths.find((p) => view.keys[p] === oldKey) || "R/config.R";
  if (view.follow) view.selected = fileToShow(reveal ? added : [], follow ? updated : []);
  if (view.keys[view.selected] !== oldKey) view.editing = view.diff = false;
  renderTree(added, follow ? updated : []);
  renderFile(follow ? before.get(view.keys[view.selected]) : undefined);
  if (view.selected !== old) {
    showInTree();
    if (!$(".is-changed")) $("#fileView").scrollTop = 0;
  }

  if (follow) markNews(added.length + updated.length);

  $("#slugEcho").textContent = c.slug;
  renderCount();

  showFields(c);
  const on = [...c.steps];
  $$("#stepList .step-row").forEach((row) => {
    const step = on.find((s) => s.id === row.dataset.step);
    $(".st-num", row).textContent = step ? numPrefix(on.indexOf(step) + 1, c.numbering) : "off";
  });

  renderGroupButtons();
  renderAttach(c);
  renderStepInputs();
  $$("#stepList .st-rerun").forEach((el) => { el.hidden = !c.targets; });
  figUnit = c.fig.units;
  renderSummaries(c);
  renderChecks(c);
  renderAdvanced();
  renderResets();
  renderSteps(c);
  drawRidges(Number(c.seed) || 0);
  recordHistory(tag);
  saveState(getFormState());
  document.dispatchEvent(new Event("setup-change"));
}

/* ── checks ──────────────────────────────────────────────────────────────
 * Settings that are allowed but will fail or surprise later. Each is
 * [is it a problem, field to focus, message].
 * ----------------------------------------------------------------------- */
const badPrefs = (c) => hasPkg(c, "conflicted") && c.conflictPrefs.some((f) => !/^[A-Za-z][\w.]*::[^\s()]+$/.test(f));
const badLinters = (c) => c.lintr && c.lintOff.some((n) => !isLinter(n));
const badApt = (c) => c.docker && c.aptPkgs.some((p) => !/^[a-z0-9][a-z0-9.+-]+$/.test(p));
const badBranches = (c) => c.github && c.ciBranch.some((b) => /[~^:?[\]\\"]|\.\./.test(b));

const badLang = (c) => !/^[A-Za-z]{2,3}(-[A-Za-z\d]{2,8})*$/.test(c.qLang);
const PER_INCH = { in: 1, cm: 2.54, mm: 25.4 };
const inches = ({ fig }, v) => v / (PER_INCH[fig.units] || fig.dpi);

function dataProblems(c) {
  const typed = $("#dataUrl").value.trim() !== "", odd = steps.find((s) => s.on && stepPkgs(s).some((p) => !PKG_NAME.test(p)));
  return [
    [typed && !c.dataUrl, "#dataUrl", "The download URL has to start with http:// or https://, without spaces or quotes."],
    [typed && !stepById(c, "dl"), "#dataUrl", "The Download step is off, so nothing uses the download URL."],
    [isExample(c) && (typed || $("#rawFile").value.trim() !== ""), "#starter", "The working example brings its own data, so it skips your download URL and raw file name."],
    [c.spatial && c.cleanFmt === "parquet", "#cleanFmt", "Parquet can't hold sf geometry, so this project still saves a GeoPackage."],
    [!!odd, `[data-step="${odd?.id}"] .st-pkgs`, "A step lists a package with a name that R doesn't allow. Use CRAN names here."],
  ];
}

function findProblems(c) {
  const at = (id) => c.steps.findIndex((s) => s.id === id);
  const clean = at("cl"), dl = at("dl");
  const early = clean < 0 ? [] : c.steps.slice(0, clean)
    .filter((s) => !s.from && (["mod", "viz"].includes(s.id) || (isExample(c) && s.id !== "dl")));
  const lost = steps.find((s) => s.on && s.from && !stepById(c, s.id)?.from);
  const quoted = /["\\]/;
  const remotes = c.customPkgs.filter((p) => p.remote);
  const names = [...c.pkgs.map((p) => p.label), ...c.customPkgs.map((p) => p.lib)];
  const twice = names.find((n, i) => names.indexOf(n) !== i);
  const generated = Object.keys(c.ownFiles).length ? generateFiles({ ...c, ownFiles: {} }) : {};
  return [
    [quoted.test(c.name), "#projName", "A quote or backslash in the project name breaks the generated YAML and R code."],
    [c.authors.some((a) => quoted.test(a.name)), "#author", "A quote or backslash in an author name breaks the generated YAML."],
    [c.authors.some((a) => a.orcid && !/^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/.test(a.orcid)), "#orcid", "An ORCID should look like 0000-0002-1825-0097."],
    [!/^\d+\.\d+(\.\d+)?$/.test(c.rver), "#rversion", "The R version should look like 4.3 or 4.3.2."],
    [c.spatial && !(/^\d+$/.test(c.crsProj) && /^\d+$/.test(c.crsGeo)), "#crsProj", "An EPSG code is a number, such as 5070."],
    [c.spatial && !hasPkg(c, "sf"), '#pkgGrid input[value="sf"]', "The spatial scripts use sf, which is not selected or not attached."],
    [!!twice, "#customPkgList .cp-name", `${twice} is listed twice.`],
    [c.customPkgs.some((p) => !/^[A-Za-z][\w.]*$/.test(p.lib)), "#customPkgList .cp-name", "A package name can contain only letters, numbers and dots."],
    [c.renv && remotes.length > 0, "#customPkgList .cp-name", "renv::init() looks for packages on CRAN. Run the renv::install() line in renv/README.md first."],
    [c.customVars.some((v) => !/^(?:[A-Za-z]|\.(?!\d))[\w.]*$/.test(v.name) || R_RESERVED.test(v.name)), "#customVarList .cv-name", "A custom variable has a name that R can't assign to."],
    [c.customVars.some((v) => !v.value), "#customVarList .cv-value", "A custom variable has no value, which is an R syntax error."],
    [dl > clean && clean >= 0, "#stepList input", "Clean runs before Download, so it has no raw data to read."],
    [early.length > 0, "#stepList input", `${early[0]?.title} runs before ${c.steps[clean]?.title}, which writes the data it reads.`],
    [!!lost, `[data-step="${lost?.id}"] .st-from`, `${lost?.name || "A step"} reads from a step that is off or runs later, so it uses the clean data.`],
    [c.cranRepo === "snapshot" && !c.cranDate, "#cranDate", "Pick a snapshot date. Until then, packages come from CRAN."],
    [c.cranRepo === "snapshot" && c.cranDate > c.date, "#cranDate", "The snapshot date is in the future."],
    [c.rprofile && c.envVars.some((v) => !/^[A-Za-z_]\w*$/.test(v)), "#envVars", "List environment variable names only, one per line. Values go in .Renviron.local."],
    [c.github && c.ciPages && !publishesReport(c), "#ciPages", "Publishing needs a Quarto report in HTML format."],
    [publishesReport(c), "#ciPages", "To publish the report, set Settings > Pages > Source to GitHub Actions in the new repository. Pages sites are public."],
    [badPrefs(c), "#conflictPrefs", "Write each preferred function as package::function."],
    [c.quarto && badLang(c), "#qLang", "The report language should be a code such as es or pt-BR."],
    [Math.max(inches(c, c.fig.width), inches(c, c.fig.height)) > 50, "#figWidth", "ggsave() stops at figures over 50 inches. Check the size and its units."],
    [Math.min(inches(c, c.fig.width), inches(c, c.fig.height)) < 1, "#figWidth", "A figure side is under 1 inch. Check the size and its units."],
    [c.fig.bg === "transparent" && figExts(c).includes("jpeg"), "#figBg", "JPEG files can't be transparent."],
    [badLinters(c), "#lintOff", "A linter name ends in _linter, such as object_usage_linter. Other names are skipped."],
    [badApt(c), "#aptPkgs", "A Debian package name has only lowercase letters, numbers, dots, plus signs and hyphens."],
    [badBranches(c), "#ciBranch", "A CI branch has a character that Git doesn't allow in branch names."],
    [c.docker && c.renv, "#useDocker", "The Docker build needs renv.lock. Run renv::init() before you build the image."],
    [c.docker && c.quarto && c.dockerBase === "r-ver", "#dockerBase", "rocker/r-ver does not include Quarto. Use rocker/tidyverse to render the report, or rocker/verse for PDF."],
    ...dataProblems(c),
    ...Object.keys(c.ownFiles).map((k) => ownPath(c, k)).filter((p) => p in generated)
      .map((p) => [true, "#fileFilter", `Your ${p} replaces the generated one.`]),
  ].filter(([bad]) => bad);
}

function renderChecks(c) {
  const list = findProblems(c), box = $("#checks");
  box.hidden = !list.length;
  if (!list.length) box.open = false;
  $("#checksCount").textContent = list.length;
  $("#checksList").innerHTML = list
    .map(([, sel, msg]) => `<button type="button" data-goto="${escHtml(sel)}">${escHtml(msg)}</button>`).join("");
}

/* opens the section that holds a field, then focuses it. Takes a selector or an element */
function goTo(target) {
  const el = typeof target === "string" ? $(target) : target;
  if (!el) return;
  setPane(el.closest("#cfgForm") ? "form" : "files");
  clearFind();
  const sec = el.closest(".sec");
  if (sec) sec.open = true;
  if (el.closest(".adv:not(.hot)")) showMore(sec, true);
  const row = el.closest(".step-row:not(.open)");
  if (row && el.closest(".st-opts")) $("[data-note]", row).click();
  el.scrollIntoView({ block: "center", behavior: "instant" });
  el.focus({ preventScroll: true });
  const unit = el.closest(UNITS);
  if (!unit) return;
  unit.classList.remove("found");
  requestAnimationFrame(() => unit.classList.add("found"));
}

/* ── settings that few projects change ───────────────────────────────────
 * .adv marks them. A section shows them after "Show more", or one at a time
 * once they differ from the default (.hot).
 * ----------------------------------------------------------------------- */
const MORE_KEY = "rpt-more";

function renderAdvanced() {
  $$("#cfgForm .adv").forEach((el) => { if (unitChanged(el)) el.classList.add("hot"); });
  $$("#cfgForm .sec").forEach((sec) => {
    const btn = $("[data-more]", sec), all = sec.classList.contains("all");
    const extra = $$(".adv:not(.hot)", sec).filter((el) => !el.closest("[hidden]"));
    const n = extra.reduce((sum, el) => sum + (el.matches(".row") ? $$(".field", el).length : 1), 0);
    btn.hidden = !n;
    btn.setAttribute("aria-expanded", String(all));
    const more = `Show ${n} more ${n === 1 ? "setting" : "settings"}`;
    btn.innerHTML = icon(all ? "chevron-up" : "chevron-down") + (all ? "Show fewer settings" : more);
  });
}

function showMore(sec, on) {
  sec.classList.toggle("all", on);
  renderAdvanced();
  try {
    localStorage.setItem(MORE_KEY, $$("#cfgForm .sec.all").map((s) => s.dataset.sec).join());
  } catch { /* storage unavailable */ }
}

/* package chips, or a list that says what each package does */
function initPackageInfo() {
  const btn = $("#pkgInfoBtn"), key = "rpt-pkg-info";
  const show = (on) => {
    $("#pkgGrid").classList.toggle("explained", on);
    btn.setAttribute("aria-pressed", String(on));
  };
  try { show(localStorage.getItem(key) === "1"); } catch { /* storage unavailable */ }
  btn.addEventListener("click", () => {
    const on = btn.getAttribute("aria-pressed") !== "true";
    show(on);
    try { localStorage.setItem(key, on ? "1" : "0"); } catch { /* storage unavailable */ }
  });
}

/* the line of help under each setting can be turned off */
function initHints() {
  const btn = $("#hintsBtn"), key = "rpt-hints";
  const show = (on) => {
    $("#cfgForm").classList.toggle("terse", !on);
    $("span", btn).textContent = on ? "Hide descriptions" : "Show descriptions";
  };
  try { show(localStorage.getItem(key) !== "0"); } catch { /* storage unavailable */ }
  btn.addEventListener("click", () => {
    const on = $("#cfgForm").classList.contains("terse");
    show(on);
    try { localStorage.setItem(key, on ? "1" : "0"); } catch { /* storage unavailable */ }
  });
}

/* the row of buttons at the end of each section */
function initSectionFeet() {
  let open = [];
  try { open = (localStorage.getItem(MORE_KEY) || "").split(","); } catch { /* storage unavailable */ }
  const secs = $$("#cfgForm .sec");
  secs.forEach((sec, i) => {
    sec.classList.toggle("all", open.includes(sec.dataset.sec));
    const foot = document.createElement("div"), next = secs[i + 1];
    foot.className = "sec-foot";
    foot.innerHTML = '<button type="button" class="linkish" data-more></button><button type="button" class="linkish" data-reset></button>' +
      `<button type="button" class="btn btn-sm" data-next>${next ? "Next: " + shortName(next) : "See the files"}${icon("arrow-right")}</button>`;
    $("[data-more]", foot).addEventListener("click", () => showMore(sec, !sec.classList.contains("all")));
    $("[data-reset]", foot).addEventListener("click", () => resetSection(sec));
    $("[data-next]", foot).addEventListener("click", () => {
      sec.open = false;
      if (next) openSection(next);
      else setPane("files");
    });
    $(".sec-body", sec).append(foot);
  });
}

/* ── the strip of section names ──────────────────────────────────────── */
const shortName = (sec) => sec.dataset.short || $("h3", sec).textContent;
let markSection = () => {};

function openSection(sec) {
  setPane("form");
  if (sec.classList.contains("miss")) clearFind();
  sec.open = true;
  sec.scrollIntoView({ behavior: "instant" });
  $("summary", sec).focus({ preventScroll: true });
  markSection(sec);
}

function initJump() {
  const strip = $("#jump"), secs = $$("#cfgForm .sec");
  strip.innerHTML = secs.map((s) =>
    `<button type="button" data-jump="${s.dataset.sec}">${shortName(s)}</button>`).join("");
  strip.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-jump]");
    if (!btn) return;
    openSection($(`[data-sec="${btn.dataset.jump}"]`));
  });
  const pick = $("#secPick"), shownSecs = () => secs.filter((s) => !s.classList.contains("miss"));
  pick.innerHTML = secs.map((s) => `<option value="${s.dataset.sec}">${$("h3", s).textContent}</option>`).join("");
  pick.addEventListener("change", () => openSection($(`[data-sec="${pick.value}"]`)));
  $$("#secNav [data-by]").forEach((btn) => btn.addEventListener("click", () => {
    const list = shownSecs(), at = list.findIndex((s) => s.dataset.sec === pick.value), next = list[at + Number(btn.dataset.by)];
    if (!next) return;
    if (!$("#cfgForm").classList.contains("finding")) list[at].open = false;
    openSection(next);
  }));
  const mark = markSection = (sec) => {
    const list = shownSecs();
    pick.value = sec.dataset.sec;
    $('#secNav [data-by="-1"]').disabled = sec === list[0];
    $('#secNav [data-by="1"]').disabled = sec === list.at(-1);
    const btn = $(`[data-jump="${sec.dataset.sec}"]`, strip);
    if (btn.hasAttribute("aria-current")) return;
    $("[aria-current]", strip)?.removeAttribute("aria-current");
    btn.setAttribute("aria-current", "true");
    strip.scrollTo({ left: btn.offsetLeft - (strip.clientWidth - btn.offsetWidth) / 2, behavior: "instant" });
  };
  let queued = false;
  const sync = () => {
    queued = false;
    const bar = [strip, $("#secNav")].find((el) => el.offsetParent); // the narrowest screens get the list
    if (!bar) return;
    const edge = bar.getBoundingClientRect().bottom + 24;
    const shown = shownSecs();
    const atEnd = innerHeight + scrollY >= document.documentElement.scrollHeight - 2;
    const here = atEnd && shown.at(-1)?.getBoundingClientRect().top < innerHeight ? null
      : shown.findLast((s) => s.getBoundingClientRect().top <= edge) || shown[0];
    if (here) mark(here);
  };
  const head = strip.parentElement; // it grows when its buttons wrap
  new ResizeObserver(() => $("#cfgForm").style.setProperty("--head", `${head.offsetHeight}px`)).observe(head);
  addEventListener("scroll", () => { if (!queued) { queued = true; requestAnimationFrame(sync); } }, { passive: true });
  sync();
}

/* ── resetting one section ───────────────────────────────────────────── */
const SECTION_LISTS = { project: "#coauthorList", packages: "#customPkgList", custom: "#customVarList, #customFolderList" };
const sectionFields = (sec) => $$("input[id], select[id], textarea[id], #pkgGrid input", sec);
const isDefault = (el) => {
  if (el.type === "checkbox") return el.checked === el.defaultChecked || (!!el.closest(".pkg") && el.closest(".pkg").hidden);
  if (el.tagName === "SELECT") return el.selectedIndex === Math.max(0, [...el.options].findIndex((o) => o.defaultSelected));
  return el.value === el.defaultValue;
};
const sameSteps = () => JSON.stringify(steps) === JSON.stringify(defaultSteps());

function countChanges(sec) {
  const rows = SECTION_LISTS[sec.dataset.sec] ? $$(SECTION_LISTS[sec.dataset.sec], sec).reduce((n, l) => n + l.children.length, 0) : 0;
  return sectionFields(sec).filter((el) => !isDefault(el)).length + rows + (sec.dataset.sec === "packages" ? $$("#attachList input:not(:checked)").length : 0) + (sec.dataset.sec === "pipeline" && !sameSteps() ? 1 : 0);
}

/* fields that start with a value or are a list get their own reset button */
const hasOwnReset = (el) => el.tagName === "SELECT" || !!el.defaultValue;

function initFieldResets() {
  $$("#cfgForm .sec .field").forEach((field) => {
    const el = $("input[id], select[id], textarea[id]", field);
    if (!el || !hasOwnReset(el)) return;
    const name = $("span", field).textContent.trim();
    el.setAttribute("aria-label", name); // keeps the button out of the field's name
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "icon-btn field-reset";
    btn.hidden = true;
    btn.innerHTML = icon("rotate-ccw");
    btn.setAttribute("aria-label", `Reset ${name}`);
    btn.title = "Back to the default";
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      setDefault(el);
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.focus();
    });
    field.append(btn);
  });
}

function renderResets() {
  let total = 0;
  $$(".field-reset").forEach((btn) => { btn.hidden = isDefault($("input, select, textarea", btn.parentElement)); });
  $$("#cfgForm .sec").forEach((sec) => {
    const n = countChanges(sec), btn = $("[data-reset]", sec);
    total += n;
    btn.hidden = !n;
    btn.textContent = `Reset ${n} change${n === 1 ? "" : "s"}`;
    $(`[data-jump="${sec.dataset.sec}"]`).classList.toggle("has-changes", n > 0);
    $(`#secPick [value="${sec.dataset.sec}"]`).textContent = $("h3", sec).textContent + (n ? ` (${n})` : "");
  });
  $("#changedCount").textContent = total || "";
  $("#changedBtn").setAttribute("aria-label", total ? `Changed settings, ${total}` : "Changed settings");
}

function setDefault(el) {
  if (el.type === "checkbox") el.checked = el.defaultChecked;
  else if (el.tagName === "SELECT") el.selectedIndex = Math.max(0, [...el.options].findIndex((o) => o.defaultSelected));
  else el.value = el.defaultValue;
}

function resetSection(sec) {
  sectionFields(sec).forEach(setDefault);
  const lists = SECTION_LISTS[sec.dataset.sec];
  if (lists) $$(lists, sec).forEach((l) => { l.innerHTML = ""; });
  if (sec.dataset.sec === "packages") { installOnly.clear(); syncSpatialPackages(); }
  if (sec.dataset.sec === "pipeline") { steps = defaultSteps(); openNotes.clear(); renderStepRows(); }
  markPreset(null);
  $$(".hot", sec).forEach((el) => el.classList.remove("hot"));
  refreshPreview({ follow: true });
  $("summary", sec).focus();
  toast(`${$("h3", sec).textContent} is back to its defaults`, undoLast);
}

/* ── undo and redo ───────────────────────────────────────────────────── */
const past = { states: [], at: -1, tag: "", time: 0 };

function renderHistory() {
  $("#undoBtn").disabled = past.at <= 0;
  $("#redoBtn").disabled = past.at >= past.states.length - 1;
}

/* a short message. `act` runs from its button, until the next change */
let toastTimer = 0, toastAct = null;

function hideToast() {
  clearTimeout(toastTimer);
  $("#toast").hidden = true;
  toastAct = null;
}

function toast(text, act = null, label = `${icon("undo-2")}Undo`) {
  clearTimeout(toastTimer);
  toastAct = act;
  $("#toast").hidden = false;
  $("#toastText").textContent = text;
  $("#toastAct").hidden = !act;
  $("#toastAct").innerHTML = label;
  toastTimer = setTimeout(hideToast, act ? 8000 : 2500);
}

const undoLast = () => travel(-1);

function recordHistory(tag = "") {
  const state = JSON.stringify(getFormState());
  if (state === past.states[past.at]) return;
  hideToast(); // its Undo would now undo something else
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
  hideToast();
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

let onlyChanged = false;

function clearFind() {
  if (!$("#findSetting").value && !onlyChanged) return;
  $("#findSetting").value = "";
  onlyChanged = false;
  $("#changedBtn").setAttribute("aria-pressed", "false");
  filterSettings();
}

/* whether a field, a list or the steps differ from a new project */
function unitChanged(unit) {
  if ($("#stepList", unit)) return !sameSteps();
  if ($(".custom-list", unit)) return !!$(".custom-row", unit);
  return $$("input, select, textarea", unit).some((el) => !isDefault(el));
}

function filterSettings() {
  const query = $("#findSetting").value.trim().toLowerCase(), finding = !!query || onlyChanged;
  const secs = $$("#cfgForm .sec");
  if (finding && !openBefore) openBefore = secs.map((s) => s.open);
  let hits = 0;
  secs.forEach((sec, i) => {
    const all = $("h3", sec).textContent.toLowerCase().includes(query);
    const units = $$(UNITS, sec).filter((u) => !u.parentElement.closest("[data-find]"));
    let any = all && !onlyChanged;
    units.forEach((u) => {
      const text = `${u.textContent} ${u.title} ${u.dataset.find || ""}`.toLowerCase();
      const hit = (all || text.includes(query)) && (!onlyChanged || unitChanged(u));
      u.classList.toggle("miss", !hit);
      if (hit && !u.closest("[hidden]")) any = true;
    });
    $$(".pkg-group", sec).forEach((g) => g.classList.toggle("miss", !$(".pkg:not(.miss, [hidden])", g)));
    sec.classList.toggle("miss", !any);
    $(`[data-jump="${sec.dataset.sec}"]`).hidden = !any;
    $(`#secPick [value="${sec.dataset.sec}"]`).disabled = !any;
    if (any) hits++;
    if (finding) sec.open = any;
    else if (openBefore) sec.open = openBefore[i];
  });
  if (!finding) openBefore = null;
  $("#cfgForm").classList.toggle("finding", finding);
  $("#findNone").hidden = hits > 0;
  $("#findNone").textContent = onlyChanged && !query ? "Every setting is at its default."
    : "No setting matches that. Other CRAN packages can be added under Packages.";
  // the form got shorter, so a scrolled page could end up below the results
  const form = $("#cfgForm");
  if (finding && form.getBoundingClientRect().top < 0) form.scrollIntoView({ behavior: "instant" });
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
    report: [c.quarto ? "Quarto" : "No report", `${c.fig.ext.toUpperCase()} ${c.fig.width} × ${c.fig.height} ${c.fig.units}`].join(", "),
    env: [`R ${c.rver}`, ...on("env")].join(", "),
    github: on("github").join(", ") || "Off",
    quality: on("quality").join(", ") || "Off",
    readme: [...on("readme"), c.readmeExtra && "extra text"].filter(Boolean).join(", ") || "Basics only",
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
  const list = c.steps.map((s) => [s.title, s.file, s.note || about[s.id] || "A step you added."]);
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
      `<label class="opt${t.needs ? " child" : ""}${t.adv ? " adv" : ""}"><span><b>${t.label}</b><small>${t.hint}</small></span>` +
      `<input id="${t.id}" type="checkbox"${t.on ? " checked" : ""} /></label>`).join("");
  });
}

function renderPackages() {
  const groups = [...new Set(PACKAGES.map((p) => p.group))];
  $("#pkgGrid").innerHTML = groups.map((g) =>
    `<div class="pkg-group"><p>${g}<button type="button" class="linkish" data-all="${g}"></button></p>` + PACKAGES.filter((p) => p.group === g).map((p) =>
      `<label class="pkg" title="${escHtml(p.comment)}"><input type="checkbox" value="${p.id}"${p.core ? " checked" : ""} /><code>${p.label}</code><small>${escHtml(p.comment)}</small></label>`).join("") +
    "</div>").join("");
}

/* each group's button selects all of it, or clears it when all are on */
const groupIsOn = (group) => !$("input:not(:checked)", group);

function renderGroupButtons() {
  $$("#pkgGrid [data-all]").forEach((btn) => {
    const label = groupIsOn(btn.closest(".pkg-group")) ? "Clear" : "Select all";
    btn.textContent = label;
    btn.setAttribute("aria-label", `${label}: ${btn.dataset.all}`);
  });
}

function toggleGroup(group) {
  const on = !groupIsOn(group);
  $$("input", group).forEach((input) => { input.checked = on; });
  markPreset(null);
  refreshPreview({ follow: true });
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

/* the user's own starting point, kept in this browser */
const MINE_KEY = "rpt-preset";

function loadMine() {
  try { return JSON.parse(localStorage.getItem(MINE_KEY)); } catch { return null; }
}

function renderMine() {
  const has = !!loadMine();
  $('[data-preset="mine"]').hidden = $("#dropPresetBtn").hidden = !has;
}

function saveMine() {
  const { projName, description, edits: _, ...rest } = getFormState();
  try {
    localStorage.setItem(MINE_KEY, JSON.stringify(rest));
  } catch {
    showError("This browser doesn't allow saving. Export the setup as JSON instead.");
    return;
  }
  renderMine();
  markPreset("mine");
  toast("Saved as your starting point");
}

function applyMine() {
  const mine = loadMine();
  if (!mine) return;
  const keep = { projName: $("#projName").value, description: $("#description").value };
  $("#cfgForm").reset(); // settings newer than the saved setup get their defaults
  applyFormState({ ...mine, ...keep });
  markPreset("mine");
  refreshPreview();
  presetToast("mine");
}

function presetToast(name) {
  const [label, about] = ["b", "span"].map((t) => $(`[data-preset="${name}"] ${t}`).textContent);
  // phones have no room for the description on the button
  toast(phone.matches ? `${label}: ${about}` : `${label} starting point applied`, undoLast);
}

function applyPreset(name) {
  if (name === "mine") { applyMine(); return; }
  const p = PRESETS[name];
  if (!p) return;
  $("#spatial").checked = p.spatial;
  $("#runner").value = p.runner;
  $("#numbering").value = p.numbering;
  Object.entries(p.flags).forEach(([id, val]) => { $(`#${id}`).checked = val; });
  installOnly.clear();
  $$("#pkgGrid input").forEach((input) => { input.checked = p.pkgs.includes(input.value); });
  syncSpatialPackages({ keep: true });
  markPreset(name);
  refreshPreview();
  presetToast(name);
}

function resetForm() {
  $("#cfgForm").reset();
  installOnly.clear();
  syncSpatialPackages();
  markPreset(null);
  ["#customVarList", "#customFolderList", "#customPkgList", "#coauthorList"].forEach((id) => { $(id).innerHTML = ""; });
  steps = defaultSteps();
  openNotes.clear();
  renderStepRows();
  ownFiles = {};
  edits = {};
  skipped = [];
  showError("");
  project = null;
}

/* ── the "Go to" box ─────────────────────────────────────────────────────
 * Finds sections, settings, files and actions. Each entry is
 * { kind, icon, label, note, run }.
 * ----------------------------------------------------------------------- */
const go = { items: [], shown: [] };
const clickOn = (id) => () => $(id).click();

function goSections() {
  return $$("#cfgForm .sec").map((sec) => ({
    kind: "Sections", icon: $("h3 use", sec).getAttribute("href").slice(3), label: $("h3", sec).textContent,
    note: $(".sec-sum", sec).textContent, run: () => openSection(sec),
  }));
}

function goSettings() {
  return $$("#cfgForm .sec").flatMap((sec) => {
    const where = $("h3", sec).textContent;
    const fields = $$(".opt:not(.step-row .opt), .field", sec).filter((u) => !u.closest("[hidden]")).map((u) => ({
      kind: "Settings", icon: "sliders-horizontal", label: ($("b", u) || $("span", u)).textContent.replace(/ required$/, ""),
      note: where, more: $("small", u)?.textContent, run: () => goTo($("input, select, textarea", u)),
    }));
    return fields.concat($$("#pkgGrid .pkg:not([hidden])", sec).map((u) => ({
      kind: "Packages", icon: "package", label: $("code", u).textContent, note: u.title, run: () => goTo($("input", u)),
    })));
  });
}

const goFiles = () => Object.keys(view.files).filter((p) => !isKeep(p)).map((path) => ({
  kind: "Files", icon: fileIcon(path.split("/").pop()), label: path, run: () => openFile(path),
}));

function goActions() {
  const act = (name, label, run, note = "") => ({ kind: "Actions", icon: name, label, note, run });
  const presets = $$(".preset:not([hidden])").map((b) => ({
    kind: "Starting points", icon: $("use", b).getAttribute("href").slice(3), label: $("b", b).textContent,
    note: $("span", b).textContent, run: () => b.click(),
  }));
  return [
    act("download", "Download zip", clickOn("#downloadBtn")),
    act("github", "Create GitHub repo", clickOn("#ghOpenBtn")),
    act("list-checks", "Next steps after the download", showNextSteps),
    ...($("#undoBtn").disabled ? [] : [act("undo-2", "Undo", clickOn("#undoBtn"))]),
    ...($("#redoBtn").disabled ? [] : [act("redo-2", "Redo", clickOn("#redoBtn"))]),
    act("link", "Copy link to this setup", clickOn("#shareLinkBtn")),
    act("files", "Copy all files as text", clickOn("#copyAllBtn")),
    act("list-checks", "Choose which files to include", () => { setPane("files"); showFileList(); if (!view.pick) $("#pickBtn").click(); }),
    act("file-plus", "New file", () => { setPane("files"); if ($("#newFile").hidden) $("#newFileBtn").click(); }),
    act("plus", "Add a pipeline step", () => { openSection($('[data-sec="pipeline"]')); $("#addStepBtn").click(); }),
    act("file-search", "Find packages in my files", clickOn("#readPkgBtn")),
    act("file-braces", "Export as JSON", clickOn("#exportCfgBtn")),
    act("upload", "Import from JSON", clickOn("#importCfgBtn")),
    act("info", $("#hintsBtn").textContent, clickOn("#hintsBtn")),
    act("moon", "Switch theme", clickOn("#themeToggle")),
    act("rotate-ccw", "Reset everything", clickOn("#resetBtn")),
    ...presets,
  ];
}

function openFile(path) {
  setPane("files");
  if (view.filter) { view.filter = $("#fileFilter").value = ""; renderTree(); }
  const row = $(`#fileTree [data-path="${CSS.escape(path)}"]`);
  for (let d = row?.closest("details"); d; d = d.parentElement.closest("details")) d.open = true;
  row?.click();
  showInTree();
}

/* every word has to match. Labels that start with the query come first */
function goSearch(query) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return go.items.filter((i) => i.kind === "Sections" || i.kind === "Actions");
  const rank = (i) => {
    const label = i.label.toLowerCase();
    if (label.startsWith(words[0])) return 0;
    return words.every((w) => label.includes(w)) ? 1 : 2;
  };
  return go.items.filter((i) => {
    const text = `${i.label} ${i.note} ${i.more || ""}`.toLowerCase();
    return words.every((w) => text.includes(w));
  }).map((i) => [rank(i), i]).sort((a, b) => a[0] - b[0]).slice(0, 30).map(([, i]) => i);
}

function goRow(item, i, query) {
  const head = !query && item.kind !== go.shown[i - 1]?.kind ? `<p>${item.kind}</p>` : "";
  const note = escHtml([query && item.kind, item.note].filter(Boolean).join(", "));
  const small = note && `<small>${note}</small>`;
  return `${head}<button type="button" data-at="${i}">${icon(item.icon)}<span><b>${escHtml(item.label)}</b>${small}</span></button>`;
}

function renderGo() {
  const query = $("#goInput").value.trim();
  go.shown = goSearch(query);
  const n = go.shown.length;
  $("#goList").innerHTML = go.shown.map((item, i) => goRow(item, i, query)).join("");
  $("#goList").scrollTop = 0;
  const found = n === 1 ? "1 result" : `${n} results`;
  $("#goCount").textContent = n ? found : "Nothing matches that.";
  $("#goCount").classList.toggle("unseen", n > 0);
}

function openGo() {
  if ($("dialog[open]")) return;
  if ($("#builder").hidden) location.hash = "#builder";
  go.items = [...goSections(), ...goActions(), ...goFiles(), ...goSettings()];
  $("#goInput").value = "";
  $("#goDialog").showModal();
  renderGo();
}

function runGo(at) {
  const item = go.shown[at];
  if (!item) return;
  $("#goDialog").close();
  item.run();
}

function initGo() {
  const box = $("#goDialog"), list = $("#goList"), input = $("#goInput");
  $$("[data-go]").forEach((b) => b.addEventListener("click", openGo));
  $("#goClose").addEventListener("click", () => box.close());
  box.addEventListener("click", (e) => { if (e.target === box) box.close(); });
  input.addEventListener("input", renderGo);
  // Enter in the box runs the first result. The arrows move from the box into the list
  box.addEventListener("keydown", (e) => {
    const rows = $$("button", list), by = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (by) {
      e.preventDefault();
      (rows[rows.indexOf(document.activeElement) + by] || input).focus();
    }
    if (e.key === "Enter" && e.target === input) { e.preventDefault(); runGo(0); }
    if (e.key === "Escape") { e.preventDefault(); box.close(); } // the first press would only clear the text
  });
  list.addEventListener("click", (e) => {
    const el = e.target.closest("[data-at]");
    if (el) runGo(Number(el.dataset.at));
  });
  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === "k") { e.preventDefault(); openGo(); }
  });
  if (/Mac|iPhone|iPad/.test(navigator.platform)) $("#goTopBtn kbd").textContent = "⌘ K";
  $("#checks").addEventListener("toggle", hideToast); // the list opens where the message is
  $("#toastAct").addEventListener("click", () => { const act = toastAct; hideToast(); act?.(); });
}

/* ── small UI pieces ─────────────────────────────────────────────────── */
function flash(btn, text) {
  if (btn.dataset.busy) return;
  const old = btn.innerHTML;
  btn.dataset.busy = "1";
  btn.innerHTML = icon("check") + text;
  setTimeout(() => { btn.innerHTML = old; delete btn.dataset.busy; }, 1400);
}

/* `btn`: show the result there. An open dialog covers the message at the bottom */
async function copyText(text, done, btn = null) {
  try {
    await navigator.clipboard.writeText(text);
    if (btn) flash(btn, done);
    else toast(done);
  } catch {
    showError("The browser blocked the clipboard. Select the text and copy it by hand.");
  }
}

function initTheme() {
  const root = document.documentElement, btn = $("#themeToggle");
  $("#themeMenuBtn").addEventListener("click", () => btn.click());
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
  $("#fileFilter").addEventListener("input", (e) => {
    view.filter = e.target.value.trim().toLowerCase();
    renderTree();
    renderFile();
  });
  $("#followBtn").addEventListener("click", (e) => {
    view.follow = !view.follow;
    e.currentTarget.setAttribute("aria-pressed", String(view.follow));
  });
  initNewFile();
  initPick();
  initDivider();
  const openRow = (btn) => {
    view.selected = btn.dataset.path;
    $$("button[aria-current]", tree).forEach((b) => b.removeAttribute("aria-current"));
    btn.setAttribute("aria-current", "true");
    view.editing = view.diff = false;
    showFile();
    renderFile();
    $("#fileView").scrollTop = 0;
    $(".is-hit")?.scrollIntoView({ block: "center", behavior: "instant" });
  };
  tree.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-path]");
    if (!btn) return;
    openRow(btn);
    if (phone.matches) $("#backBtn").focus({ preventScroll: true });
  });
  // the next or previous file in the order of the list, round to the start
  [["#prevFileBtn", -1], ["#nextFileBtn", 1]].forEach(([id, by]) => $(id).addEventListener("click", () => {
    const rows = $$("button[data-path]", tree), at = rows.findIndex((b) => b.dataset.path === view.selected);
    if (rows.length) openRow(rows[(Math.max(at, by < 0 ? 0 : -1) + by + rows.length) % rows.length]);
  }));
  $("#diffBtn").addEventListener("click", () => { view.diff = !view.diff; renderFile(); });
  $("#backBtn").addEventListener("click", () => { if (history.state?.file) history.back(); else showFileList(); });
  $("#foldBtn").addEventListener("click", () => {
    const dirs = $$("details[data-dir]", tree), close = dirs.some((d) => d.open);
    dirs.forEach((d) => { d.open = !close; });
  });
  // up and down arrows move through the list
  tree.addEventListener("keydown", (e) => {
    const by = { ArrowUp: -1, ArrowDown: 1 }[e.key];
    if (!by) return;
    const rows = $$("summary, button", tree).filter((el) => el.offsetParent);
    rows[rows.indexOf(e.target.closest("summary, button")) + by]?.focus();
    e.preventDefault();
  });

  // toggle events don't bubble, so listen in the capture phase
  tree.addEventListener("toggle", (e) => {
    const dir = e.target.dataset.dir;
    if (dir && !view.filter) view.closed[e.target.open ? "delete" : "add"](dir);
    renderFold();
  }, true);
  $("#copyBtn").addEventListener("click", () => copyText(textOf(view.selected), "File copied"));
  $("#saveFileBtn").addEventListener("click", () =>
    saveAs(new Blob([textOf(view.selected)], { type: "application/octet-stream" }), view.selected.split("/").pop()));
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
    toast("Your edits were removed", undoLast);
  });
  $("#skipBtn").addEventListener("click", () => {
    const key = view.keys[view.selected];
    if (isOwn(key) && !skipped.includes(key)) {
      const gone = view.selected;
      delete ownFiles[key.slice(4)]; // Undo brings it back
      view.editing = false;
      refreshPreview();
      toast(`Deleted ${gone}`, undoLast);
      return;
    }
    const name = view.selected, back = skipped.includes(key);
    skipped = skipped.includes(key) ? skipped.filter((k) => k !== key) : [...skipped, key];
    refreshPreview(); // the README tree lists only the files that are kept
    toast(back ? `${name} is back in the project` : `${name} is left out`, undoLast);
  });
  if (phone.matches) $("#wrapBtn").click();
}

/* R/ holds code that other scripts source, so files there don't load config.R */
const startingText = (c, path) => (/\.R$/i.test(path) && !path.startsWith("R/")
  ? rHeader(c, path.split("/").pop(), "Describe this file here").join("\n") : "");

function initNewFile() {
  const form = $("#newFile"), input = $("#newFilePath"), msg = $("#newFileMsg");
  const close = () => { form.hidden = true; msg.textContent = ""; $("#newFileBtn").focus(); };
  $("#newFileBtn").addEventListener("click", () => {
    if (!form.hidden) { close(); return; }
    form.hidden = false;
    // start in the folder of the open file
    input.value = view.selected.slice(0, view.selected.lastIndexOf("/") + 1);
    input.focus();
  });
  $("#newFileCancel").addEventListener("click", close);
  input.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const path = /[\\/]\s*$/.test(input.value) ? "" : cleanPath(input.value);
    const problem = pathProblem(path, view.files);
    msg.textContent = problem;
    if (problem) { input.focus(); return; }
    const c = readConfig();
    ownFiles[ownKey(c, path)] = startingText(c, path);
    form.hidden = true;
    view.selected = path;
    view.filter = $("#fileFilter").value = "";
    view.keys[path] = `own:${ownKey(c, path)}`; // so the refresh keeps it selected
    view.editing = true;
    refreshPreview();
    showFile();
    $("#fileEdit").focus();
  });
}

/* the bar between the form and the preview */
function initDivider() {
  const bar = $("#divider"), work = $("#builder"), KEY = "rpt-split";
  const set = (pct) => {
    const v = Math.round(Math.min(65, Math.max(25, pct)));
    work.style.setProperty("--split", `${v}%`);
    bar.setAttribute("aria-valuenow", v);
    try { localStorage.setItem(KEY, v); } catch { /* storage unavailable */ }
  };
  let saved = 0;
  try { saved = Number(localStorage.getItem(KEY)); } catch { /* storage unavailable */ }
  if (saved) set(saved);
  bar.addEventListener("pointerdown", (e) => { bar.setPointerCapture(e.pointerId); e.preventDefault(); });
  bar.addEventListener("pointermove", (e) => {
    if (bar.hasPointerCapture(e.pointerId)) set((e.clientX / work.clientWidth) * 100);
  });
  bar.addEventListener("keydown", (e) => {
    const by = { ArrowLeft: -2, ArrowRight: 2 }[e.key];
    if (by) { e.preventDefault(); set(Number(bar.getAttribute("aria-valuenow")) + by); }
  });
  bar.addEventListener("dblclick", () => set(42));
}

/* The other rows move around the dragged one: taking that one out of the page
 * would end its pointer capture. */
function initStepDrag(list) {
  let row = null;
  list.addEventListener("pointerdown", (e) => {
    const grip = e.target.closest(".st-grip");
    if (!grip || e.button) return;
    e.preventDefault();
    row = grip.closest(".step-row");
    grip.setPointerCapture(e.pointerId);
    row.classList.add("dragging");
  });
  list.addEventListener("pointermove", (e) => {
    if (!row) return;
    const before = row.previousElementSibling, after = row.nextElementSibling;
    const middle = (el) => { const b = el.getBoundingClientRect(); return b.top + b.height / 2; };
    if (before && e.clientY < middle(before)) row.after(before);
    else if (after && e.clientY > middle(after)) row.before(after);
  });
  const drop = () => {
    if (!row) return;
    row = null;
    const order = $$(".step-row", list).map((r) => r.dataset.step);
    steps.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
    renderStepRows();
    refreshPreview();
  };
  list.addEventListener("pointerup", drop);
  list.addEventListener("pointercancel", drop);
}

function newStepId() {
  let n = 1;
  while (steps.some((s) => s.id === `x${n}`)) n++;
  return `x${n}`;
}

/* the copy is a step of its own, so it starts from a custom step's code */
function duplicateStep(i) {
  const old = steps[i], name = old.name || BUILTIN_STEPS[old.id]?.name || "new_step";
  const copy = { ...old, id: newStepId(), name: `${name}_copy`, on: true };
  steps.splice(i + 1, 0, copy);
  renderStepRows(`[data-step="${copy.id}"] .st-name`);
  refreshPreview();
  toast("Step duplicated", undoLast);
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
    else if (e.target.matches(".st-note")) steps[i].note = e.target.value;
    else if (e.target.matches(".st-pkgs")) {
      if (e.target.value.trim()) steps[i].pkgs = e.target.value;
      else delete steps[i].pkgs;
    }
    else if (e.target.matches(".st-cue")) {
      if (e.target.value) steps[i].cue = e.target.value;
      else delete steps[i].cue;
    }
    else if (e.target.matches(".st-from")) {
      if (e.target.value) steps[i].from = e.target.value;
      else delete steps[i].from;
    }
    else {
      steps[i].on = e.target.checked;
      e.target.closest(".step-row").classList.toggle("off", !e.target.checked);
    }
  });
  list.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-move], [data-remove], [data-note], [data-copy]");
    if (!btn) return;
    const [i, id] = at(e);
    if ("note" in btn.dataset) {
      const row = btn.closest(".step-row"), open = row.classList.toggle("open");
      $(".st-opts", row).hidden = !open;
      openNotes[open ? "add" : "delete"](id);
      btn.setAttribute("aria-expanded", String(open));
      if (open && !narrow.matches) $(".st-note", row).focus();
      return;
    }
    if ("copy" in btn.dataset) { duplicateStep(i); return; }
    const [step] = steps.splice(i, 1);
    if ("remove" in btn.dataset) {
      renderStepRows("#addStepBtn");
    } else {
      steps.splice(i + Number(btn.dataset.move), 0, step);
      if (btn.closest(".open")) openNotes.add(id);
      renderStepRows();
      const row = $(`[data-step="${id}"]`, list);
      ($(`[data-move="${btn.dataset.move}"]:not(:disabled)`, row) || $("[data-move]:not(:disabled)", row)).focus();
    }
    refreshPreview();
    if ("remove" in btn.dataset) toast("Step removed", undoLast);
  });
  initStepDrag(list);
  $("#addStepBtn").addEventListener("click", () => {
    const id = newStepId();
    steps.push({ id, name: "", on: true, note: "" });
    renderStepRows(`[data-step="${id}"] .st-name`);
    refreshPreview();
  });
}

/* a new unit keeps the size of the figure */
let figUnit = "in";
function convertFigure() {
  const c = readConfig(), from = { fig: { ...c.fig, units: figUnit } }, to = c.fig.units;
  ["figWidth", "figHeight"].forEach((id) => {
    const v = inches(from, num(id)) * (PER_INCH[to] || c.fig.dpi);
    document.getElementById(id).value = Number(v.toFixed({ in: 2, cm: 1 }[to] ?? 0));
  });
}

/* phones have one row of buttons: the Changed filter joins the others */
function placeChanged() {
  if (phone.matches) $("#moreMenu").before($("#changedBtn"));
  else $(".find-row").append($("#changedBtn"));
}

function initTools() {
  placeChanged();
  phone.addEventListener("change", placeChanged);
  $("#figUnits").addEventListener("input", convertFigure);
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

  $$(".menu").forEach((menu) => {
    document.addEventListener("click", (e) => {
      if (menu.open && (!menu.contains(e.target) || e.target === menu || // its own backdrop on phones
         e.target.closest("button, a"))) menu.open = false;
    });
    menu.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      menu.open = false;
      $("summary", menu).focus();
    });
  });
  $("#checksList").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-goto]");
    if (btn) goTo(btn.dataset.goto);
  });
  // a pasted list, or a block of library() calls, becomes one row per package
  $("#customPkgList").addEventListener("paste", (e) => {
    if (!e.target.matches(".cp-name")) return;
    const text = e.clipboardData.getData("text"), names = parsePackages(text);
    if (names.length < 2 && !/\(/.test(text)) return;
    e.preventDefault();
    const row = e.target.closest(".custom-row");
    names.forEach((n) => addPackage(n));
    if (names.length && !e.target.value) row.remove();
    markPreset(null);
    refreshPreview({ follow: true });
  });
  $("#readPkgBtn").addEventListener("click", () => $("#readPkgFile").click());
  $("#readPkgFile").addEventListener("change", async (e) => {
    await readPackageFiles([...e.target.files]);
    e.target.value = "";
  });
  // runs before the form's own input handler, which refreshes the preview
  $("#attachList").addEventListener("input", (e) => installOnly[e.target.checked ? "delete" : "add"](e.target.value));
  $("#pkgGrid").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-all]");
    if (btn) toggleGroup(btn.closest(".pkg-group"));
  });
  $("#expandBtn").addEventListener("click", () => $$("#cfgForm .sec").forEach((s) => { s.open = true; }));
  $("#collapseBtn").addEventListener("click", () => $$("#cfgForm .sec").forEach((s) => { s.open = false; }));

  renderMine();
  $("#minePresetBtn").addEventListener("click", saveMine);
  $("#dropPresetBtn").addEventListener("click", () => {
    try { localStorage.removeItem(MINE_KEY); } catch { /* storage unavailable */ }
    renderMine();
  });

  const find = $("#findSetting");
  find.addEventListener("input", filterSettings);
  find.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { find.value = ""; filterSettings(); }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey || $("#builder").hidden || $("dialog[open]") ||
      e.target.closest("textarea, select, input:not([type=checkbox])")) return;
    e.preventDefault();
    setPane("form");
    find.focus();
    find.select();
  });
  $("#changedBtn").addEventListener("click", (e) => {
    onlyChanged = !onlyChanged;
    e.currentTarget.setAttribute("aria-pressed", String(onlyChanged));
    filterSettings();
  });
}

function initPersistence() {
  $("#shareLinkBtn").addEventListener("click", () =>
    copyText(`${location.origin}${location.pathname}#cfg=${encodeStateForUrl(getFormState())}`, "Link copied"));
  $("#shareMenuBtn").addEventListener("click", () => $("#shareLinkBtn").click());
  $("#copyAllBtn").addEventListener("click", () => {
    const files = Object.entries(buildFiles(readConfig())).filter(([path]) => !isKeep(path));
    const text = files.map(([path, body]) => `## ${path}\n\n\`\`\`\`\n${body.trimEnd()}\n\`\`\`\`\n`).join("\n");
    void copyText(text, `${files.length} files copied`);
  });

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
  initFieldResets();
  initSectionFeet();
  initPackageInfo();
  initHints();
  initNextSteps();
  initJump();
  initTheme();
  initPreview();
  initPersistence();
  initSteps();
  initTools();
  initPanes();
  initGo();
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
    if (el.type === "file" || ["findSetting", "secPick"].includes(el.id)) return;
    if (el.value) el.removeAttribute("aria-invalid");
    if (el.id === "spatial") syncSpatialPackages();
    if (el.id === "useRenv" && el.checked) $("#useUvr").checked = false;
    if (el.id === "useUvr" && el.checked) $("#useRenv").checked = false;
    const isOption = !!el.closest(".opt, .pkg") || ["runner", "numbering", "starter"].includes(el.id);
    const isText = el.matches("input:not([type=checkbox]), textarea");
    if (isOption) markPreset(null);
    showError("");
    // the name and author are in nearly every file, so don't jump between files for those
    refreshPreview({ reveal: isOption, follow: !el.closest('[data-sec="project"]'), tag: isText ? el.id || el.closest("[data-step]")?.dataset.step || "row" : "" });
  });
  $("#downloadBtn").addEventListener("click", downloadZip);
  $("#resetBtn").addEventListener("click", () => {
    const was = project;
    resetForm();
    refreshPreview();
    toast("Setup cleared", () => { project = was; undoLast(); });
  });
  $$(".preset").forEach((b) => b.addEventListener("click", () => applyPreset(b.dataset.preset)));
  [["#addVarBtn", addVarRow, "#customVarList"], ["#addFolderBtn", addFolderRow, "#customFolderList"],
   ["#addPkgBtn", addPkgRow, "#customPkgList"], ["#addAuthorBtn", addAuthorRow, "#coauthorList"]].forEach(([btn, add, list]) =>
    $(btn).addEventListener("click", () => { add(); $(`${list} .custom-row:last-child input`).focus(); }));

  refreshPreview();
});
