# AGENTS.md

This file provides context for AI coding agents working on this project.

## Project Overview

AEO Auditor is a CLI tool and Node.js library that audits websites for AI agent readiness. It checks whether documentation and content are discoverable, parseable, and token-efficient for AI coding agents like Claude Code, Cursor, Cline, and others.

## Project Structure

```
bin/aeo-audit.ts          # CLI entry point
src/
  index.ts                # Programmatic API entry
  cli.ts                  # Commander CLI definition
  config.ts               # Default thresholds, agent signatures, category weights
  types.ts                # All TypeScript interfaces
  crawler/
    index.ts              # BFS crawler orchestrator
    fetcher.ts            # HTTP fetch with retry/timeout
    sitemap.ts            # Sitemap parser
    link-extractor.ts     # Same-origin link extraction
  parsers/
    robots.ts             # robots.txt parser
    llms-txt.ts           # llms.txt parser
    skill-md.ts           # skill.md parser
  auditors/
    index.ts              # Auditor orchestrator
    discovery.ts          # llms.txt, robots.txt, agent-permissions.json
    content-structure.ts  # Headings, markdown, outcome statements, code, tables
    token-economics.ts    # Token counts, thresholds, metadata
    capability-signaling.ts # skill.md, OpenAPI, MCP, structured data
    analytics-readiness.ts  # AI referral tracking, agent fingerprints
    ux-bridge.ts          # Copy for AI, markdown URLs, semantic HTML
  scoring/
    index.ts              # Weighted score aggregation
  reporters/
    console.ts            # Terminal output with chalk
    json.ts               # JSON file output
    html.ts               # Self-contained HTML report
  utils/
    tokens.ts             # Token estimation (chars/4 approximation)
    logger.ts             # Configurable log levels
    url.ts                # URL normalization, same-origin checks
```

## Tech Stack

- TypeScript with ES modules (Node16 module resolution)
- Node.js >= 18
- Key dependencies: commander, chalk, cheerio, p-limit, undici
- Build: `tsc` via tsconfig.build.json
- Dev: `tsx` for running TypeScript directly
- Tests: vitest

## Development Commands

```bash
npm run dev -- https://example.com    # Run without building
npm run build                          # Compile TypeScript
npm run typecheck                      # Type check without emit
npm test                               # Run tests
```

## Architecture Notes

- Each auditor in `src/auditors/` receives a `SiteData` object and returns a `CategoryResult`
- Scoring is a weighted average of normalized category scores (0-100)
- The crawler respects robots.txt crawl-delay and uses p-limit for concurrency
- Token counting uses chars/4 approximation (no heavy WASM dependency)
- HTML reporter is fully self-contained (inline CSS, no external dependencies)

## Adding a New Audit Category

1. Create a new file in `src/auditors/` following the pattern in existing auditors
2. Add the category name to `CategoryName` type in `src/types.ts`
3. Add default weight in `src/config.ts` `DEFAULT_WEIGHTS`
4. Add label in `src/config.ts` `CATEGORY_LABELS`
5. Wire it into `src/auditors/index.ts`
