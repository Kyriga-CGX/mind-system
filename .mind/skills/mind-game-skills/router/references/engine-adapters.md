---
title: Engine Adapters
version: "2026-12-11"
description: Adapters per engine supportati dalla pipeline mind-game-skills. Ogni adapter definisce MCP/CLI, versione pinned, e tool disponibili.
---

# Engine Adapters

## Godot 4.x

| Proprietà | Valore |
|-----------|--------|
| Adapter | `godot-mcp-pro` / `godot-mcp` |
| MCP Transport | stdio (uvx) / HTTP |
| Versione pinned | 4.3 / 4.4 |
| Linguaggi | GDScript, C# |
| Tool verificati | 48 tools (telemetry_status, refresh_unity, scene_manipulation, runtime_code_execution, property_inspection, signal_management, physics, project_creation) |
| Config opencode | `"unity": { "command": "uvx", "args": ["godot-mcp"] }` |

## Unity 6 / 2022.3 LTS

| Proprietà | Valore |
|-----------|--------|
| Adapter | `unity-mcp` / `mcp-unity` |
| MCP Transport | HTTP (bridge porta 6400) |
| Versione pinned | 2022.3 / 6000.x |
| Linguaggi | C#, DOTS/ECS, URP/HDRP |
| Tool | 48+ (manage_editor, telemetry_status, refresh_unity, script_execution, scene_hierarchy) |
| Config | EditorPrefs `MCPForUnity.UseHttpTransport=0` (stdio su 6400) |

## Unreal Engine 5.x

| Proprietà | Valore |
|-----------|--------|
| Adapter | `unreal-mcp` |
| MCP Transport | HTTP |
| Versione pinned | 5.4 / 5.5 |
| Linguaggi | C++, Blueprints, GAS (Gameplay Ability System), Niagara, UMG |
| Tool | Scene manipulation, blueprint editing, asset management, packaging |

## Ebitengine (Go)

| Proprietà | Valore |
|-----------|--------|
| Adapter | `ebitengine-mcp` |
| MCP Transport | stdio |
| Versione pinned | latest (Go 1.22+) |
| Linguaggi | Go |
| Target | 2D games |

## Phaser 3 / Web Engines

| Engine | Adapter | Transport | Versione | Linguaggio |
|--------|---------|-----------|----------|------------|
| Phaser 3 | `phaser-mcp` | HTTP | 3.80+ | TypeScript/JS |
| PixiJS | `pixijs-mcp` | HTTP | 8.x | TypeScript/JS |
| three.js | `threejs-mcp` | HTTP | r160+ | TypeScript/JS |
| PlayCanvas | `playcanvas-mcp` | HTTP | 1.60+ | TypeScript/JS |

## Other Engines

| Engine | Adapter | Transport | Versione | Linguaggio |
|--------|---------|-----------|----------|------------|
| Bevy | `bevy-mcp` | stdio | 0.14+ | Rust |
| Godot (C#) | `godot-csharp-mcp` | stdio | 4.3+ | C# |
| Roblox | `roblox-mcp` | HTTP | latest | Luau |
| Defold | `defold-mcp` | HTTP | 1.6+ | Lua |
| LÖVE | `love-mcp` | stdio | 11.4+ | Lua |

## Registration Format

In `00-brief.md` del progetto:

```markdown
adapter: godot-mcp-pro
engine: Godot
version: 4.3.0
mcp: stdio
tools: 48 tools verificati (telemetry_status, refresh_unity, scene_manipulation)
mcp_config: |
  {
    "command": "uvx",
    "args": ["godot-mcp"],
    "env": {}
  }
```