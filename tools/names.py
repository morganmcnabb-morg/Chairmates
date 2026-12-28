"""Checks that no page loads two scripts declaring the same top-level name, which stops the page from loading."""
import collections, pathlib, re, sys
APP = pathlib.Path(__file__).resolve().parent.parent
bad = 0
for page in sorted(APP.glob("*.html")):
    seen = collections.defaultdict(list)
    for src in re.findall(r'<script src="([^"/]+\.js)"', page.read_text("utf-8")):
        text = (APP / src).read_text("utf-8")
        names = re.findall(r"^(?:const|let|class) ([\w$]+)", text, re.M) + re.findall(r"^(?:async )?function\*? ([\w$]+)", text, re.M)
        for line in re.findall(r"^(?:const|let) (.+)", text, re.M): names += re.findall(r", ([\w$]+) = ", line) if "=>" not in line and "{" not in line and "(" not in line else []
        for name in set(names): seen[name].append(src)
    for name, files in seen.items():
        if len(files) > 1: bad += 1; print(f"{page.name}: {name} is declared in {' and '.join(files)}")
print("Clashes found." if bad else "No clashes."); sys.exit(bool(bad))
