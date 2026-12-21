"""ai_assisted: true. Standalone contract for versioned references and floor coverage."""

import unittest

from acl_relations import resolve


def entry(ref, floors=None, deps=None, **kw):
    return dict(
        ref=ref,
        name="竹林鳥",
        origin_floor=None,
        applicable_floors=floors or ["001-100"],
        requires=deps or [],
        credit=dict(authors=["@fixture"], source="original", license=None),
        **kw,
    )


class RelationTests(unittest.TestCase):
    def test_versions_and_provenance(self):
        origin = entry("model:bird@1.0.0")
        second = entry("model:sparrow@1.2.0", derived_from=origin["ref"])
        tenth = entry("model:sparrow@1.10.0", derived_from=origin["ref"])
        result = resolve([tenth, origin, second])
        self.assertEqual(list(result), [origin["ref"], second["ref"], tenth["ref"]])
        _, meta = result[second["ref"]]
        self.assertEqual(meta.lineage, (origin["ref"],))
        self.assertEqual(meta.dependencies, {second["ref"]})
        self.assertEqual(meta.provenance, {origin["ref"], second["ref"]})
        self.assertEqual(meta.floors, set(range(1, 101)))

    def test_distinct_origin_and_disjoint_ranges(self):
        item = entry("creature:bird@1.0.0", ["001", "002-003", "080", "100"])
        item["origin_floor"] = 32
        self.assertEqual(resolve([item])[item["ref"]][1].floors, {1, 2, 3, 80, 100})

    def test_all_exact_dependencies_must_allow_the_floor(self):
        rig = entry("rig:feather@1.0.0", ["001-075"])
        mesh = entry("model:bird@1.0.0", ["080"], [rig["ref"]])
        with self.assertRaisesRegex(ValueError, "080"):
            resolve([mesh, rig])

    def test_unresolved_duplicates_cycles_and_spoofed_fields(self):
        x = "rig:feather@1.0.0"
        y = "rig:fuzz@1.0.0"
        for batch in [
            [entry(x), entry(x)],
            [entry(x, deps=[y])],
            [entry(x, deps=[y]), entry(y, derived_from=x)],
            [entry(x, stars=100)],
            [entry(x, used_by_floors=[100])],
            [entry(x, ["100-001"])],
        ]:
            with self.subTest(batch=batch), self.assertRaises(ValueError):
                resolve(batch)

    def test_invalid_range_points_to_sidecar_input(self):
        for bad in ([1], ["080-001"], ["101"]):
            with (
                self.subTest(bad=bad),
                self.assertRaisesRegex(ValueError, "bird@1.0.0.applicable_floors"),
            ):
                resolve([entry("creature:bird@1.0.0", bad)])

    def test_replacement_is_a_suggestion_not_an_automatic_dependency(self):
        old = entry("rig:a@1.0.0", retired=True, replaced_by="rig:b@2.0.0")
        new = entry("rig:b@2.0.0", derived_from=old["ref"])
        found = resolve([old, new])
        self.assertEqual(found[old["ref"]][1].dependencies, {old["ref"]})
        for bad in (
            [old],
            [dict(old, retired=False), new],
            [dict(old, replaced_by=old["ref"])],
            [dict(old, replaced_by="animation:x@1.0.0"), entry("animation:x@1.0.0")],
            [old, dict(new, retired=True, replaced_by=old["ref"])],
            [old, dict(new, lab=True)],
        ):
            with self.subTest(bad=bad), self.assertRaisesRegex(ValueError, "replaced_by"):
                resolve(bad)

    def test_physical_model_id_cannot_fork_permanent_identity(self):
        original = entry("model:ridge@1.0.0")
        release = entry("model:ridge@2.0.0", manifest_id="ridge_optimized")
        self.assertIn(release["ref"], resolve([original, release]))
        for conflicting in (
            [original, release, entry("model:ridge_optimized@0.1.0")],
            [entry("rig:ridge@2.0.0", manifest_id="ridge")],
            [dict(release, manifest_id="../ridge")],
        ):
            with self.subTest(rows=conflicting), self.assertRaisesRegex(ValueError, "manifest_id"):
                resolve(conflicting)

    def test_exemption_names_the_actual_field_and_rejects_placeholders(self):
        for bad in ("", "pending", "待確認"):
            with self.assertRaisesRegex(ValueError, "creature:bird@1.0.0: rig_exemption:"):
                resolve([entry("creature:bird@1.0.0", rig_exemption=bad)])


if __name__ == "__main__":
    unittest.main()
