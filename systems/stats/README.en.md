# Character Stats & Stamina: Data (draft v0.2)

中文：[README.md](README.md)

Specification: RFC [`rfcs/0010-character-stats-and-stamina.md`](../../rfcs/0010-character-stats-and-stamina.md) (Traditional Chinese); discussion in Issue [#315](https://github.com/waterdolphinkiller/sao-100-floors/issues/315). Code: [`docs/shared/stats/`](../../docs/shared/stats/README.en.md).

| File | Contents |
|---|---|
| `stats-rules.yaml` | Tower-wide constants (including the optional `base_speed` base movement speeds). **The only file to edit by hand** |
| `stats.schema.json` | JSON Schema (draft 2020-12). The top level validates the constants; `$defs` also provides `item_stats` (optional item frontmatter fields), `character_stats`, `derived_stats`, `status_effect` and `save_extension` |
| `requirements.txt` | Python packages for the build and tests (same versions as `systems/creatures/`) |

After editing the YAML, from the repository root:

```sh
python -m pip install -r systems/stats/requirements.txt
python scripts/build_stats_rules.py
```

It validates the YAML against the schema, then writes `docs/shared/stats/stats-rules.json`. CI runs it with `--check` to make sure the two are in sync.

## Item frontmatter check (warnings only)

```sh
python scripts/validate_item_stats.py            # print warnings; always exits 0, never blocks a PR
python scripts/validate_item_stats.py --strict   # exit 1 if there are warnings (for local self-checks)
python scripts/validate_item_stats.py --json     # machine-readable report
```

It checks the frontmatter of `floors/*/items/*.md` against `$defs/item_stats` in `stats.schema.json`. Warning codes:

| Code | Meaning |
|---|---|
| `S001` | Does not match the schema |
| `S002` | `durability_max` is 0 or 1 on a material, consumable or tool. Read literally, 1 means "breaks on the first wear"; leave it out, or use `indestructible: true` (it only covers durability; whether an item can be sold, dropped or crafted is decided by `key_item: true` / `key_items[]`) |
| `S003` | Equipment (weapon, armor, accessory) without `durability_max` |
| `S004` | Old field names (`weight`, `durability`, `weapon_type`) instead of `weight_kg`, `durability_max`, `weapon_class` |
| `S005` | `enhance_slots` on something that is not equipment |

Files that list many items in one place (catalogs without per-item fields) are skipped. Whether to change anything is up to each floor's owner. On GitHub Actions the warnings also appear as annotations.
