---
name: precis
theme: Editorial Light-First (Sage & Linen / Ink & Clay)
stack: Vite + React + TypeScript + Tailwind CSS v4
---

# DESIGN.md — Précis

## 1. Visual Theme & Atmosphere
Editorial, calm, local-first workspace for building ATS-friendly resumes and job applications. The outer shell supports two locked-in palettes (**Sage & Linen** light-first and **Ink & Clay** dark), while the printable document preview remains crisp white paper with dark ink at all times.

## 2. Colours & Palette Roles

### Sage & Linen (Light Default — `[data-palette="sage-linen"]`)
- **Canvas (`--shell-bg`):** `#fdf6ed`
- **Header (`--shell-header`):** `rgba(243, 235, 223, 0.96)`
- **Strip (`--shell-strip`):** `#e9dfd0`
- **Surface (`--shell-surface`):** `#fffdf9`
- **Subcard (`--shell-subcard`):** `#faf3e8`
- **Border (`--shell-border`):** `#d5c6b4`
- **Text (`--shell-text`):** `#273026`
- **Muted (`--shell-muted`):** `#5c665a`
- **Input (`--shell-input`):** `#ffffff`
- **Accent (`--shell-accent`):** `#5f705b` (`--shell-accent-soft`: `#e5ece2`)
- **Tooltip (`--shell-tip-bg` / `--shell-tip-text`):** `#778873` / `#fdf6ed`

### Ink & Clay (Dark — `[data-palette="ink-clay"]`)
- **Canvas (`--shell-bg`):** `#1a1d46`
- **Header (`--shell-header`):** `rgba(59, 59, 94, 0.96)`
- **Strip (`--shell-strip`):** `#2a2b52`
- **Surface (`--shell-surface`):** `#3b3b5e`
- **Subcard (`--shell-subcard`):** `#24264d`
- **Border (`--shell-border`):** `#55557a`
- **Text (`--shell-text`):** `#f4f0eb`
- **Muted (`--shell-muted`):** `#c7c3d9`
- **Input (`--shell-input`):** `#24264d`
- **Accent (`--shell-accent`):** `#d5b0b0` (`--shell-accent-soft`: `#4c4668`)
- **Tooltip (`--shell-tip-bg` / `--shell-tip-text`):** `#f4f0eb` / `#1a1d46`

## 3. Typography Rules
- **UI Sans:** `"Plus Jakarta Sans", ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`
- **Editorial Serif (`.font-editorial`):** `"Newsreader", Georgia, Cambria, "Times New Roman", serif`
- **Rendering:** `-webkit-font-smoothing: antialiased`

## 4. Layout & Standardised Spacing
- Prefer full-width desktop containers with balanced horizontal padding (`px-6 sm:px-14`) over narrow `max-w-*` wrappers.
- Independent scrollable panes use thin `6px` rounded scrollbars (`rgba(148, 163, 184, 0.35)`).

## 5. Component Stylings & Elevation
- All shell surfaces, borders, buttons, dropdowns, modals, and tooltips must be driven by `--shell-*` CSS variables.
- Collapsible section headers toggle when clicking anywhere on the header (call `stopPropagation()` on nested action buttons).
- Newly added repeatable items (roles, education, projects) initialise with empty fields and placeholders—never pre-filled text.

## 6. Do's and Don'ts
- **Do** scope dark-mode overrides to `.no-print` / `.shell-root` so printable resume previews stay crisp white with dark ink.
- **Do** restrict phone inputs to `type="tel"` and `inputMode="tel"`.
- **Don't** leave unstyled native browser `title` tooltips or default browser controls anywhere.
