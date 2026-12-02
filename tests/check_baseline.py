"""Source-only regression preflight. No credentials, private data or network used."""
import json
import re
import shutil
import subprocess
import sys
import tempfile
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
def require(condition, msg):
    assert condition, msg
    print("[PASS]", msg)

def main():
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    version = json.loads((ROOT / "version.json").read_text(encoding="utf-8"))
    sw = (ROOT / "sw.js").read_text(encoding="utf-8")
    name = version["version"]
    require(f'content="{name}" name="cpa-tracker-version"' in html, "HTML/version.json versions match")
    require(name in re.search(r"<title>(.*?)</title>", html, re.S).group(1), "title version matches")
    require(version.get("recordWiseMigrationEnabled") is False, "record-wise migration disabled")
    require(version.get("liveServerSyncMode") == "existing_legacy_user_data_only", "legacy sync mode")
    for label, token in [
        ("study storage key", "cpaPassTrackerLocalV1"),
        ("compressed state", "CPA_V85_PREFIX"),
        ("local persistence", "cpaV85WriteState"),
        ("cloud read", "cloudSafetyFetch"),
        ("cloud conflict resolution", "cloudSafetyResolve"),
        ("spaced review history", "reviewHistory"),
        ("review date", "nextReview"),
        ("review count", "reviewCount"),
        ("priority queue", "cpaV1222FairQueue"),
        ("FINAL NOTE", "finalNote"),
        ("exam-day quick review", "cpaV124ExamPanel"),
    ]:
        require(token in html, label)
    require("user_data" in html, "Supabase user_data workflow still referenced")
    require("const CACHE_NAME" in sw and "no-store" in sw, "PWA cache policy exists")
    ids = re.findall(r'\bid=["\']([A-Za-z][\w:-]+)["\']', html)
    duplicates = {k:v for k,v in Counter(ids).items() if v>1}
    require(not duplicates, f"unique static HTML IDs: {duplicates}")
    scripts = re.findall(r"<script\b([^>]*)>(.*?)</script\s*>", html, re.S|re.I)
    inline = [body for attrs,body in scripts if body.strip() and "src=" not in attrs]
    require(len(inline)>=20, "inline scripts found")
    node = shutil.which("node")
    if node:
        with tempfile.TemporaryDirectory() as tmp:
            p=Path(tmp)/"inline.js"
            for i, script in enumerate(inline,1):
                p.write_text(script,encoding="utf-8")
                proc=subprocess.run([node,"--check",str(p)],capture_output=True,text=True)
                require(proc.returncode == 0, f"JavaScript inline script {i} syntax")
    else:
        print("[SKIP] Node.js unavailable: JavaScript syntax not checked")
    print("Baseline preflight passed; this is NOT a live Supabase/iPhone sync test")

if __name__ == "__main__":
    try: main()
    except Exception as e:
        print("[FAIL]",str(e),file=sys.stderr)
        sys.exit(1)
