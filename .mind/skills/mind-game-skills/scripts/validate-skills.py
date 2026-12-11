#!/usr/bin/env python3
# scripts/validate-skills.py
# Validator per skill mind-game-skills. Basato su awesome-gamedev-agent-skills validator.

import os
import sys
import re
import yaml
import json
import subprocess
from pathlib import Path
from typing import List, Dict, Any, Optional, Tuple

SKILLS_ROOT = Path(__file__).parent.parent / "skills"
TEMPLATE_PATH = Path(__file__).parent.parent / "templates" / "SKILL.template.md"
ROUTER_PATH = Path(__file__).parent.parent / "router"
REFERENCES_PATH = Path(__file__).parent.parent / "references"

MAX_LINES = 500
MAX_DESC_CHARS = 1024
NAME_PATTERN = re.compile(r'^[a-z0-9]+(-[a-z0-9]+)*$')
VERSION_RE = re.compile(r'^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$')

class ValidationError(Exception):
    def __init__(self, file: Path, message: str, line: int = None):
        self.file = file
        self.message = message
        self.line = line
        super().__init__(f"{file}:{line if line else ''}: {message}")

def find_skill_dirs() -> List[Path]:
    """Trova tutte le directory skill sotto skills/"""
    dirs = []
    for category in SKILLS_ROOT.iterdir():
        if category.is_dir() and not category.name.startswith('.'):
            for skill in category.iterdir():
                if skill.is_dir() and not skill.name.startswith('.'):
                    dirs.append(skill)
    return dirs

def validate_frontmatter(content: str, file: Path) -> Tuple[Dict, str]:
    """Estrae e valida frontmatter YAML. Restituisce (frontmatter, body)."""
    if not content.startswith('---'):
        raise ValidationError(file, "Missing frontmatter (---)")
    
    parts = content.split('---', 2)
    if len(parts) < 3:
        raise ValidationError(file, "Invalid frontmatter format")
    
    try:
        fm = yaml.safe_load(parts[1])
    except yaml.YAMLError as e:
        raise ValidationError(file, f"Invalid YAML in frontmatter: {e}")
    
    if not isinstance(fm, dict):
        raise ValidationError(file, "Frontmatter must be a dict")
    
    # Campi obbligatori
    required = ['name', 'description']
    for field in required:
        if field not in fm:
            raise ValidationError(file, f"Missing required frontmatter field: {field}")
    
    # Solo name e description in frontmatter (per coerenza)
    allowed = {'name', 'description'}
    extra = set(fm.keys()) - allowed
    if extra:
        raise ValidationError(file, f"Unexpected frontmatter fields (only 'name' and 'description' allowed): {extra}")
    
    return fm, parts[2].lstrip('\n')

def validate_name(name: str, skill_dir: Path) -> List[str]:
    errors = []
    if not NAME_PATTERN.match(name):
        errors.append(f"name '{name}' invalid: must be lowercase, digits, hyphens only, no leading/trailing hyphen")
    if name != skill_dir.name:
        errors.append(f"name '{name}' != directory name '{skill_dir.name}'")
    if len(name) > 64:
        errors.append(f"name '{name}' too long (>64 chars)")
    return errors

def validate_description(desc: str, file: Path) -> List[str]:
    errors = []
    if not desc or not desc.strip():
        errors.append("description empty")
    elif len(desc) > 1024:
        errors.append(f"description too long ({len(desc)} > 1024 chars)")
    # Deve contenere trigger + "Not for"
    if "Not for" not in desc and "Not for" not in desc.replace("’", "'"):
        errors.append("description missing 'Not for' clause naming neighbour skill")
    return errors

def validate_body(body: str, file: Path, name: str) -> List[str]:
    errors = []
    warnings = []
    
    lines = body.split('\n')
    if len(lines) > MAX_LINES:
        warnings.append(f"Body too long ({len(lines)} > {MAX_LINES} lines)")
    
    # Deve avere ## Gotchas
    if '## Gotchas' not in body:
        errors.append("Missing '## Gotchas' section")
    
    # Deve avere ## Version notes (case-insensitive)
    if '## Version notes' not in body and '## Version Notes' not in body:
        warnings.append("Missing '## Version notes' section (recommended)")
    
    # Check references links
    ref_pattern = re.compile(r'\[([^\]]+)\]\((references/[^)]+)\)')
    for match in ref_pattern.finditer(body):
        ref_path = Path(__file__).parent.parent / match.group(2)
        if not ref_path.exists():
            errors.append(f"Broken reference link: {match.group(2)}")
    
    # Check scripts have --help
    script_refs = re.findall(r'`([^`]+\.py)`', body)
    for script in script_refs:
        script_path = Path(__file__).parent.parent / "scripts" / script
        if script_path.exists():
            try:
                result = subprocess.run(
                    ['python', str(script_path), '--help'],
                    capture_output=True, timeout=10
                )
                if result.returncode != 0:
                    warnings.append(f"Script {script} --help returned non-zero")
            except Exception:
                warnings.append(f"Script {script} --help failed to run")
        else:
            warnings.append(f"Referenced script not found: {script}")
    
    # Check assets JSON parse
    asset_refs = re.findall(r'\[([^\]]+)\]\((assets/[^)]+)\)', body)
    for match in asset_refs:
        asset_path = Path(__file__).parent.parent / match.group(2)
        if asset_path.suffix == '.json' and asset_path.exists():
            try:
                json.loads(asset_path.read_text())
            except json.JSONDecodeError as e:
                errors.append(f"Invalid JSON in asset {match.group(2)}: {e}")
    
    # Check for marketing language
    marketing_terms = [
        'comprehensive', 'revolutionary', 'game-changing', 'cutting-edge',
        'state-of-the-art', 'best-in-class', 'world-class', 'ultimate',
        'master', 'ultimate guide', 'complete guide', 'ultimate solution'
    ]
    for term in marketing_terms:
        if term.lower() in body.lower():
            warnings.append(f"Marketing language detected: '{term}'")
    
    return errors, warnings

def validate_skill_dir(skill_dir: Path) -> Tuple[List[str], List[str]]:
    """Valida una singola skill directory. Restituisce (errors, warnings)."""
    errors = []
    warnings = []
    
    skill_md = skill_dir / "SKILL.md"
    if not skill_md.exists():
        errors.append(f"Missing SKILL.md")
        return errors, warnings
    
    content = skill_md.read_text(encoding='utf-8')
    
    try:
        fm, body = validate_frontmatter(content, skill_md)
    except ValidationError as e:
        errors.append(str(e))
        return errors, warnings
    
    errors.extend(validate_name(fm['name'], skill_dir))
    errors.extend(validate_description(fm['description'], skill_md))
    body_errors, body_warnings = validate_body(body, skill_md, fm['name'])
    errors.extend(body_errors)
    warnings.extend(body_warnings)
    
    # Check references/ links
    refs_dir = skill_dir / "references"
    if refs_dir.exists():
        for ref_file in refs_dir.iterdir():
            if ref_file.is_file() and ref_file.suffix in ('.md', '.txt'):
                # Check internal links
                pass
    
    # Check scripts/
    scripts_dir = skill_dir / "scripts"
    if scripts_dir.exists():
        for script in scripts_dir.iterdir():
            if script.suffix == '.py':
                try:
                    result = subprocess.run(
                        ['python', str(script), '--help'],
                        capture_output=True, timeout=10
                    )
                    if result.returncode != 0:
                        warnings.append(f"Script {script.name} --help returned non-zero")
                except Exception as e:
                    warnings.append(f"Script {script.name} --help failed: {e}")
    
    # Check assets/
    assets_dir = skill_dir / "assets"
    if assets_dir.exists():
        for asset in assets_dir.iterdir():
            if asset.suffix == '.json':
                try:
                    json.loads(asset.read_text())
                except json.JSONDecodeError as e:
                    errors.append(f"Invalid JSON in asset {asset.name}: {e}")
    
    return errors, warnings

def validate_router() -> Tuple[List[str], List[str]]:
    """Valida router SKILL.md e references."""
    errors = []
    warnings = []
    
    router_md = ROUTER_PATH / "SKILL.md"
    if not router_md.exists():
        errors.append("Router SKILL.md missing")
        return errors, warnings
    
    content = router_md.read_text(encoding='utf-8')
    try:
        fm, body = validate_frontmatter(content, router_md)
    except ValidationError as e:
        errors.append(str(e))
        return errors, warnings
    
    errors.extend(validate_name(fm['name'], ROUTER_PATH))
    errors.extend(validate_description(fm['description'], router_md))
    body_errors, body_warnings = validate_body(body, router_md, fm['name'])
    errors.extend(body_errors)
    warnings.extend(body_warnings)
    
    # Check references
    refs_dir = ROUTER_PATH / "references"
    if refs_dir.exists():
        for ref in refs_dir.iterdir():
            if ref.suffix == '.md':
                try:
                    ref.read_text(encoding='utf-8')
                except Exception as e:
                    warnings.append(f"Reference {ref.name} unreadable: {e}")
    
    return errors, warnings

def validate_all(strict: bool = False) -> int:
    """Valida tutto. Restituisce exit code."""
    all_errors = []
    all_warnings = []
    
    # Validate router
    router_errors, router_warnings = validate_router()
    all_errors.extend([f"router: {e}" for e in router_errors])
    all_warnings.extend([f"router: {w}" for w in router_warnings])
    
    # Validate skills
    skill_dirs = find_skill_dirs()
    if not skill_dirs:
        warnings.append("No skills found under skills/")
    
    for skill_dir in skill_dirs:
        errors, warnings = validate_skill_dir(skill_dir)
        rel = skill_dir.relative_to(SKILLS_ROOT.parent)
        all_errors.extend([f"{rel}: {e}" for e in errors])
        all_warnings.extend([f"{rel}: {w}" for w in warnings])
    
    # Output
    if all_warnings:
        print("WARNINGS:")
        for w in all_warnings:
            print(f"  - {w}")
    
    if all_errors:
        print("ERRORS:")
        for e in all_errors:
            print(f"  - {e}")
        return 1
    
    if strict and all_warnings:
        print("STRICT MODE: warnings treated as errors")
        return 1
    
    print("OK: All validations passed")
    return 0

def main():
    strict = '--strict' in sys.argv
    sys.exit(validate_all(strict))

if __name__ == '__main__':
    main()