import { describe, it, expect, vi } from "vitest";
import { SecretDetector, SecretInChatError, detectSecrets } from "./secret-detector.js";

describe("SecretDetector", () => {
  const detector = new SecretDetector();

  describe("detectSecrets", () => {
    it("throws SecretInChatError for OpenAI API key", () => {
      const text = "My key is sk-abcdefghijklmnopqrstuvwxyz1234567890abcdefghijklmnop";
      expect(() => detectSecrets(text)).toThrow(SecretInChatError);
    });

    it("throws SecretInChatError for Anthropic API key", () => {
      const text = "sk-ant-api03-abcdefghijklmnopqrstuvwxyz1234567890abcdefghijklmnopqrstuvwxyz1234567890abcdefghijklmnopqrstuvwxyz123456";
      expect(() => detectSecrets(text)).toThrow(SecretInChatError);
    });

    it("throws SecretInChatError for NVIDIA API key", () => {
      const text = "nvapi-abcdefghijklmnopqrstuvwxyz1234567890abcdefghijklmnopqrstuvwxyz123456";
      expect(() => detectSecrets(text)).toThrow(SecretInChatError);
    });

    it("throws SecretInChatError for GitHub token", () => {
      const text = "ghp_abcdefghijklmnopqrstuvwxyz123456789012";
      expect(() => detectSecrets(text)).toThrow(SecretInChatError);
    });

    it("throws SecretInChatError for JWT token", () => {
      const text = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c";
      expect(() => detectSecrets(text)).toThrow(SecretInChatError);
    });

    it("throws SecretInChatError for SSH private key", () => {
      const text = "-----BEGIN OPENSSH PRIVATE KEY-----\nb3BlbnNzaC1rZXktdjEAAAAABG5vbmUAAAAEbm9uZQAAAAAAAAABAAABlwAAAAdzc2gtcn\n-----END OPENSSH PRIVATE KEY-----";
      expect(() => detectSecrets(text)).toThrow(SecretInChatError);
    });

    it("throws SecretInChatError for generic password pattern", () => {
      const text = "password = 'supersecret123'";
      expect(() => detectSecrets(text)).toThrow(SecretInChatError);
    });

    it("throws SecretInChatError for generic token pattern", () => {
      const text = "token: 'abcdefghijklmnopqrstuvwxyz1234567890'";
      expect(() => detectSecrets(text)).toThrow(SecretInChatError);
    });

    it("does not throw for clean text", () => {
      const text = "This is a normal message without any secrets.";
      expect(() => detectSecrets(text)).not.toThrow();
    });

    it("does not throw for placeholder values", () => {
      const text = "API_KEY=your_key_here";
      expect(() => detectSecrets(text)).not.toThrow();
    });

    it("includes matched secret type in error message", () => {
      const text = "sk-abcdefghijklmnopqrstuvwxyz1234567890abcdef";
      try {
        detectSecrets(text);
      } catch (e) {
        expect(e).toBeInstanceOf(SecretInChatError);
        expect((e as SecretInChatError).secretType).toBe("openai");
      }
    });

    it("includes position of secret in error", () => {
      const text = "My key: sk-abcdefghijklmnopqrstuvwxyz1234567890abcdef";
      try {
        detectSecrets(text);
      } catch (e) {
        expect((e as SecretInChatError).position).toBeGreaterThan(0);
      }
    });
  });

  describe("SecretInChatError", () => {
    it("has correct properties", () => {
      const error = new SecretInChatError("openai", 10, "sk-test...");
      expect(error.name).toBe("SecretInChatError");
      expect(error.secretType).toBe("openai");
      expect(error.position).toBe(10);
      expect(error.message).toContain("openai");
    });
  });
});