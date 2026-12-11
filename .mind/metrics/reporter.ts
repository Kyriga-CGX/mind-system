import { MetricsCollector, MetricSnapshot } from "./collector.js";
import { METRIC_DEFINITIONS } from "./schema.js";

export class MetricsReporter {
  constructor(private collector: MetricsCollector) {}

  async generateDashboard(sinceMs: number = 86400000): Promise<string> {
    const snapshots = await this.collector.getAllSnapshots(sinceMs);
    
    let output = "\n";
    output += "╔══════════════════════════════════════════════════════════════╗\n";
    output += "║                    METRICS DASHBOARD                          ║\n";
    output += "╠══════════════════════════════════════════════════════════════╣\n";
    output += "║ Metric                          │ Value   │ Status  │ Thresh  ║\n";
    output += "╠══════════════════════════════════════════════════════════════╣\n";
    
    for (const snapshot of snapshots) {
      const statusIcon = snapshot.status === "ok" ? "✅" : snapshot.status === "warning" ? "⚠️" : "🔴";
      const threshold = snapshot.threshold 
        ? `W:${snapshot.threshold.warning} C:${snapshot.threshold.critical}` 
        : "N/A";
      const valueStr = typeof snapshot.value === "number" 
        ? snapshot.value.toFixed(2) 
        : String(snapshot.value);
      
      output += `║ ${snapshot.name.padEnd(32)} │ ${valueStr.padStart(7)} │ ${statusIcon} ${snapshot.status.padEnd(7)} │ ${threshold.padEnd(10)} ║\n`;
    }
    
    output += "╚══════════════════════════════════════════════════════════════╝\n";
    return output;
  }

  async generateJSON(sinceMs: number = 86400000): Promise<string> {
    const snapshots = await this.collector.getAllSnapshots(sinceMs);
    return JSON.stringify(snapshots, null, 2);
  }

  async printDashboard(sinceMs: number = 86400000): Promise<void> {
    const dashboard = await this.generateDashboard(sinceMs);
    console.log(dashboard);
  }

  async checkThresholds(sinceMs: number = 86400000): Promise<string[]> {
    const snapshots = await this.collector.getAllSnapshots(sinceMs);
    const alerts: string[] = [];
    
    for (const snapshot of snapshots) {
      if (snapshot.status === "critical") {
        alerts.push(`🔴 CRITICAL: ${snapshot.name} = ${snapshot.value} (threshold: ${snapshot.threshold?.critical})`);
      } else if (snapshot.status === "warning") {
        alerts.push(`⚠️ WARNING: ${snapshot.name} = ${snapshot.value} (threshold: ${snapshot.threshold?.warning})`);
      }
    }
    
    return alerts;
  }
}