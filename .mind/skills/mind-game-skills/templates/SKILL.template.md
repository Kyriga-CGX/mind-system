---
name: example-skill
description: >
  Godot 4 save files: writes versioned save and load code with ConfigFile or JSON,
  migrates old saves and fixes corrupted or missing data. Use when the user mentions
  saving, loading, save slots, user://, autosave or "my save broke". Not for
  engine-neutral save design (use save-systems) or exporting the game (use godot-export).
---

# Example Skill

> **Outcome**: Save/load system with versioning, migration, and corruption recovery.
> **Target**: Godot 4.3+ (GDScript)

## When to Use

| Scenario | Use This Skill | Instead Use |
|----------|----------------|-------------|
| User says "save broke", "lost progress", "autosave" | ✅ This skill | — |
| Cross-engine save format design | — | `save-systems` |
| Exporting builds for store | — | `godot-export` |

## Workflow

1. **Inspect** project state before editing:
   - Check `project.godot` for `config/save_path`
   - Verify `user://` permissions
   - Read existing `save.gd` or `save_system.gd`

2. **Implement** versioned save:
   - Use `ConfigFile` for structured data
   - Add `save_version` field
   - Write migration `migrate_v1_to_v2(data)`

3. **Test** with corruption scenarios:
   - Truncated file
   - Missing keys
   - Version mismatch
   - Corrupted JSON/ConfigFile

4. **Verify** with checklist:
   - [ ] Loads v1 saves correctly
   - [ ] Migrates v1 → v2
   - [ ] Handles missing file gracefully
   - [ ] Rejects corrupted data with clear error

## Gotchas

- **Symptom**: Save file not found → **Cause**: `user://` path wrong on exported build → **Fix**: Use `OS.get_user_data_dir()` + `save_name`
- **Symptom**: Migration loops infinitely → **Cause**: `save_version` not updated after migration → **Fix**: Write new version before returning
- **Symptom**: Corrupted save crashes game → **Cause**: `parse()` throws on invalid JSON → **Fix**: Wrap in `try/catch`, fallback to defaults

## Version Notes

Last verified 2026-12-11.

- Godot 4.3: `ConfigFile` supports `load_encryption_key`
- Godot 4.4: `FileAccess` enum changes (`READ_WRITE` → `READ_WRITE`)

## References

- [Godot ConfigFile docs](https://docs.godotengine.org/en/4.3/classes/class_configfile.html)
- [Godot FileAccess docs](https://docs.godotengine.org/en/4.3/classes/class_fileaccess.html)

## Checklist (agent runs before handing off)

- [ ] Description triggers on user phrasing (save, load, slot, autosave, broke)
- [ ] "Not for" clause names neighbor skill
- [ ] Workflow inspects project state first
- [ ] Examples are small, idiomatic, internally consistent
- [ ] Owns one coherent job, hands off adjacent work explicitly
- [ ] Resource links resolve after copying skill directory
- [ ] Generated assets have constraints, QA gates, provenance
- [ ] Workflow ends with agent-run check
- [ ] `python scripts/validate-skills.py` passes