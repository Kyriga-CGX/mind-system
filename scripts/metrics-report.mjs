#!/usr/bin/env node
// metrics-report.mjs - CLI for metrics dashboard
//
//   npx tsx scripts/metrics-report.mjs --since 24h
//   npx tsx scripts/metrics-report.mjs --since 1h --format json --db .mind/metrics.jsonl

import { MetricsCollector } from "../.mind/metrics/collector.js";
import { MetricsReporter } from "../.mind/metrics/reporter.js";

function arg(name, args, fallback) {
  const equals = args.find((entry) => entry.startsWith(`--${name}=`));
  if (equals) return equals.slice(name.length + 3);
  const index = args.indexOf(`--${name}`);
  if (index >= 0) return args[index + 1];
  return fallback;
}

async function main() {
  const args = process.argv.slice(2);
  const sinceRaw = String(arg("since", args, "24")).replace(/h$/i, "");
  const sinceHours = Number.parseInt(sinceRaw, 10);
  const format = arg("format", args, "dashboard");
  const dbPath = arg("db", args, undefined);
  const sinceMs = (Number.isFinite(sinceHours) ? sinceHours : 24) * 3600 * 1000;

  const collector = new MetricsCollector(dbPath);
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
        process.exitCode = 1;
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
