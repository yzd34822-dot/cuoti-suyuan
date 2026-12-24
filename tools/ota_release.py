#!/usr/bin/env python3
"""生成题脉的云端内容清单。

用法示例：
  python3 tools/ota_release.py \
    --content-code 2026122501 --content-label 2026.12.25.1 \
    --content-note "新增……" \
    --app-version-code 22 --app-version-name 1.9.12 \
    --app-note "优化更新下载" --app-note "提升稳定性"

内容文件按 SHA-256 放进 ota/files/<sha>/，清单放在 ota/manifest.json。
APK 构建完成后，可用 --mine-apk/--free-apk 补上大小与 SHA-256；不传则沿用旧值。
"""
import argparse
import datetime
import hashlib
import json
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WWW = ROOT / "android" / "app" / "src" / "main" / "assets" / "www"
AUDIO = ROOT / "android" / "app" / "src" / "mine" / "assets" / "www" / "audio"
OTA = ROOT / "ota"
MANIFEST = OTA / "manifest.json"
FILES_DIR = OTA / "files"
SITE = "https://ota--cuoti-suyuan.netlify.app"
REPO = "https://github.com/yzd34822-dot/cuoti-suyuan"
CORE = [
    "data.js", "bank_extra.js", "labs.js", "lecture_meta.js",
    "lectures_7a.js", "lectures_7b.js", "lectures_8a.js",
    "lectures_8b.js", "lectures_9a.js", "lectures_9b.js", "app.js",
]


def sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def read_json(path: Path, default):
    if not path.exists():
        return default
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        return default


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--content-code", type=int)
    ap.add_argument("--content-label")
    ap.add_argument("--content-note", action="append", default=[])
    ap.add_argument("--app-version-code", type=int)
    ap.add_argument("--app-version-name")
    ap.add_argument("--min-app-version-code", type=int)
    ap.add_argument("--app-note", action="append", default=[])
    ap.add_argument("--mine-apk", type=Path)
    ap.add_argument("--free-apk", type=Path)
    args = ap.parse_args()

    old = read_json(MANIFEST, {})
    old_apps = old.get("apps", {}) if isinstance(old, dict) else {}

    content_code = args.content_code or old.get("contentVersionCode")
    if not content_code:
        print("必须给出 --content-code", file=sys.stderr)
        return 2
    content_label = args.content_label or old.get("contentVersion") or str(content_code)
    if args.content_note:
        content_notes = args.content_note
    elif old.get("contentVersionCode") == content_code:
        content_notes = old.get("notes", [])
    else:
        content_notes = ["内容已更新"]

    app_version_code = (
        args.app_version_code
        or old_apps.get("mine", {}).get("versionCode")
        or old.get("minAppVersionCode")
        or 0
    )
    app_version_name = args.app_version_name or "1.9.12"
    min_app = args.min_app_version_code
    if min_app is None:
        min_app = old.get("minAppVersionCode") or app_version_code

    files = []
    for name in CORE:
        src = WWW / name
        if not src.is_file():
            print(f"缺少内容文件: {src}", file=sys.stderr)
            return 2
        data = src.read_bytes()
        h = hashlib.sha256(data).hexdigest()
        dst_dir = FILES_DIR / h
        dst_dir.mkdir(parents=True, exist_ok=True)
        dst = dst_dir / src.name
        if not dst.exists() or dst.stat().st_size != len(data):
            shutil.copyfile(src, dst)
        files.append({
            "path": name,
            "size": len(data),
            "sha256": h,
            "url": f"{SITE}/ota/files/{h}/{src.name}",
        })

    for src in sorted(AUDIO.glob("*.ogg")):
        data = src.read_bytes()
        h = hashlib.sha256(data).hexdigest()
        dst_dir = FILES_DIR / h
        dst_dir.mkdir(parents=True, exist_ok=True)
        dst = dst_dir / src.name
        if not dst.exists() or dst.stat().st_size != len(data):
            shutil.copyfile(src, dst)
        files.append({
            "path": "audio/" + src.name,
            "size": len(data),
            "sha256": h,
            "url": f"{SITE}/ota/files/{h}/{src.name}",
        })

    apps = {}
    for flavor, apk in (("mine", args.mine_apk), ("free", args.free_apk)):
        prev = old_apps.get(flavor, {})
        size = prev.get("size", 0)
        digest = prev.get("sha256", "")
        if apk:
            if not apk.is_file():
                print(f"APK 不存在: {apk}", file=sys.stderr)
                return 2
            size = apk.stat().st_size
            digest = sha256(apk)
        notes = args.app_note if args.app_note else prev.get("notes", [])
        url_name = f"app-{flavor}-release.apk"
        apps[flavor] = {
            "versionCode": app_version_code,
            "versionName": app_version_name,
            "size": size,
            "sha256": digest,
            "notes": notes,
            "urls": [
                f"{SITE}/downloads/{app_version_name}/{url_name}",
                f"{REPO}/releases/download/v{app_version_name}/{url_name}",
            ],
        }

    manifest = {
        "schema": 1,
        "generatedAt": datetime.datetime.now(datetime.timezone.utc).isoformat(),
        "contentVersionCode": content_code,
        "contentVersion": content_label,
        "notes": content_notes,
        "minAppVersionCode": min_app,
        "files": files,
        "apps": apps,
    }
    OTA.mkdir(parents=True, exist_ok=True)
    MANIFEST.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    keep = {f["sha256"] for f in files}
    if FILES_DIR.is_dir():
        for d in FILES_DIR.iterdir():
            if d.is_dir() and d.name not in keep:
                shutil.rmtree(d)
    total = sum(f["size"] for f in files)
    print(f"content {content_label} ({content_code}): {len(files)} files, {total/1024/1024:.2f} MB")
    print(f"manifest: {MANIFEST}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
