# R Project Template

A zero-install web app for **reproducible R pipelines**. Name and configure a
project, then download it as a zip or push it straight to a new GitHub
repository. Settings cover packages, pipeline steps, folder names, figures, containers, CI,
the README, and docs, and you can edit any generated file before you download it.

> **Live site:** https://noahweidig.github.io/r-proj-template/

## Two ways to use it

### 1 · The web template (recommended)

Open the [site](https://noahweidig.github.io/r-proj-template/), fill in a few
fields (project name, author, packages, CRS, renv/targets/Quarto/Makefile/
Docker/Dev Container toggles), and browse every generated file in the live
preview, which opens the file a setting changes and marks the changed lines. Add,
rename, describe and reorder the pipeline steps, edit any file by hand, add your
own files, or press **Choose** to leave out files and whole folders. Undo covers all of it. **Go to** (Ctrl+K) finds any
section, setting, file or action. **Changed** lists only the
settings that differ from the defaults, and **More > Save as my starting point**
keeps your setup in the browser for the next project. Starter scripts can be
commented-out templates, headings only, or a working example that runs end to
end. Give a **download URL**, a raw file name and a clean data
format, and the scripts get matching download, read and write code. Each step can
load packages that only it needs, and with `targets` you choose when it reruns. Figures
can be sized in inches, cm, mm or pixels, named, and saved in 2 formats. **Find in my files** selects the packages your existing scripts use, and each
package can be loaded with `library()` or only installed. **Keywords** go in the
report, `CITATION.cff`, Zenodo metadata and GitHub topics. **More > Hide
descriptions** shortens the form. The page also lists settings that would fail later. Then either:

- **Download zip**: built in your browser, nothing is uploaded. **Next steps** then
  lists the commands to install, run and commit the project.
- **Create GitHub repo**: creates the repository (personal or organization) and
  pushes the project as one commit, with topics, CI and README badges set up.
  Connect with a GitHub login (once [configured](o4_docs/workflow.md#github-login))
  or an access token. Either way the token stays in the tab's memory and is sent
  only to `api.github.com`. Prefer no token? The same dialog writes the
  equivalent `gh` commands.

Sign in with GitHub to save setups to an account, reopen them on another
computer, and duplicate, archive or delete them. You can delete the account and
everything in it at any time. Signing in is optional.

Your setup also autosaves in the browser, and can be exported to JSON, imported
back in, or shared as a link so a whole team starts from the same
configuration.

### 2 · `setup.R` (classic)

Prefer to scaffold interactively in RStudio? Drop [`setup.R`](setup.R) into an
empty project folder, open it, and run it. It prompts for the same options and
writes the structure in place (and can initialise `renv`).

## What you get

```
my-project/
├── my-project.Rproj      # open this in RStudio
├── R/
│   └── config.R          # paths, CRS, theme, set.seed() — sourced everywhere
├── README.md
├── LICENSE
├── renv.lock             # pinned package versions (when renv enabled)
├── Makefile              # `make all` runs the whole pipeline
├── 01_data/
│   ├── raw_data/         # original data, never edited
│   └── clean_data/       # processed, analysis-ready data
├── 02_scripts/
│   ├── 01_download_data.R
│   ├── 02_clean_data.R
│   ├── 03_model_data.R
│   ├── 04_visualize_data.R
│   └── 05_report_data.qmd
└── 03_outputs/
    ├── figures/
    └── tables/
```

### Reproducibility built in

- **`here::here()`** paths — scripts run correctly from anywhere.
- **`renv`** — pin and restore exact package versions across machines.
- **Seeded** — `set.seed()` wired into `R/config.R`.
- **Numbered pipeline** — download → clean → model → visualize → report.
- **`targets` (optional)** — a DAG pipeline (`_targets.R`) that skips steps whose inputs haven't changed.
- **Makefile / `run.R`** — one command to reproduce every output.
- **Docker / Dev Containers (optional)** — pin the OS + R version, or get a one-click VS Code / Codespaces environment.
- **Optional CI** — a GitHub Action that runs the pipeline on push, with or without a lockfile.
- **Published report (optional)** — a second workflow puts the HTML report on GitHub Pages.
- **Dated packages (optional)** — install CRAN as it was on a chosen day.
- **GitHub templates (optional)** — issue forms, PR template, Dependabot.
- Custom pipeline steps, folder names, packages, config variables, and folders.

## Developing the site

The web app is a static site in [`site/`](site/) — plain HTML/CSS/JS with
[JSZip](https://stuk.github.io/jszip/) for client-side zipping. No build step.

```bash
cd site
python3 -m http.server 8000   # then open http://localhost:8000
```

The project generators live in `site/app.js` and mirror the output of
`setup.R`; GitHub publishing is in `site/github.js`. Pushes to `main` that touch `site/` are deployed to GitHub Pages by
[`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml).

> **Enabling Pages:** in repo **Settings → Pages**, set **Source** to
> **GitHub Actions**.

## License

MIT — see [LICENSE](LICENSE).
