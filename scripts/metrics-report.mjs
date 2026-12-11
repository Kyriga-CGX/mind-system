#!/usr/bin/env node
// metrics-report.mjs - CLI for metrics dashboard

import { MetricsCollector } from "../.mind/metrics/collector.js";
import { MetricsReporter } from "../.mind/metrics/reporter.js";

async function main() {
  const args = process.argv.slice(2);
  const sinceHours = parseInt(args.find(a => a.startsWith("--since="))?.split("=")[1] || "24");
  const format = args.find(a => a.startsWith("--format="))?.split("=")[1] || "dashboard";
  const sinceMs = sinceHours * 3600 * 1000;

  const collector = new MetricsCollector();
  await collector.initialize();
  
  const reporter = new MetricsReporter(collector);

  try {
    if (format === "json") {
      const json = await reporter.generateJSON(sinceMs);
      console.log(json);
    } else if (format === "alerts") {
      const alerts = await reporter.checkThresholds(sinceMs);
      if (alerts.length > 0) {
        console.log("ALERTS:");
        for (const alert of alerts) console.log(alert);
        process.exit(1);
      } else {
        console.log("No alerts");
      }
    } else {
      await reporter.printDashboard(sinceMs);
    }
  } finally {
    await collector.close();
  }
}

main().catch(e => {
  console.error("Error:", e);
  process.exit(1);
});