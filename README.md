# AEO Auditor

Audit any website for AI agent readiness. Think Lighthouse, but for AI coding agents.

AI agents like Claude Code, Cursor, Cline, and Copilot are already consuming your documentation. They fetch it as raw text, strip the HTML, count the tokens, and either use it as context or silently discard it. AEO Auditor checks whether your site is built for this reality.

## Quick Start

```bash
npx aeo-auditor https://docs.example.com
```

Or install globally:

```bash
npm install -g aeo-auditor
aeo-audit https://docs.example.com
```

## What It Checks

AEO Auditor runs six categories of checks, each scored 0-100 and weighted into an overall grade:

| Category | Weight | What It Checks |
|----------|--------|----------------|
| **Discovery** | 25% | `llms.txt` presence and quality, `robots.txt` AI agent blocking (15 known agents), `agent-permissions.json`, sitemap |
| **Content Structure** | 20% | Heading hierarchy, Markdown variants, outcome statements, code blocks with language tags, tables, signal-to-noise ratio, semantic HTML (`<main>`, `<article>`) |
| **Token Economics** | 20% | Per-page token counts, pages exceeding 30K tokens, token metadata in headers/meta tags, average page size |
| **Capability Signaling** | 15% | `skill.md`, OpenAPI/Swagger specs (11 paths probed), MCP references, JSON-LD structured data (parsed from `<script type="application/ld+json">`) |
| **Analytics Readiness** | 10% | 20+ analytics tools detected from script tags (GA4, GTM, Meta Pixel, Hotjar, Segment, Mixpanel, etc.), server-side headers, AI referral source guidance |
| **UX Bridge** | 10% | Markdown URL variants (`.md` suffix, `?format=md`), `<link rel="alternate" type="text/markdown">`, semantic HTML wrappers |

## Key Features

### Auto-Generated Fix Files

```bash
aeo-audit https://example.com --generate-fixes
```

Generates ready-to-deploy files based on your crawled data:
- **llms.txt** - structured index of all your pages with descriptions and token counts
- **skill.md** - capability declaration with frontmatter, features, and doc links
- **robots-txt-fix.txt** - exact directives to unblock AI agents (if any are blocked)
- **token-meta-snippet.html** - meta tag and server-side middleware code for exposing token counts

### Competitive Benchmarking

```bash
aeo-audit compare https://your-docs.com https://competitor-docs.com
```

Side-by-side comparison showing:
- Overall scores and grades
- Per-category winner with point differentials
- Page stats (token counts, signal-to-noise ratio)
- Category-level advantages for each site

### Signal-to-Noise Ratio

Every page gets a signal-to-noise measurement: what percentage of the HTML tokens are actual content vs. navigation chrome, sidebars, footers, and boilerplate. This tells you exactly how much of an agent's context budget is wasted on noise.

### Historical Tracking

Each audit automatically saves to `.aeo-history.json`. On subsequent runs, the report shows trend data:

```
Trend (vs. Previous Audit)
Overall: 42 (F) ^ 67 (C)  +25 points
  Discovery              50% -> 80%  +30
  Content Structure      28% -> 45%  +17
  3-audit improvement streak!
```

### JSON-LD Structured Data Detection

The auditor parses actual `<script type="application/ld+json">` blocks from page bodies (not just meta tags), identifying schema.org types like Organization, WebSite, WebAPI, SoftwareApplication, and Action types.

### Analytics Script Detection

Detects 20+ analytics and tracking tools from script tags, including: Google Tag Manager, GA4, Meta Pixel, Hotjar, Segment, Mixpanel, Amplitude, Plausible, Fathom, Matomo, PostHog, Heap, Cookiebot, HubSpot, Clarity, LinkedIn Insight, TikTok Pixel, and more.

## Output Formats

### Console (default)

```bash
aeo-audit https://docs.example.com
```

Colored terminal output with score bars, signal-to-noise data, actionable fix instructions with code examples, and generated file summaries.

### JSON

```bash
aeo-audit https://docs.example.com -o json -f report.json
```

Full structured report for programmatic consumption or CI integration.

### HTML

```bash
aeo-audit https://docs.example.com -o html -f report.html
```

Self-contained HTML report with dark theme, score gauges, signal-to-noise columns, JSON-LD detection, fix previews with copy buttons, and page-level analysis.

## CLI Reference

```
aeo-audit <url> [options]

Options:
  -o, --output <format>     Output format: console, json, html (default: console)
  -f, --file <path>         Write report to file
  -d, --depth <n>           Crawl depth (default: 2)
  -m, --max-pages <n>       Max pages to audit (default: 50)
  -c, --concurrency <n>     Parallel requests (default: 5)
  --delay <ms>              Delay between requests in ms (default: 200)
  --timeout <ms>            Request timeout in ms (default: 15000)
  --categories <list>       Comma-separated categories to audit
  --generate-fixes          Auto-generate fix files (llms.txt, skill.md, etc.)
  --history <path>          Path to history file (default: .aeo-history.json)
  -v, --verbose             Verbose output
  --version                 Show version
  -h, --help                Show help

Subcommands:
  compare <urlA> <urlB>     Compare AEO scores of two sites side-by-side
```

## GitHub Action

Add AEO checks to your CI/CD pipeline:

```yaml
- name: AEO Audit
  uses: your-username/aeo-auditor@v1
  with:
    url: https://docs.example.com
    threshold: 60
    generate-fixes: true
```

The action fails the step if the score drops below your threshold, making it a quality gate for documentation changes.

### Action Inputs

| Input | Required | Default | Description |
|-------|----------|---------|-------------|
| `url` | Yes | - | URL to audit |
| `max-pages` | No | 50 | Maximum pages to crawl |
| `depth` | No | 2 | Crawl depth |
| `threshold` | No | 50 | Minimum passing score |
| `output` | No | console | Output format |
| `generate-fixes` | No | false | Generate fix files |

### Action Outputs

| Output | Description |
|--------|-------------|
| `score` | Overall AEO score (0-100) |
| `grade` | Letter grade (A+ through F) |
| `report-path` | Path to report file |

## Programmatic API

```typescript
import { audit, compareSites } from 'aeo-auditor';

// Single site audit
const report = await audit('https://docs.example.com', {
  maxPages: 20,
  depth: 1,
  generateFixes: true,
});

console.log(`Score: ${report.overallScore}/100 (${report.grade})`);
console.log(`Signal:Noise: ${Math.round(
  report.pageResults.reduce((s, p) => s + p.signalToNoiseRatio, 0) / report.pageResults.length * 100
)}%`);

// Competitive benchmark
const comparison = await compareSites(
  'https://your-docs.com',
  'https://competitor-docs.com',
  { maxPages: 30 },
);

console.log(`Winner: ${comparison.summary.winner}`);
```

## Scoring

| Grade | Score Range |
|-------|-------------|
| A+ | 90-100 |
| A | 80-89 |
| B | 70-79 |
| C | 60-69 |
| D | 50-59 |
| F | Below 50 |

The CLI exits with code 1 if the overall score is below 50, making it suitable for CI/CD gates.

## AI Agent Signatures

The tool detects these AI coding agent HTTP fingerprints:

| Agent | HTTP Signature |
|-------|---------------|
| Claude Code | `axios/1.8` |
| Cline | `curl/8` |
| Cursor | `got (sindresorhus/got)` |
| Windsurf | `colly` |
| Aider | `Mozilla/5.0 (Playwright)` |
| VS Code Copilot | `Electron` |

## Where to Start

If you're looking at a low score:

1. **Run with --generate-fixes** - get ready-to-deploy llms.txt and skill.md in seconds
2. **Audit your robots.txt** - the tool flags blocked AI agents and generates the exact fix
3. **Check your signal-to-noise ratio** - if it's below 50%, agents are wasting half their context on navigation chrome
4. **Compare with a competitor** - nothing drives action like seeing someone else scoring higher

## Requirements

- Node.js 18 or higher

## Contributing

Contributions are welcome. Please open an issue first to discuss what you'd like to change.

```bash
git clone https://github.com/your-username/aeo-auditor.git
cd aeo-auditor
npm install
npm run dev -- https://example.com
npm test
```

## License

MIT
