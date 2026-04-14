import type { AuditConfig, CategoryWeight, CategoryName } from "./types.js";

export const DEFAULT_CONFIG: Omit<AuditConfig, "url"> = {
  maxPages: 50,
  concurrency: 5,
  delayMs: 200,
  timeout: 15000,
  depth: 2,
  output: "console",
  verbose: false,
  userAgent:
    "AEO-Auditor/0.1 (+https://github.com/AEO-Auditor/aeo-auditor)",
};

export const DEFAULT_WEIGHTS: CategoryWeight[] = [
  { category: "discovery", weight: 25 },
  { category: "content-structure", weight: 20 },
  { category: "token-economics", weight: 20 },
  { category: "capability-signaling", weight: 15 },
  { category: "analytics-readiness", weight: 10 },
  { category: "ux-bridge", weight: 10 },
];

export const CATEGORY_LABELS: Record<CategoryName, string> = {
  discovery: "Discovery",
  "content-structure": "Content Structure",
  "token-economics": "Token Economics",
  "capability-signaling": "Capability Signaling",
  "analytics-readiness": "Analytics Readiness",
  "ux-bridge": "UX Bridge",
};

/** Known AI agent user-agents to check in robots.txt */
export const AI_AGENT_USER_AGENTS = [
  "GPTBot",
  "ChatGPT-User",
  "ClaudeBot",
  "Claude-Web",
  "Anthropic",
  "Google-Extended",
  "CCBot",
  "PerplexityBot",
  "Bytespider",
  "Cohere-ai",
  "FacebookBot",
  "Meta-ExternalAgent",
  "Amazonbot",
  "YouBot",
  "Applebot-Extended",
];

/** Known AI coding agent HTTP signatures */
export const AI_CODING_AGENT_SIGNATURES: Record<string, string> = {
  "Claude Code": "axios/1.8",
  Cline: "curl/8",
  Cursor: "got (sindresorhus/got)",
  Windsurf: "colly",
  Aider: "Mozilla/5.0 (Playwright)",
  "VS Code Copilot": "Electron",
  OpenCode: "Mozilla/5.0 (Playwright)",
  Junie: "curl/8",
};

/** AI referral sources to track in analytics */
export const AI_REFERRAL_SOURCES = [
  "chatgpt.com",
  "claude.ai",
  "perplexity.ai",
  "labs.perplexity.ai",
  "copilot.microsoft.com",
  "gemini.google.com",
  "platform.openai.com",
  "link.edgepilot.com",
];

/** Token thresholds */
export const TOKEN_THRESHOLDS = {
  /** Pages above this are flagged as too large for agents */
  maxPageTokens: 30000,
  /** Ideal max for getting started pages */
  idealQuickStartTokens: 15000,
  /** Ideal max for API reference pages */
  idealApiRefTokens: 25000,
  /** Ideal max for conceptual guides */
  idealGuideTokens: 20000,
  /** Target average across all pages */
  targetAverageTokens: 8000,
  /** Max acceptable token count for llms.txt itself */
  maxLlmsTxtTokens: 5000,
};

/** URLs to probe for OpenAPI/Swagger specs */
export const OPENAPI_PROBE_PATHS = [
  "/openapi.json",
  "/openapi.yaml",
  "/openapi.yml",
  "/swagger.json",
  "/swagger.yaml",
  "/swagger.yml",
  "/api-docs",
  "/v1/openapi.json",
  "/v2/openapi.json",
  "/v3/openapi.json",
  "/.well-known/openapi.json",
];

/** URLs to probe for skill.md */
export const SKILL_MD_PROBE_PATHS = [
  "/skill.md",
  "/.well-known/skill.md",
  "/SKILL.md",
];

/** URLs to probe for agent-permissions.json */
export const AGENT_PERMISSIONS_PROBE_PATHS = [
  "/agent-permissions.json",
  "/.well-known/agent-permissions.json",
  "/.well-known/ai-plugin.json",
];
