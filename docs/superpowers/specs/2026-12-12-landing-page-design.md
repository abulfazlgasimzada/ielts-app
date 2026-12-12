# Bandwise landing page — design (short)

Approved by the owner on 2026-12-12.

## Intent
A promo page for Bandwise at **bandwise.desttex.me**. A student lands, sees what the app does in real screenshots, and downloads it for their OS in one click.

## Goals / non-goals / anti-goals
- Goals: one-click download for the visitor's OS; Apple-like simplicity; light and dark.
- Non-goals: blog, docs, accounts, analytics, test content on the page.
- Anti-goals ("AI slop"): generated images, trendy web fonts (Inter, Space Grotesk…), gradient blobs, emoji icons, stock illustrations, template look.

## Approaches
- **Plain static HTML/CSS + a little JS** (picked): fast, no build, works on GitHub Pages as is.
- Astro/Next: build step and tooling for a single page — overkill.
- Ready-made template: gives exactly the template look we want to avoid.

## Decisions
- Repo `abulfazlgasimzada/bandwise-site`, GitHub Pages from `main`, `CNAME` = `bandwise.desttex.me`. Owner adds DNS: `CNAME bandwise → abulfazlgasimzada.github.io`.
- Font: system stack (SF Pro on Mac, Segoe UI on Windows). Colours: white/black, single accent = app red (`#c8102e`, dark `#ff6b7d`); follows `prefers-color-scheme`.
- Images: fresh clean screenshots of the real app (no arrows), light and dark, taken with Playwright from `sample-content`.
- Sections: hero (icon, name, "Free IELTS practice", OS download button, exam screenshot) → Reading / Listening / Writing → real exam feel → Writing feedback with your own Gemini key → results & history → free and open source → footer (GitHub, install help, by desttex: desttex.me, Instagram; "not affiliated with IELTS, Cambridge, British Council or IDP").
- Download: JS reads the latest release from the GitHub API, picks `.dmg`/`.exe` by OS, falls back to the Releases page.

## Left to the builder
Exact copy wording, spacing, image sizes/format, which screenshots per section.
