"""ai_assisted: true. Require each ACL suite and reject incomplete runs."""

from pathlib import Path
import sys
import unittest


MIN_TESTS = {"test_acl_relations.py": 8}


def main(required):
    directory = Path(__file__).resolve().parent
    files = {p.name for p in directory.glob("test_acl*.py")}
    missing = (set(required) | set(MIN_TESTS)) - files
    if not files or missing:
        raise SystemExit(f"Missing ACL tests: {sorted(missing) or 'test_acl*.py'}")
    suite = unittest.TestSuite()
    for name in sorted(files):
        tests = unittest.defaultTestLoader.discover(str(directory), pattern=name)
        count = tests.countTestCases()
        if not count:
            raise SystemExit(f"Empty ACL test file: {name}")
        minimum = MIN_TESTS.get(name, 1)
        if count < minimum:
            raise SystemExit(f"Too few ACL tests: {name} ({count} < {minimum})")
        suite.addTests(tests)
    result = unittest.TextTestRunner(verbosity=2).run(suite)
    if result.skipped or result.expectedFailures:
        raise SystemExit(
            f"Incomplete ACL run: skipped={len(result.skipped)}, expected failures={len(result.expectedFailures)}"
        )
    if not result.wasSuccessful():
        raise SystemExit(1)


if __name__ == "__main__":
    main(sys.argv[1:])
