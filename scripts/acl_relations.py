"""ai_assisted: true. Stable ACL references and floor coverage, independent of publication."""

import re
from dataclasses import dataclass
from graphlib import CycleError, TopologicalSorter

import validate_creatures as species

KINDS = {"creature", "model", "rig", "animation", "behavior", "fx", "audio", "material"}
BASE = {"ref", "name", "origin_floor", "applicable_floors", "requires", "credit"}


def identity(ref):
    if isinstance(ref, str):
        kind, _, rest = ref.partition(":")
        name, _, version = rest.partition("@")
        if (
            kind in KINDS
            and 1 <= len(name) <= 64
            and 1 <= len(version) <= 64
            and re.fullmatch("[a-z][a-z0-9_]*", name)
            and re.fullmatch(r"(?:0|[1-9][0-9]*)(?:[.](?:0|[1-9][0-9]*)){2}", version)
        ):
            return kind, name, version
    raise ValueError(f"ref: invalid kind:id@version {ref!r}")


def fields(obj, required, optional=()):
    if not isinstance(obj, dict):
        raise ValueError("expected an object")
    if required - obj.keys():
        raise ValueError(f"missing {sorted(required - obj.keys())}")
    extra = obj.keys() - required - set(optional)
    if extra:
        raise ValueError(f"unexpected {sorted(extra)}")


def text(v, key):
    if not isinstance(v, str) or len(v) > 512:
        raise ValueError(f"{key}: expected a string of 1–512 characters")
    species.require_text(v, key)


def validate_entry(entry):
    fields(
        entry,
        BASE,
        {
            "derived_from",
            "artifact",
            "retired",
            "lab",
            "actions",
            "rig_exemption",
            "manifest_id",
            "replaced_by",
        },
    )
    for flag in ("retired", "lab"):
        if flag in entry and type(entry[flag]) is not bool:
            raise ValueError(f"{flag}: expected true or false")
    kind, _, _ = identity(entry["ref"])
    if "manifest_id" in entry:
        value = entry["manifest_id"]
        if (
            kind != "model"
            or not isinstance(value, str)
            or not re.fullmatch("[a-z][a-z0-9_]{0,63}", value)
        ):
            raise ValueError("manifest_id: expected a model registry identifier")
    if "rig_exemption" in entry:
        if kind != "creature":
            raise ValueError("rig_exemption: only creatures can request exemptions")
        try:
            text(entry["rig_exemption"], "credit.rig_exemption")
        except ValueError as exc:
            raise ValueError(str(exc).removeprefix("credit.")) from exc
    if "actions" in entry:
        labels = entry["actions"]
        if kind != "animation" or not isinstance(labels, list) or not labels:
            raise ValueError("actions: expected list for animation")
        for label in labels:
            text(label, "actions")
    text(entry["name"], "name")
    origin = entry["origin_floor"]
    if origin is not None and (type(origin) is not int or not 1 <= origin <= 100):
        raise ValueError("origin_floor: expected 1 to 100 or null")
    credit = entry["credit"]
    fields(credit, {"authors", "source", "license"})
    if not isinstance(credit["authors"], list) or not credit["authors"]:
        raise ValueError("credit.authors: need at least one author")
    for author in credit["authors"]:
        text(author, "credit.authors")
    text(credit["source"], "credit.source")
    if credit["license"] is not None:
        text(credit["license"], "credit.license")


@dataclass(frozen=True)
class Relations:
    # A parent carries provenance, but is not an executable dependency.
    dependencies: frozenset[str]
    provenance: frozenset[str]
    lineage: tuple[str, ...]
    floors: frozenset[int]


def model_key(entry):
    return entry.get("manifest_id", identity(entry["ref"])[1])


def is_lab(row):
    kind, key, _ = identity(row["ref"])
    return bool(
        row.get("lab")
        or key.startswith("test_")
        or (kind == "model" and model_key(row).startswith("test_"))
    )


def resolve(entries, *, trial_refs=frozenset()):
    """Return version-pinned entries in numeric version order, or reject the entire input."""
    rows = {}
    for entry in entries:
        try:
            validate_entry(entry)
        except ValueError as exc:
            raise ValueError(
                f"{entry.get('ref') if isinstance(entry, dict) else '?'}: {exc}"
            ) from exc
        ref = entry["ref"]
        if ref in rows:
            raise ValueError(f"duplicate ref {ref}")
        rows[ref] = dict(entry, lab=True) if ref in trial_refs else entry

    owners = {}
    for ref, row in rows.items():
        kind, key, _ = identity(ref)
        if kind == "model":
            for name in (key, model_key(row)):
                if owners.setdefault(name, key) != key:
                    raise ValueError(f"{ref}.manifest_id: duplicate model identity {name}")
        if "replaced_by" in row:
            target = row["replaced_by"]
            if not (
                row.get("retired")
                and isinstance(target, str)
                and target in rows
                and identity(target)[0] == kind
                and not rows[target].get("retired")
            ):
                raise ValueError(
                    f"{ref}.replaced_by: expected retired version and active same-kind replacement"
                )
    coverage = {}
    for ref, row in rows.items():
        try:
            coverage[ref] = species.allowed_floors(
                {"id": ref, "floors_usable": row["applicable_floors"]}
            )
        except ValueError as exc:
            reason = str(exc).removeprefix(f"manifest {ref}.floors_usable: ")
            raise ValueError(f"{ref}.applicable_floors: {reason}") from exc
    graph = {}
    for ref, row in rows.items():
        needs = row["requires"]
        if not isinstance(needs, list):
            raise ValueError(f"{ref}.requires: expected a list")
        for dep in needs:
            if identity(dep)[0] == "creature" or dep not in rows:
                raise ValueError(f"{ref}.requires: missing module or invalid version {dep}")
        if len(set(needs)) != len(needs):
            raise ValueError(f"{ref}.requires: duplicate dependency")
        for dep in needs:
            excess = coverage[ref] - coverage[dep]
            if excess:
                raise ValueError(f"{ref}.applicable_floors: {min(excess):03d} outside {dep}")
        graph[ref] = needs
    parents = {}
    for key, record in rows.items():
        if "derived_from" in record:
            parent = record["derived_from"]
            if identity(parent)[0] != identity(key)[0] or parent not in rows:
                raise ValueError(f"{key}.derived_from: expected existing same-kind source {parent}")
            parents[key] = parent
    closure, provenance, lineage_by_ref = {}, {}, {}
    edges = {k: graph[k] + ([parents[k]] if k in parents else []) for k in graph}
    try:
        for ref in TopologicalSorter(edges).static_order():
            provenance[ref] = {ref}.union(*(provenance[d] for d in edges[ref]))
            lineage_by_ref[ref] = (
                [parents[ref], *lineage_by_ref[parents[ref]]] if ref in parents else []
            )
            if any(d.partition("@")[0] == ref.partition("@")[0] for d in lineage_by_ref[ref]):
                raise ValueError(f"{ref}.derived_from: requires a new identity")
            closure[ref] = {ref}.union(*(closure[dep] for dep in graph[ref]))
            ids = [dep.partition("@")[0] for dep in closure[ref]]
            if len(set(ids)) != len(ids):
                raise ValueError(f"{ref}.requires: conflicting versions")
    except CycleError as exc:
        raise ValueError(f"requires: cycle {exc.args[1]}") from exc

    for ref, row in rows.items():
        if "replaced_by" in row:
            target = row["replaced_by"]
            if any(is_lab(rows[d]) for d in provenance[target]) or any(
                rows[d].get("retired") for d in closure[target]
            ):
                raise ValueError(f"{ref}.replaced_by: cannot suggest a lab or retired replacement")

    def order(ref):
        kind, name, version = identity(ref)
        return (kind, name, tuple(map(int, version.split("."))))

    ordered = sorted(rows, key=order)

    return {
        k: (
            rows[k],
            Relations(
                frozenset(closure[k]),
                frozenset(provenance[k]),
                tuple(lineage_by_ref[k]),
                frozenset(coverage[k]),
            ),
        )
        for k in ordered
    }
