/**
 * CLI definition using Commander.
 */

import { Command } from "commander";
import chalk from "chalk";
import { auditAndReport } from "./index.js";
import { compareSites, reportComparison } from "./compare.js";
import { error } from "./utils/logger.js";

const VERSION = "0.2.0";

export function createCli(): Command {
  const program = new Command();

  program
    .name("aeo-audit")
    .description(
      "Audit any website for AI agent readiness (Agentic Engine Optimization)",
    )
    .version(VERSION);

  // Main audit command
  program
    .argument("<url>", "URL to audit")
    .option(
      "-o, --output <format>",
      "Output format: console, json, html",
      "console",
    )
    .option("-f, --file <path>", "Write report to file")
    .option("-d, --depth <n>", "Crawl depth", "2")
    .option("-m, --max-pages <n>", "Max pages to audit", "50")
    .option("-c, --concurrency <n>", "Parallel requests", "5")
    .option("--delay <ms>", "Delay between requests in ms", "200")
    .option("--timeout <ms>", "Request timeout in ms", "15000")
    .option(
      "--categories <list>",
      "Comma-separated categories to audit",
    )
    .option("--generate-fixes", "Auto-generate fix files (llms.txt, skill.md, etc.)", false)
    .option("--history <path>", "Path to history file for trend tracking", ".aeo-history.json")
    .option("-v, --verbose", "Verbose output", false)
    .action(async (url: string, opts) => {
      url = normalizeInputUrl(url);

      printBanner();

      try {
        const report = await auditAndReport(url, {
          output: opts.output,
          outputPath: opts.file,
          depth: parseInt(opts.depth),
          maxPages: parseInt(opts.maxPages),
          concurrency: parseInt(opts.concurrency),
          delayMs: parseInt(opts.delay),
          timeout: parseInt(opts.timeout),
          verbose: opts.verbose,
          generateFixes: opts.generateFixes,
          historyPath: opts.history,
          categories: opts.categories
            ? opts.categories.split(",").map((s: string) => s.trim())
            : undefined,
        });

        if (report.overallScore < 50) {
          process.exit(1);
        }
      } catch (err) {
        error(err instanceof Error ? err.message : String(err));
        process.exit(1);
      }
    });

  // Compare subcommand
  program
    .command("compare <urlA> <urlB>")
    .description("Compare AEO scores of two sites side-by-side")
    .option("-m, --max-pages <n>", "Max pages per site", "30")
    .option("-d, --depth <n>", "Crawl depth", "2")
    .option("--delay <ms>", "Delay between requests in ms", "300")
    .option("--timeout <ms>", "Request timeout in ms", "15000")
    .option("-o, --output <format>", "Output: console or json", "console")
    .option("-f, --file <path>", "Write JSON comparison to file")
    .option("-v, --verbose", "Verbose output", false)
    .action(async (urlA: string, urlB: string, opts) => {
      urlA = normalizeInputUrl(urlA);
      urlB = normalizeInputUrl(urlB);

      printBanner();
      console.log(chalk.dim(`  Comparing: ${urlA} vs ${urlB}\n`));

      try {
        const comparison = await compareSites(urlA, urlB, {
          maxPages: parseInt(opts.maxPages),
          depth: parseInt(opts.depth),
          delayMs: parseInt(opts.delay),
          timeout: parseInt(opts.timeout),
          verbose: opts.verbose,
        });

        if (opts.output === "json") {
          const json = JSON.stringify(comparison, null, 2);
          if (opts.file) {
            const { writeFile } = await import("node:fs/promises");
            await writeFile(opts.file, json, "utf-8");
            console.log(`  JSON comparison written to ${opts.file}`);
          } else {
            console.log(json);
          }
        } else {
          reportComparison(comparison);
        }
      } catch (err) {
        error(err instanceof Error ? err.message : String(err));
        process.exit(1);
      }
    });

  return program;
}

function normalizeInputUrl(url: string): string {
  try {
    new URL(url);
    return url;
  } catch {
    try {
      const withScheme = `https://${url}`;
      new URL(withScheme);
      return withScheme;
    } catch {
      error(`Invalid URL: ${url}`);
      process.exit(1);
    }
  }
}

function printBanner(): void {
  console.log(
    chalk.bold.cyan("\n  AEO Auditor") + chalk.dim(` v${VERSION}`),
  );
  console.log(chalk.dim("  Agentic Engine Optimization Audit\n"));
}
