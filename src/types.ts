/**
 * Core type definitions for the AEO Auditor.
 */

export interface AuditConfig {
  url: string;
  maxPages: number;
  concurrency: number;
  delayMs: number;
  timeout: number;
  depth: number;
  output: "console" | "json" | "html";
  outputPath?: string;
  verbose: boolean;
  categories?: string[];
  userAgent: string;
  generateFixes?: boolean;
  historyPath?: string;
}

export interface PageResult {
  url: string;
  statusCode: number;
  contentType: string;
  tokenCount: number;
  rawTextLength: number;
  /** Total token count of the full HTML before stripping noise */
  rawHtmlTokenCount: number;
  /** Ratio of content tokens to raw HTML tokens (0-1). Higher = cleaner. */
  signalToNoiseRatio: number;
  headings: HeadingNode[];
  hasMarkdownVariant: boolean;
  markdownVariantUrl?: string;
  hasTables: boolean;
  tableCount: number;
  hasCodeBlocks: boolean;
  codeBlockCount: number;
  codeBlockLanguages: string[];
  hasOutcomeStatement: boolean;
  firstParagraphText: string;
  meta: Record<string, string>;
  responseHeaders: Record<string, string>;
  links: string[];
  fetchTimeMs: number;
  /** JSON-LD structured data blocks found on the page */
  jsonLd: JsonLdBlock[];
  /** Whether a <main> or <article> element wraps the content */
  hasSemanticWrapper: boolean;
  /** Detected analytics scripts (GA4, GTM, etc.) */
  detectedScripts: string[];
}

export interface JsonLdBlock {
  type: string | string[];
  data: Record<string, unknown>;
}

export interface HeadingNode {
  level: number;
  text: string;
}

export interface Finding {
  severity: "pass" | "info" | "warn" | "fail";
  rule: string;
  message: string;
  url?: string;
  data?: Record<string, unknown>;
  /** Actionable fix instruction */
  fix?: string;
}

export interface CategoryResult {
  category: CategoryName;
  label: string;
  score: number;
  maxScore: number;
  findings: Finding[];
}

export type CategoryName =
  | "discovery"
  | "content-structure"
  | "token-economics"
  | "capability-signaling"
  | "analytics-readiness"
  | "ux-bridge";

export interface CategoryWeight {
  category: CategoryName;
  weight: number;
}

export interface AuditReport {
  target: string;
  timestamp: string;
  version: string;
  duration: number;
  pagesAudited: number;
  categories: CategoryResult[];
  overallScore: number;
  grade: string;
  pageResults: PageResult[];
  /** Auto-generated fix files when --generate-fixes is used */
  generatedFixes?: GeneratedFix[];
  /** Historical comparison when history is available */
  history?: HistoryEntry[];
}

export interface GeneratedFix {
  filename: string;
  content: string;
  description: string;
}

export interface HistoryEntry {
  timestamp: string;
  overallScore: number;
  grade: string;
  categoryScores: Record<string, number>;
}

/** Comparison report for two sites */
export interface ComparisonReport {
  siteA: AuditReport;
  siteB: AuditReport;
  timestamp: string;
  version: string;
  summary: ComparisonSummary;
}

export interface ComparisonSummary {
  winner: string;
  scoreDiff: number;
  categoryComparisons: CategoryComparison[];
}

export interface CategoryComparison {
  category: CategoryName;
  label: string;
  scoreA: number;
  scoreB: number;
  winner: "A" | "B" | "tie";
}

export interface RobotsDirective {
  userAgent: string;
  disallowPaths: string[];
  allowPaths: string[];
  crawlDelay?: number;
}

export interface LlmsTxtEntry {
  title: string;
  url: string;
  description?: string;
}

export interface LlmsTxtFile {
  title?: string;
  description?: string;
  entries: LlmsTxtEntry[];
  rawContent: string;
  tokenCount: number;
}

export interface SkillMdFile {
  name?: string;
  description?: string;
  capabilities: string[];
  inputs: string[];
  constraints: string[];
  docLinks: string[];
  rawContent: string;
}

export interface SiteData {
  baseUrl: string;
  pages: Map<string, PageResult>;
  robotsTxt?: string;
  robotsDirectives: RobotsDirective[];
  llmsTxt?: LlmsTxtFile;
  skillMd?: SkillMdFile;
  agentPermissionsJson?: Record<string, unknown>;
  hasOpenApiSpec: boolean;
  openApiUrls: string[];
  sitemapUrls: string[];
}
