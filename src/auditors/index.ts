/**
 * Auditor orchestrator.
 * Runs all category auditors and collects results.
 */

import type { AuditConfig, SiteData, CategoryResult } from "../types.js";
import { auditDiscovery } from "./discovery.js";
import { auditContentStructure } from "./content-structure.js";
import { auditTokenEconomics } from "./token-economics.js";
import { auditCapabilitySignaling } from "./capability-signaling.js";
import { auditAnalyticsReadiness } from "./analytics-readiness.js";
import { auditUxBridge } from "./ux-bridge.js";
import { log } from "../utils/logger.js";

export async function runAuditors(
  site: SiteData,
  config: AuditConfig,
): Promise<CategoryResult[]> {
  log("\n  Running auditors...");

  const allCategories = config.categories ?? [
    "discovery",
    "content-structure",
    "token-economics",
    "capability-signaling",
    "analytics-readiness",
    "ux-bridge",
  ];

  const results: CategoryResult[] = [];

  const fetchOptions = {
    timeout: config.timeout,
    userAgent: config.userAgent,
  };

  // Run auditors (some are async, some sync)
  if (allCategories.includes("discovery")) {
    results.push(auditDiscovery(site));
  }

  if (allCategories.includes("content-structure")) {
    results.push(auditContentStructure(site));
  }

  if (allCategories.includes("token-economics")) {
    results.push(auditTokenEconomics(site));
  }

  if (allCategories.includes("capability-signaling")) {
    results.push(auditCapabilitySignaling(site));
  }

  if (allCategories.includes("analytics-readiness")) {
    results.push(auditAnalyticsReadiness(site));
  }

  if (allCategories.includes("ux-bridge")) {
    results.push(await auditUxBridge(site, fetchOptions));
  }

  return results;
}
