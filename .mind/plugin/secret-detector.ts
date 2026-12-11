/**
 * Secret Detection for OpenCode Plugin
 * Detects API keys, tokens, and secrets in chat messages
 */

export class SecretInChatError extends Error {
  public readonly name = "SecretInChatError";
  public readonly secretType: string;
  public readonly position: number;
  public readonly matchedText: string;

  constructor(secretType: string, position: number, matchedText: string) {
    const preview = matchedText.length > 20 ? matchedText.slice(0, 20) + "..." : matchedText;
    super(`Secret detected: ${secretType} at position ${position} (${preview})`);
    this.secretType = secretType;
    this.position = position;
    this.matchedText = matchedText;
  }
}

interface SecretPattern {
  type: string;
  regex: RegExp;
}

const SECRET_PATTERNS: SecretPattern[] = [
  {
    type: "openai",
    regex: /sk-[a-zA-Z0-9]{48,}/g
  },
  {
    type: "anthropic",
    regex: /sk-ant-api03-[a-zA-Z0-9_-]{95,}/g
  },
  {
    type: "nvidia",
    regex: /nvapi-[a-zA-Z0-9_-]{60,}/g
  },
  {
    type: "github",
    regex: /gh[pousr]_[a-zA-Z0-9_]{36,}/g
  },
  {
    type: "jwt",
    regex: /eyJ[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+/g
  },
  {
    type: "ssh_private_key",
    regex: /-----BEGIN (?:OPENSSH|RSA|DSA|EC|PGP) PRIVATE KEY-----[\s\S]*?-----END (?:OPENSSH|RSA|DSA|EC|PGP) PRIVATE KEY-----/g
  },
  {
    type: "password",
    regex: /(?:password|passwd|pwd)\s*[:=]\s*['"][^'"]{8,}['"]/gi
  },
  {
    type: "token",
    regex: /(?:token|api[_-]?key|secret|access[_-]?token)\s*[:=]\s*['"]?[a-zA-Z0-9_-]{20,}['"]?/gi
  },
  {
    type: "generic_bearer",
    regex: /bearer\s+[a-zA-Z0-9_-]{20,}/gi
  },
  {
    type: "aws_access_key",
    regex: /AKIA[0-9A-Z]{16}/g
  },
  {
    type: "aws_secret_key",
    regex: /(?<![a-zA-Z0-9/+=])[a-zA-Z0-9/+=]{40}(?![a-zA-Z0-9/+=])/g
  }
];

export class SecretDetector {
  private patterns: SecretPattern[];

  constructor(patterns?: SecretPattern[]) {
    this.patterns = patterns || SECRET_PATTERNS;
  }

  detect(text: string): { type: string; position: number; match: string }[] {
    const results: { type: string; position: number; match: string; priority: number }[] = [];

    for (let i = 0; i < this.patterns.length; i++) {
      const pattern = this.patterns[i];
      let match;
      pattern.regex.lastIndex = 0;
      while ((match = pattern.regex.exec(text)) !== null) {
        // Skip obvious placeholders
        const matchedText = match[0];
        if (this.isPlaceholder(matchedText)) {
          continue;
        }
        results.push({
          type: pattern.type,
          position: match.index,
          match: matchedText,
          priority: i
        });
      }
    }

    // Sort by priority (lower index = higher priority) then by position
    results.sort((a, b) => a.priority - b.priority || a.position - b.position);

    return results.map(({ priority, ...rest }) => rest);
  }

  private isPlaceholder(text: string): boolean {
    const placeholderPatterns = [
      /your[_-]?key/gi,
      /your[_-]?token/gi,
      /your[_-]?secret/gi,
      /placeholder/gi,
      /example/gi,
      /test[_-]?key/gi,
      /dummy/gi,
      /fake/gi,
      /xxx+/gi,
      /\*{3,}/,
      /<.*>/,
      /\[.*\]/,
      /\{\{.*\}\}/
    ];

    return placeholderPatterns.some(p => p.test(text));
  }

  checkAndThrow(text: string): void {
    const secrets = this.detect(text);
    if (secrets.length > 0) {
      const first = secrets[0];
      throw new SecretInChatError(first.type, first.position, first.match);
    }
  }
}

export function detectSecrets(text: string): void {
  const detector = new SecretDetector();
  detector.checkAndThrow(text);
}