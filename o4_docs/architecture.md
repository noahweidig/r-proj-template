# Architecture

There are **two generators** that emit the same reproducible R project. Keeping
them in agreement is the central design constraint of this repo.

## 1. `setup.R` (classic, interactive)

A single R script dropped into an empty folder and run in RStudio. It prompts
for a handful of options (project name, author, CRS, numbering style, renv),
then writes the directory tree and files in place. It is deliberately simple and
covers a fixed, spatial-leaning setup.

## 2. The web app (`site/`)

A static, build-step-free site — plain HTML/CSS/JS — that mirrors `setup.R` but
exposes far more toggles and builds the project as a zip in the browser with
[JSZip](https://stuk.github.io/jszip/). Nothing is uploaded unless the user
pushes to GitHub or saves a setup to an account.

```
site/
├── index.html   # the builder form, file browser, GitHub dialog, FAQ
├── style.css    # all styling (light/dark themes via CSS variables)
├── app.js       # the generator: PACKAGES catalogue, PRESETS, gen* functions
├── github.js    # creates a repository and pushes through api.github.com
├── account.js   # sign-in, saved projects, account deletion (the #projects view)
├── callback.*   # where GitHub returns after login; hands the code to the builder
├── theme.js     # sets the theme before first paint
└── vendor/      # JSZip + FileSaver (client-side zipping/download)
```

### How `app.js` is organised

- `PACKAGES` — the package catalogue (order = load order in `R/config.R`).
- `TOGGLES` — every on/off option, grouped; rendered into the form.
- `PRESETS` — named starting points that patch the form.
- `readConfig()` — reads the form into a plain config object `c`.
- `gen*()` functions — one per generated file (`genConfig`, `genReadme`,
  `genMakefile`, `genTargetsFile`, …). Each returns file **text**.
- `buildTree()` — the ASCII tree written into the generated README.
- `buildFiles(c)` — assembles the `{ path: content }` map that becomes the zip.
- `refreshPreview()` — shows `buildFiles` output in the file browser.
- `downloadZip()` — zips `buildFiles` output and triggers the download.

### How `github.js` publishes

1. `POST /user/repos` (or `/orgs/{org}/repos`) with `auto_init`, because the Git
   data API rejects empty repositories.
2. Create a tree and a parentless commit, then force-update the default branch,
   leaving one commit. This only ever runs on a repository the page just created.
3. Set topics. A failure here is reported but does not fail the publish.

If step 2 fails, the repository is remembered so the button retries the push.
The token is held in a variable only: never store it, log it or put it in the
DOM. The page's Content-Security-Policy limits requests to `api.github.com` (plus the login function once configured), so
inline scripts and `style=""` attributes will not work.

### GitHub login

`github.js` opens GitHub in a popup (OAuth with PKCE and `state`). `callback.js`
sends the result back over a `BroadcastChannel`. `neon/ghlogin.mjs`, a Neon
Function, swaps the code for a token because GitHub requires the client secret
there. This route (`POST /`) stores nothing. With `OAUTH` unset in
`github.js`, only the access-token form shows.

### Accounts and saved projects

The same function has the account routes, listed at the top of
`neon/ghlogin.mjs`. Tables are in `neon/schema.sql`.

- Signing in requests no GitHub scopes. The function reads the user's ID and
  login, revokes the GitHub token, and returns its own 30-day session token.
  Publishing uses a separate login, and its token is never stored.
- The session token is in `localStorage`, because the function is on another
  site and browsers block its cookies. Any page on `noahweidig.com` can read it.
  The database has only its SHA-256 hash.
- A saved project is the `getFormState()` JSON. `project` in `app.js` links the
  form to it, and is stored inside the autosave so the two always match.
- Saving is last-write-wins when a project is open on 2 devices.

## Generated project shape

```
my-project/
├── my-project.Rproj
├── R/
│   ├── config.R        # paths, CRS, theme, set.seed() — sourced everywhere
│   └── functions.R     # only when targets is enabled
├── 01_data/{raw_data,clean_data}/
├── 02_scripts/         # numbered pipeline: download → clean → model → visualize → report
└── 03_outputs/{figures,tables}/
```

Every script starts with `source(here::here("R", "config.R"))`, so paths and
packages are consistent no matter where a script is run from.

## Deployment

`.github/workflows/deploy-pages.yml` publishes `site/` to GitHub Pages on pushes
to `main` that touch `site/`. There is no build step — the deployed files are the
source files.
