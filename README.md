# Précis

Local-first editorial resume builder running directly in the browser. Manage multiple resume variants in IndexedDB, import PDF/JSON/YAML files, match ATS keywords against job descriptions, optionally tailor summaries and bullets with your own AI API key, and print crisp PDFs.

Inspired by [AienTech/dossier](https://github.com/AienTech/dossier).

- **Live:** [https://precis.pages.dev/](https://precis.pages.dev/)
- **Source:** [https://github.com/AaronStoneA113/precis](https://github.com/AaronStoneA113/precis)

## Features

- **Local-first storage:** Saves resume variants and AI settings in IndexedDB (`src/lib/storage.ts`). No accounts or backend database required.
- **Import and export:** Parse existing PDF resumes locally with PDF.js (`src/lib/pdfImport.ts`), and import or export JSON and YAML (`js-yaml`).
- **ATS keyword matching:** Score resume coverage against a pasted job description and surface matched and missing keywords (`src/lib/ats.ts`).
- **BYOK AI tailoring:** Optional summary and bullet tailoring (`src/lib/ai.ts`) supporting Gemini, OpenAI, Anthropic, Ollama, and custom OpenAI-compatible endpoints (including model listing).
- **Editorial themes and layout controls:** 7 built-in themes (`editorial`, `serif`, `mono`, `minimal`, `swiss`, `executive`, `teal`), reorderable and hideable sections, plus custom sections.
- **Print-ready PDF:** Browser print layout tuned for clean PDF export.

## Tech Stack

- React 19 + TypeScript + Vite 8
- Tailwind CSS v4 (`@tailwindcss/vite`)
- `pdfjs-dist` (local PDF text extraction)
- `js-yaml` (YAML import/export)
- `lucide-react` (icons)
- Cloudflare Workers/Pages via `@cloudflare/vite-plugin` and Wrangler
- Oxlint (`oxlint`)

## Local Development

```bash
npm install
npm run dev
```

## Scripts

| Command | Action |
| :--- | :--- |
| `npm run dev` | Start the Vite dev server |
| `npm run build` | Type-check (`tsc -b`) and build for production |
| `npm run lint` | Run `oxlint` |
| `npm run preview` | Build and run locally via `wrangler dev` |
| `npm run deploy` | Build and deploy via `wrangler deploy` |

## Project Structure

```text
src/
  App.tsx                  Main workspace, editor, and preview UI
  components/
    PeriodPicker.tsx       Date range selector
    Tip.tsx                Inline helper tooltip
  lib/
    ai.ts                  BYOK AI summary/bullet tailoring and model fetch
    ats.ts                 Job description keyword matching
    pdfImport.ts           Client-side PDF resume parser (PDF.js)
    storage.ts             IndexedDB persistence and JSON/YAML import/export
  types/
    resume.ts              Data types, themes, defaults, and sample resume
```

## Privacy

All resume editing, storage, PDF parsing, and ATS matching stay in your browser. External requests only happen if you configure an AI provider and trigger tailoring or model listing.

## License

See [LICENSE](LICENSE).
