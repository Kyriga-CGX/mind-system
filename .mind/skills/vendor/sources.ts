export interface VendorSource {
  fetch(url: string): Promise<{ files: Map<string, string>; license: string; commitHash: string; date: string }>;
  validateLicense(license: string): boolean;
}

export interface VendoredResult {
  manifest: Record<string, unknown>;
  files: Map<string, string>;
  license: string;
  commitHash: string;
  date: string;
}

const SPDX_LICENSES = new Set([
  "MIT", "Apache-2.0", "BSD-2-Clause", "BSD-3-Clause", "ISC", "MPL-2.0",
  "LGPL-2.1", "LGPL-3.0", "GPL-2.0", "GPL-3.0", "CC0-1.0", "Unlicense",
]);

export class GitHubSource implements VendorSource {
  async fetch(url: string): Promise<{ files: Map<string, string>; license: string; commitHash: string; date: string }> {
    const match = url.match(/github\.com\/([^/]+)\/([^/]+)(?:\/(?:tree|blob)\/([^/]+))?/);
    if (!match) throw new Error("Invalid GitHub URL");
    
    const [, owner, repo, ref = "main"] = match;
    const apiUrl = `https://api.github.com/repos/${owner}/${repo}/contents?ref=${ref}`;
    
    const response = await fetch(apiUrl, {
      headers: { "Accept": "application/vnd.github.v3+json" },
    });
    
    if (!response.ok) {
      throw new Error(`GitHub API ${response.status}: ${await response.text()}`);
    }
    
    const contents = await response.json();
    const files = new Map<string, string>();
    
    for (const item of contents) {
      if (item.type === "file" && item.name.endsWith(".md")) {
        const fileResponse = await fetch(item.download_url);
        if (fileResponse.ok) {
          files.set(item.name, await fileResponse.text());
        }
      }
    }
    
    // Get license
    let license = "Unknown";
    const licenseFile = contents.find(f => f.name.match(/^LICENSE/i));
    if (licenseFile) {
      const licResponse = await fetch(licenseFile.download_url);
      if (licResponse.ok) license = await licResponse.text();
    }
    
    // Get commit hash
    const commitResponse = await fetch(`https://api.github.com/repos/${owner}/${repo}/commits/${ref}`);
    const commitData = await commitResponse.json();
    const commitHash = commitData.sha?.slice(0, 7) || "unknown";
    const date = commitData.commit?.author?.date || new Date().toISOString();
    
    return { files, license, commitHash, date };
  }
  
  validateLicense(license: string): boolean {
    const spdx = license.trim().split("\n")[0];
    return SPDX_LICENSES.has(spdx);
  }
}

export class NpmSource implements VendorSource {
  async fetch(url: string): Promise<{ files: Map<string, string>; license: string; commitHash: string; date: string }> {
    const match = url.match(/npmjs\.com\/package\/([^/@]+)(?:@([^/]+))?/);
    if (!match) throw new Error("Invalid npm URL");
    
    const [, pkg, version = "latest"] = match;
    const apiUrl = `https://registry.npmjs.org/${pkg}/${version}`;
    
    const response = await fetch(apiUrl);
    if (!response.ok) throw new Error(`npm registry ${response.status}`);
    
    const data = await response.json();
    const files = new Map<string, string>();
    
    // Download package tarball and extract markdown files
    const tarballUrl = data.dist?.tarball;
    if (tarballUrl) {
      // Note: Full tarball extraction would need a tar library
      // For now, just note the files from package.json
      if (data.files) {
        for (const file of data.files) {
          if (file.endsWith(".md")) {
            files.set(file, `// File from npm package ${pkg}@${version}: ${file}`);
          }
        }
      }
    }
    
    const license = data.license || "Unknown";
    const commitHash = data._id || "npm";
    const date = data.time?.modified || new Date().toISOString();
    
    return { files, license, commitHash, date };
  }
  
  validateLicense(license: string): boolean {
    const spdx = license.trim().split("\n")[0];
    return SPDX_LICENSES.has(spdx);
  }
}

export class LocalSource implements VendorSource {
  async fetch(url: string): Promise<{ files: Map<string, string>; license: string; commitHash: string; date: string }> {
    const path = url.replace(/^file:\/\//, "");
    const { readFileSync, readdirSync, statSync } = await import("node:fs");
    const { join } = await import("node:path");
    
    const files = new Map<string, string>();
    const entries = readdirSync(path, { withFileTypes: true });
    
    for (const entry of entries) {
      if (entry.isFile() && entry.name.endsWith(".md")) {
        files.set(entry.name, readFileSync(join(path, entry.name), "utf-8"));
      }
    }
    
    // Try to find license
    let license = "Local";
    const licenseEntry = entries.find(e => e.name.match(/^LICENSE/i));
    if (licenseEntry) {
      license = readFileSync(join(path, licenseEntry.name), "utf-8");
    }
    
    // Try to get git commit
    let commitHash = "local";
    let date = new Date().toISOString();
    try {
      const { execSync } = await import("node:child_process");
      commitHash = execSync("git rev-parse --short HEAD", { cwd: path }).toString().trim();
      date = execSync("git log -1 --format=%cI", { cwd: path }).toString().trim();
    } catch {
      // Not a git repo or git not available
    }
    
    return { files, license, commitHash, date };
  }
  
  validateLicense(license: string): boolean {
    // Local sources don't need SPDX validation
    return true;
  }
}

export function createSource(url: string): VendorSource {
  if (url.startsWith("https://github.com/") || url.startsWith("git@github.com:")) {
    return new GitHubSource();
  }
  if (url.startsWith("https://npmjs.com/") || url.startsWith("npm:")) {
    return new NpmSource();
  }
  if (url.startsWith("file://") || !url.includes("://")) {
    return new LocalSource();
  }
  throw new Error(`Unsupported source URL: ${url}`);
}