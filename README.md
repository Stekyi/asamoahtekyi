# Samuel Asamoah Tekyi — research & practice

A publication-oriented academic and research identity site for Samuel Asamoah Tekyi. It presents current MSc research, evolving questions in AI governance, projects, writing, credentials and collaboration opportunities. Personal claims are grounded in the supplied CVs; unverified publication, credential and contact details are not invented.

The working directory was empty apart from the supplied prompt and PDFs, so this is a fresh project rather than a migration from an existing framework.

## Technology

- **Astro 5** static site generator; semantic HTML with minimal client-side JavaScript.
- **Markdown content collections** for articles, research projects, publications, credentials and events.
- **Decap CMS** at `/admin/` for Git-backed editing.
- **GitHub Actions Pages** workflow for static build and deployment.

No application server or runtime environment variables are needed to serve the public site.

## Local development

Requires Node.js 22.23.4 or newer in the Node 22 line, and npm.

```sh
npm ci
npm run dev
```

Astro prints the local preview URL. The configured project base is `/asamoahtekyi/`, matching `https://Stekyi.github.io/asamoahtekyi/`.

```sh
npm run check
npm run build
npm run preview
```

Build output is written to `dist/`. The public website is generated as static files; unpublished article drafts are excluded from the build.

## GitHub Pages deployment

`.github/workflows/pages.yml` builds on pushes to `main` and on manual workflow dispatch. It installs the lockfile dependencies, runs the Astro build, uploads `dist/` and deploys with the GitHub Pages Actions artifact.

1. Push the repository to `Stekyi/asamoahtekyi` on the `main` branch.
2. In GitHub, open **Settings → Pages** and set **Build and deployment → Source** to **GitHub Actions**.
3. Ensure Actions are enabled and the workflow has Pages write and OIDC permissions (already declared).
4. The deployed project-site URL is `https://Stekyi.github.io/asamoahtekyi/`.

Astro’s `base` setting prefixes internal links and assets for repository/project-site hosting. For a future custom domain or root-site deployment, update `site` and `base` in `astro.config.mjs`, then update `site_url`, `display_url` and `logo_url` in `public/admin/config.yml`. Add the custom domain in GitHub Pages settings and provide its DNS records there; do not commit a domain file until the domain is selected.

## Content structure

```text
src/content/
  articles/       Markdown essays and research notes (drafts stay unpublished)
  projects/       Research and technical project records
  publications/   Publication and research-output records
  credentials/     Credential records (no private certificate scans)
  events/          Public event records and photo galleries
  pages/
    biography.json
    consulting.json
    cv.json
public/
  admin/          Decap CMS entry point and configuration
  downloads/      CV PDFs
  uploads/        CMS-managed images and files (created on first upload)
```

Each Markdown file is a record with YAML frontmatter and a Markdown body. Stable page URLs use the file name as the slug. `src/content.config.ts` documents and validates the fields used for each collection.

### Add an article without the CMS

Create `src/content/articles/my-research-note.md`:

```yaml
---
title: A working title
subtitle: Optional explanatory subtitle
date: 2026-12-03
updated:
author: Samuel Asamoah Tekyi
type: Research note
category: AI Governance
tags:
  - AI governance
abstract: A concise, factual description of the article.
featured: false
status: draft
cover:
references:
  - label: A cited source
    url: https://example.org/source
---

Write the article in Markdown. Use headings, lists, quotations, links,
tables and fenced code blocks as needed. Add sources to `references`.
```

Drafts are deliberately omitted from public listings, routes and the sitemap. Set `status: published` only when ready, then build and deploy. Article pages include reading time, publication metadata, references, social sharing tags and Article JSON-LD.

### Add a research project

Add a Markdown file under `src/content/projects/` with `title`, `summary`, `area`, `status`, and optional `year`, `methods`, `technologies`, `outcomes`, `organisation`, `github`, `paper`, `demo`, `pdf`, `doi` and `featured` fields. Avoid client-confidential details and only attach public resources.

### Add a publication / output

Add a Markdown file under `src/content/publications/`. Provide authors, year, venue, abstract, keywords, type and an accurate status; add DOI, PDF, preprint, code, citation and BibTeX only when verified. The listing supports works in progress and does not imply publication or acceptance.

### Add a credential

Add a Markdown record under `src/content/credentials/` with name, issuer, year and category. Credential ID, verification URL and expiry are optional. Certificate scans are deliberately not uploaded to the public CMS.

### Manage CVs and events

The two CV file links are managed in the **CV downloads** entry in Decap CMS. Upload replacement PDFs there; they are public files stored in the repository. The public Events page is managed through **Events & Engagement**. Add event details and public-safe photos, then set the status to `published` when they are ready to appear. Photos uploaded through the CMS are committed under `public/uploads/` and are publicly accessible.

There is no need for a separate database for this site: GitHub-backed Decap CMS stores event details in Markdown and the CV file paths in JSON. For private certificate images, create a private bucket in **Cloudflare Dashboard → R2 Object Storage**, leave public access and custom domains disabled, and upload the images there. This dashboard-only R2 workflow is separate from the website; certificate scans are not displayed or uploaded through the public CMS.

Biography and consulting services are edited in `src/content/pages/biography.json` and `consulting.json`, or in the matching **Site pages** files in Decap CMS.

## Editorial CMS setup and authentication

The admin UI is available at `/asamoahtekyi/admin/` after deployment. For local preview, open `http://localhost:4321/asamoahtekyi/admin/index.html`. GitHub Pages is static and cannot safely store OAuth client secrets or perform GitHub OAuth itself.

The OAuth proxy is a separate Cloudflare Worker in `oauth-proxy/`. It keeps the GitHub OAuth secret server-side, validates the OAuth state, and sends the resulting token back to Decap CMS. The CMS `base_url` already points to `https://asamoahtekyi-decap-oauth.samuel-asamoah-tekyi.workers.dev`; sign-in remains unavailable until its GitHub OAuth secrets are configured.

### Deploy the OAuth Worker

1. In a terminal, change to `oauth-proxy/`, run `npm install`, `npx wrangler login`, then `npm run deploy`. This deploys the Worker and prints its URL, usually `https://asamoahtekyi-decap-oauth.<account>.workers.dev`. The `/health` path should return `ok`. The Worker can be deployed before OAuth secrets are added; sign-in will remain unavailable until they are configured.
2. Create a GitHub OAuth App at <https://github.com/settings/applications/new>. Use the Worker URL as its homepage and set the callback URL to the same URL followed by `/callback`. Leave expiring access tokens disabled because Decap CMS does not refresh expiring GitHub tokens.
3. In the Cloudflare dashboard, open the deployed Worker’s **Settings → Variables and Secrets** and add `GITHUB_OAUTH_ID` and `GITHUB_OAUTH_SECRET` as **secrets**. Never commit or share the secret.
4. `public/admin/config.yml` uses the Worker’s public URL for `base_url` and `/auth` for `auth_endpoint`. The Worker allows the production GitHub Pages origin and local `localhost:4321` preview.
5. Push the CMS config change to deploy the site, then test a sign-in and a draft save. Editors must have write access to `Stekyi/asamoahtekyi`.

Cloudflare Pages’ Git connection deploys the static website; it does not deploy this Worker or create the GitHub OAuth App. The Worker must be deployed separately. No OAuth app or Cloudflare Worker has been deployed as part of this implementation.

The CMS uses GitHub as its backend, stores editorial changes in the repository and is configured for the editorial workflow: draft, review/publish, then commit/merge. A push to `main` triggers the Pages build. From `/admin/`, sign in with GitHub once the OAuth setup above is complete, choose **Articles & Research Notes → New article**, fill in frontmatter and Markdown, and save as a draft. When it is ready, change **Status** to `published`, then use the publishing workflow to review and publish it; the final change must reach `main` to appear on the public site.

CMS-managed images are committed under `public/uploads/` and served from `/uploads/`. The CMS also manages projects, publications, credentials, event galleries, CV downloads, biography and consulting service data. Keep uploads appropriately sized and public-safe. Never upload private certificate scans, identity documents, or other sensitive files through the Git-backed CMS.

## Git tracking policy

Track the source, GitHub Pages workflow, Worker source/configuration, CMS configuration, lockfiles, public site assets and PDFs placed in `public/downloads/` for the public CV links. The `.gitignore` keeps dependencies, build output, Wrangler state, local environment/secrets, the original project prompt and PDFs elsewhere out of Git. Do not stage credentials or private certificates; check `git status --short --untracked-files=all` before committing.

## Environment variables and secrets

There are no build-time environment variables or public API keys required. CMS OAuth is handled by the external server-side proxy; its client secret belongs only in that service’s protected secret configuration. Never add personal access tokens, OAuth secrets or private credentials to frontend files or Git history.

## Accuracy and supplied documents

The AI/data CV and data-engineering CV are provided as public downloads in `public/downloads/`; those PDFs contain personal contact details. The supplied `Certificate_list.pdf` contains no extractable certificate names or verification details, so the site does not publish it as proof of additional credentials. The AIGP record is described as reported in the supplied CV; the credential ID, verification link and certificate artefact remain unavailable.

No public email beyond the one supplied in the CV, no Google Scholar link, and no ORCID synchronisation are invented or implied. Update site profile links only when verified.
