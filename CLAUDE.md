# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this repo is

`digitalden.cloud` — Deniz Yilmaz's technical blog. It is a **fork of the Chirpy Jekyll theme repo used as a site**, so the full theme source (`_layouts/`, `_includes/`, `_sass/`, `_javascript/`) lives here *and* `_config.yml` sets `theme: jekyll-theme-chirpy` with the gem pinned in `Gemfile`. Local files override the gem's, so edit the local copies — but expect upstream theme files everywhere and treat `README.md`, `docs/`, `jekyll-theme-chirpy.gemspec`, `tools/release.sh`, `.github/workflows/{cd,ci,publish,stale,pr-filter}.yml` as upstream theme plumbing, not this site's.

Two things are genuinely site-specific and worth knowing about: the **content** (`_posts/`, `_tabs/`) and the **Bedrock agent pipeline** (`scripts/`, `_tabs/agent.md`, `assets/landing/`, `.github/workflows/kb-sync.yml`).

## Commands

```bash
npm ci && npm run build   # REQUIRED before any Jekyll build — see below
bash tools/run.sh          # serve at 127.0.0.1:4000 with livereload
bash start_jekyll.sh       # serve on 0.0.0.0:8080 (container/remote)
bash tools/test.sh         # production build + htmlproofer (what CI runs)

npm test                   # lint:js + lint:scss
npm run lint:js            # eslint (_javascript/ and root *.js only)
npm run lint:scss          # stylelint _sass/**/*.scss
npm run lint:fix:scss
npm run watch:js           # rollup -w while editing _javascript/
```

`npm run build` is not optional: it produces `_sass/vendors/_bootstrap.scss` (purgecss) and `assets/js/dist/*.min.js` (rollup). Both are gitignored, so a fresh clone will build a broken site until it runs. `assets/lib/` is a git submodule (`chirpy-static-assets`) — `git submodule update --init` if it's empty.

There is no test suite; `tools/test.sh` is the only correctness gate (broken internal links, malformed HTML).

Commits are linted by husky + commitlint (conventional commits, `feat:` / `fix:` / `docs:` / `chore:` / `refactor:`).

## Deploy

`.github/workflows/pages-deploy.yml` is the live path: push to `main` → npm build → `jekyll b` (JEKYLL_ENV=production) → htmlproofer → GitHub Pages. Custom domain in `CNAME`.

## Posts

`_posts/YYYY-MM-DD-slug.md`. Permalink is `/posts/:title/` — **renaming a file breaks its URL and its knowledge-base entry**. Future-dated files build locally but are excluded from the KB export.

Front matter follows this shape (see `_posts/2026-06-12-one-site-two-clouds.md`):

```yaml
title: "..."
date: 2026-06-12 21:00:00 +0100
categories: [Builds]          # exactly one of: Builds | Lessons | Guides | Architecture
tags: [AWS Lambda, Jekyll, ...]
mermaid: true                 # only if the post has mermaid blocks
description: "..."            # used for SEO + post list
image:
  path: /assets/img/headers/*.webp
  lqip: data:image/webp;base64,...
```

Categories were deliberately collapsed to those four flat buckets (`b97a72f`) — don't reintroduce nested or ad-hoc ones. `_plugins/posts-lastmod-hook.rb` derives `last_modified_at` from git history, so builds need full clone depth.

## The agent (Bedrock RAG over the posts)

The `/agent/` tab embeds a terminal UI that answers questions grounded in this site's own posts, with citations.

- `scripts/kb_export.py` — strips front matter and Liquid from every published post, prepends `# title` + a `Topics:` line so taxonomy lands in the first chunk's embedding, and writes `kb_staging/<slug>.md` plus a `.metadata.json` sidecar (url/title/category/tags/date) for Bedrock filtering. `scripts/kb_about.md` is copied in as a hand-written identity document so the agent can answer "who is Deniz". `kb_staging/` is build output and gitignored.
- `.github/workflows/kb-sync.yml` — on push to `main` touching `_posts/**` or the scripts: re-export → `s3 sync --delete` to `s3://digitalden-kb-content/posts/` → start a Bedrock ingestion job (KB `VOVK5FZMIY`, eu-west-2) and poll until COMPLETE. OIDC role, no stored keys.
- `assets/landing/js/terminal.js` — frontend, calls an API Gateway → Lambda → `RetrieveAndGenerate`. Shared with the landing page on `denizyilmaz.cloud` (it branches on `#particles-js`), which is why it is plain ES5-ish JS under `assets/` rather than a rollup entry in `_javascript/` — **it is not bundled and not linted** (`assets/*` is in eslint's globalIgnores).
- `QUESTION_POOL` in `terminal.js` — suggestion chips. Chips fire on cold sessions with no conversation history, so every question must name "Deniz" explicitly (pronouns have nothing to resolve against) and must be verified against the live Lambda with `scripts/test_pool.sh` before being added.

## Frontend structure

`_javascript/*.js` are rollup entry points, one per layout (`home`, `post`, `page`, `categories`, `misc`, `commons`, `theme`); shared code lives in `_javascript/modules/`. Layouts pull the right bundle via `_includes/js-selector.html`. Styles: `_sass/main.bundle.scss` → purgecss'd bootstrap + `main.scss` → `abstracts/base/components/layout/pages`. Site-specific colour overrides go in `_sass/colors/typography-dark.scss` (`.backup` holds the original — see `CUSTOMIZATION_NOTES.md`) and `_sass/variables-hook.scss`.
