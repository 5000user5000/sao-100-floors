"""Check the floor integration guide without importing any game code."""
import argparse
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
GUIDE = Path("systems/integration/README.md")


REQUIRED = {f"S{i:02}" for i in range(1, 13)} | {"S15", "S16"} | {f"X{i:02}" for i in range(1, 10)}
# Regression anchors for existing public entry points. New systems only need the guide.
CORE = {
    "docs/shared/link-start-login.js": ("S01", {"launchLinkStartLogin"}),
    "docs/shared/aincrad-ui/menu.css": ("S02", set()),
    "docs/shared/aincrad-ui/menu.js": ("S02", {"createMenu", "settingsPanel", "syncSettings", "paintVolume", "symbol", "quality"}),
    "docs/shared/sky/sky-core.js": ("S04", {"AincradClock", "validatePreset", "jstToMs", "getStarCatalog", "starInfo"}),
    "docs/shared/sky/sky-render.js": ("S04", {"loadStarData", "loadPreset", "AincradSky", "detectQuality", "loadSkyData"}),
    "docs/shared/models/rig-loader.js": ("S03", {
        "SAO_RIG_SPEC", "buildAutoSkinnedHumanoid", "enhanceNativePbrMaterial",
        "loadModelFromUrl", "autoRigFromUrl", "getSmartGltfLoader",
    }),
    "docs/shared/quest-log/quest-log.js": ("S15", {"createQuestLog", "defineQuests"}),
    "docs/shared/stats/stats-core.js": ("S16", {"deriveStats", "hpMax"}),
    "docs/shared/audio/bgm-player.js": ("S09", {"BgmCrossfader"}),
}
IDENT = r"[A-Za-z_$][A-Za-z0-9_$]*"


def named_exports(text):
    """Check explicit ESM declarations/lists only. Never execute contributed code."""
    code = re.sub(r"""//[^\n]*|/\*.*?\*/|(["'])(?:\\.|(?!\1)[^\n])*?\1|`(?:\\.|[^`\\])*`""", " ", text, flags=re.S)
    names = set(re.findall(
        rf"(?m)(?:^|[;}}])\s*export\s+(?:async\s+)?(?:class|function|const|let|var)\s+({IDENT})", code))
    for group in re.findall(r"(?m)(?:^|[;}])\s*export\s*\{([^}]*)\}", code):
        for item in group.split(","):
            match = re.fullmatch(rf"({IDENT})(?:\s+as\s+({IDENT}))?", item.strip())
            if match:
                names.add(match[2] or match[1])
    return names


def source_contract(root, key, token):
    path, marker, spec = token.partition("#")
    source = root / path
    if (not path or "\\" in path or ":" in path or Path(path).as_posix() != path
            or Path(path).is_absolute() or ".." in Path(path).parts
            or not source.is_file() or not source.resolve().is_relative_to(root.resolve())):
        raise ValueError(f"{key}: missing or invalid source {path}")
    if not source.stat().st_size or (source.suffix in {".md", ".js", ".mjs", ".ts", ".json", ".yaml", ".css"}
                                     and not source.read_bytes().strip()):
        raise ValueError(f"{key}: empty source {path}")
    owner, baseline = CORE.get(path, (key, set()))
    if owner != key:
        raise ValueError(f"{key}: {path} belongs to {owner}")
    names = spec.split(",") if marker else []
    if marker and (source.suffix not in {".js", ".mjs", ".ts"}
                   or any(not re.fullmatch(IDENT, name) for name in names)
                   or len(set(names)) != len(names)):
        raise ValueError(f"{key}: invalid export contract {token}")
    if (path.startswith("docs/shared/") and source.suffix in {".js", ".mjs", ".ts"}
            and not marker and not baseline and named_exports(source.read_text(encoding="utf-8"))):
        raise ValueError(f"{key}: specify named exports for {path} after #")
    required = baseline.union(names)
    if required:
        missing = required - named_exports(source.read_text(encoding="utf-8"))
        if missing:
            raise ValueError(f"{key}: {path} missing named exports {sorted(missing)}")
    return path, sorted(required)


def runtime_source(relative):
    """Exclude module demos and test entry points, not their runtime dependencies."""
    if relative.suffix not in {".js", ".mjs", ".ts", ".css"}:
        return False
    if len(relative.parts) == 2 and relative.name in {"demo.js", "demo.css"}:
        return False
    return not (relative.parts[1:2] == ("tests",) and relative.name.endswith(".test.mjs"))


def catalog(root):
    text = (root / GUIDE).read_text(encoding="utf-8")
    rows, sources = {}, set()
    sections = re.findall(r"^### (S[0-9]{2,})[^\n]*\n(.*?)(?=^##|\Z)", text, re.M | re.S)
    details = [key for key, body in sections if body.strip()]
    for line in text.splitlines():
        if not line.startswith(("|S", "|X")):
            continue
        fields = [v.strip() for v in line[1:].removesuffix("|").split("|")]
        key = fields[0].split()[0]
        if not re.fullmatch("[SX][0-9]{2,}", key) or key in rows or not all(fields):
            raise ValueError(f"Invalid or duplicate ID/empty field: {line}")
        if key.startswith("X"):
            _, trigger = fields[0].split(maxsplit=1)
            _, check = fields
            # X entries cite repository files in backticks, alongside inline field names.
            refs = re.findall(r"`((?:systems|templates|docs|floors|assets|lore|audio)/[^\s`]+|world-pack[.]yaml)`", check)
            files = [source_contract(root, key, ref)[0] for ref in refs]
            rows[key] = dict(trigger=trigger, check=check, sources=files)
            continue
        _, trigger, kind, paths = fields
        if set(kind.split("+")) - {"現行", "可用", "原型", "草案", "淘汰"}:
            raise ValueError(f"{key}: unknown status {kind}")
        files, exports = [], {}
        for token in paths.split():
            path, names = source_contract(root, key, token)
            if path in files:
                raise ValueError(f"{key}: duplicate source {path}")
            files.append(path)
            if names:
                exports[path] = names
            sources.add(path)
        rows[key] = dict(trigger=trigger, kind=kind, sources=files, exports=exports)
    missing = REQUIRED - rows.keys()
    if missing:
        raise ValueError(f"Missing required IDs: {sorted(missing)}")
    if CORE.keys() - sources:
        raise ValueError(f"Missing core sources: {sorted(CORE.keys() - sources)}")
    expected = {k for k in rows if k.startswith("S")}
    if sorted(expected) != sorted(details):
        raise ValueError(f"Check S/X tables and unique S headings: {sorted(expected)} vs {details}")
    for key, body in sections:
        if not body.strip():
            raise ValueError(f"{key}: missing integration instructions")
        rows[key]["check"] = body.strip()
    shared = root / "docs/shared"
    missing = {p.relative_to(root).as_posix() for p in shared.rglob("*")
               if p.is_file() and runtime_source(p.relative_to(shared))} - sources
    if missing:
        raise ValueError(f"Register in {GUIDE}: {sorted(missing)}")
    return rows


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args()
    try:
        entries = catalog(ROOT)
    except (ValueError, OSError) as error:
        parser.error(str(error))
    print(json.dumps(entries, ensure_ascii=False, indent=2) if args.json
          else f"Validated {len(entries)} integration entries in {GUIDE}")
