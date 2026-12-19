"""Build local VN cast from completed LIST-A.json / LIST-B.json. Requires Pillow.
Run from any checkout with: python scripts/build-story-cast.py path/to/trainers/poses/LIST-A.json
A later invocation merges lists in the same poses folder. No deployment.
"""
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
import re
import sys

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1]
CAST = ROOT / "assets/production/story/cast"
DATA = ROOT / "src/championship/data/storyVnPortraits.js"
CONTRACTS = ROOT / "docs/contracts/championship"
SIZE = (1024, 1536)
MOODS = set("talk calm think happy angry sad serious shock".split())


def load(f):
    return json.loads(f.read_text("utf-8-sig"))


def save(f, obj):
    f.write_text(json.dumps(obj, ensure_ascii=False, indent=2) + "\n", "utf-8", newline="\n")


def digest(f):
    return sha256(f.read_bytes()).hexdigest()


def build(lst):
    poses = lst.resolve().parent
    lists = [poses / f"LIST-{g}.json" for g in "AB" if (poses / f"DONE-{g}.txt").exists()]
    if lst.resolve() not in lists:
        raise ValueError("Expected a completed list and matching DONE marker")
    entries = [(row, poses / row["file"]) for f in lists for row in load(f)]
    actors = {r["person"] for r, _ in entries}
    # Whole transparent designs on their original canvas, centre padded without stretching.
    for actor, name, face in [("saku", "saku-a", [450, 212, 302]),
                              ("saku-bear", "saku-animal", [540, 290, 440]),
                              ("lord", "lord-bear", [435, 164, 260])]:
        if actor not in actors:
            f = poses.parents[1] / "xiaowan/bear" / (name + ".png")
            entries.append((dict(person=actor, name="calm", face=face), f))
    table, rows = {}, []
    manifest = CAST / "manifest.json"
    prior = load(manifest) if manifest.exists() else {}
    known = {r["src"]: r for r in prior.get("files", [])} if prior.get("quality") == 84 and prior.get("size") == list(SIZE) else {}
    for r, f in entries:
        who, name = r["person"], r["name"]
        if not all(re.fullmatch("[a-z0-9_-]+", v) for v in (who, name)):
            raise ValueError(f)
        folder = CAST / who
        folder.mkdir(exist_ok=True, parents=True)
        out = folder / (name + ".webp")
        src = out.relative_to(ROOT).as_posix()
        source = f.read_bytes()
        source_hash = sha256(source).hexdigest()
        with Image.open(BytesIO(source)) as im:
            w, h = im.size
            x, y, side = r["face"]
            if "A" not in im.getbands() or list(im.size) != r.get("size", [w, h]) or not (0 < x < w and 0 < y < h and 0 < side <= max(w,h)):
                raise ValueError(f)
            z = min(SIZE[0] / w, SIZE[1] / h)
            face = [round(512 + (x-w/2)*z), round(768 + (y-h/2)*z), round(side*z)]
            art = im if im.size == SIZE else ImageOps.pad(im, SIZE, method=Image.Resampling.LANCZOS)
            box = art.getchannel("A").getbbox()
            if not box:
                raise ValueError("Empty image: " + str(f))
            # Rebuilding B must not rewrite unchanged A images in a running preview.
            old = known.get(src)
            if not (old and old["sourceSha256"] == source_hash and out.exists() and digest(out) == old["sha256"]):
                art.save(out, "WEBP", quality=84, method=5)
        row = table.setdefault(who, {"moods": {}, "poses": {}})
        items = row["moods" if name in MOODS else "poses"]
        if name in items:
            raise ValueError("duplicate " + src)
        items[name] = dict(src=src, face=face, foot=box[3])
        rows.append(dict(src=src, sha256=digest(out), bytes=out.stat().st_size, face=face,
                         source=f.relative_to(poses.parents[1]).as_posix(), sourceSha256=source_hash))
    save(manifest, dict(schemaVersion=1, rightsStatus="ORIGINAL_GENERATED",
         source="20261219-story-nameless / project cast designs, trainers/poses and xiaowan/bear",
         lists={f.name: digest(f) for f in lists}, format="WebP", size=SIZE, quality=84, files=rows))
    pre, tail = DATA.read_text("utf8").split("// BEGIN CAST\n")[0], DATA.read_text("utf8").split("// END CAST\n")[1]
    js = ",\n".join("  " + json.dumps(k) + ": " + json.dumps(v) for k, v in sorted(table.items()))
    DATA.write_text(pre + "// BEGIN CAST\n" + js + "\n// END CAST\n" + tail, "utf-8", newline="\n")
    index_file = ROOT / "assets/production/ART_PRODUCTION_INDEX.json"
    index = load(index_file)
    bundle = dict(assetId="art:story:cast:original:v1", manifestPath="assets/production/story/cast/manifest.json",
                  rightsStatus="ORIGINAL_GENERATED", productionStatus="ORIGINAL_GENERATED_ART_ASSISTANT_REVIEWED",
                  shippingStatus="NOT_SHIPPING_READY", humanApproved=False, assistantReviewed=True,
                  runtimeEligible=True, shippingReady=False, maturity="STORY_BUST_EXPRESSIONS_ORIGINAL_LOSSY_WEBP",
                  scope="Story theatre only. Original cast poses and expressions. Local review, no commercial clearance.")
    if not any(r["assetId"] == bundle["assetId"] for r in index["entries"]):
        index["entries"].append(bundle)
        index["summary"]["registeredRuntimeBundles"] += 1
        save(index_file, index)
    web, allow = [CONTRACTS / (key + ".v1.json") for key in ("WEB_BUILD_INPUTS", "PUBLIC_RUNTIME_ALLOWLIST")]
    w, a = load(web), load(allow)
    pins = {r["src"]: r["sha256"] for r in rows}
    pins[DATA.relative_to(ROOT).as_posix()] = digest(DATA)
    for dest in (w["publicPlaytest"]["files"], a["files"]):
        existing = {row["path"]: row for row in dest}
        for path, sha in pins.items():
            if path in existing:
                existing[path]["sha256"] = sha
            else:
                dest.append(dict(path=path, sha256=sha))
    w["files"].extend(sorted(set(pins) - set(w["files"])))
    module = DATA.relative_to(ROOT).as_posix()
    if module not in w["moduleEntries"]:
        w["moduleEntries"].append(module)
    save(web, w)
    save(allow, a)
    print(len(rows), "WebP", sum(r["bytes"] for r in rows), "bytes", list(table))


if __name__ == "__main__":
    build(Path(sys.argv[1]))
