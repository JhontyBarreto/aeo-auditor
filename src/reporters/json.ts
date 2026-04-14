/**
 * JSON reporter.
 * Outputs the full audit report as structured JSON.
 */

import { writeFile } from "node:fs/promises";
import type { AuditReport } from "../types.js";
import { log } from "../utils/logger.js";

export async function reportJson(
  report: AuditReport,
  outputPath?: string,
): Promise<void> {
  const json = JSON.stringify(report, null, 2);

  if (outputPath) {
    await writeFile(outputPath, json, "utf-8");
    log(`\n  JSON report written to ${outputPath}`);
  } else {
    console.log(json);
  }
}
