#!/usr/bin/env python3
"""Validate the paired local release and optionally create two independent ZIPs.

The web ZIP contains static site assets only. The code ZIP takes tracked files
from the adjacent paper checkout plus the named citation and figure additions.
This program never pushes, stages changes, rebuilds the dataset or runs a model.
"""
import argparse
from hashlib import sha256
import json
from pathlib import Path
from statistics import mean, stdev
import subprocess
import sys
from zipfile import ZIP_DEFLATED, ZIP_STORED, ZipFile, ZipInfo

from preview import CODE, SITE, inventory, read


def require(test, message):
    if not test:
        raise ValueError(message)


def sha(data):
    return sha256(data).hexdigest()


def check():
    web, code, _ = inventory()
    for root, members in [(SITE, web), (CODE, code)]:
        for file in members:
            path = Path(file)
            forbidden = {".git", ".venv", ".agent", ".gradle", ".codex", "node_modules",
                         "preview", "results", "build", "local.properties", "testapi.py"}
            require(not path.is_absolute() and ".." not in path.parts and not forbidden.intersection(path.parts),
                    f"Unexpected release path {file}")
            require(not any(x.startswith(".env") and x != ".env.example" for x in path.parts),
                    f"Unexpected environment file {file}")
            require(path.suffix.lower() not in {".apk", ".aab", ".apks", ".pem", ".key", ".p12", ".jks", ".keystore"},
                    f"Unexpected binary or key {file}")
            require((root / path).is_file(), f"Missing file {file}")

    for manifest in ("manifest.json", "data/export-manifest.json"):
        data = json.loads(read(SITE, manifest))
        for item in data["files"] + data["images"]:
            file = item["path"]
            require(file in web and sha(read(SITE, file)) == item["sha256"], f"Hash mismatch for {file}")
    for name in ("framework-figure-2.png", "dynamicworld-figure-3.png", "refund-decision.png"):
        require(read(SITE, "assets/figures/" + name) == read(CODE, "docs/assets/" + name), name)
    for case in json.loads(read(SITE, "data/showcase.json"))["examples"]:
        thumbnail = case["thumbnail"]
        require(sha(read(SITE, thumbnail)) == case["thumbnail_sha256"] and
                read(SITE, thumbnail) == read(CODE, "docs/assets/" + Path(thumbnail).name), thumbnail)
        require(sha(read(SITE, "data/" + case["scene"] + ".json")) == case["source_data_sha256"], case["scene"])
        require(case["href"].replace("&", "&amp;") in read(CODE, "README.md").decode(), case["href"])
    values = read(SITE, "data/dynamicworld-results.json")
    require(values == read(CODE, "docs/assets/dynamicworld-results.json"), "Result files differ")
    results = json.loads(values)
    require(results["suite_sha256"] == sha(read(CODE, "benchmark/suite.json")), "Suite mismatch")
    for model, rows in results["models"].items():
        for system, row in rows.items():
            rates = [count * 100 / results["task_count"] for count in row["passed_tasks_per_run"]]
            require(len(rates) == 3 and round(mean(rates), 1) == row["success"] and
                    round(stdev(rates), 1) == row["success_sample_sd"], model + " / " + system)
    subprocess.run([sys.executable, str(SITE / "scripts/build-tasks.py"), "--check"], check=True)
    require(read(SITE, "paper.pdf").startswith(b"%PDF-"), "Preprint missing")
    print(f"Verified {len(web)} static files, {len(code)} source files, both manifests and the paper results.")
    return web, code


def pack(root, members, output):
    print(f"Writing {output.name}", flush=True)
    with ZipFile(output, "x") as archive:
        for name in sorted(members):
            info = ZipInfo.from_file(root / name, name)
            compressed = Path(name).suffix.lower() in {".png", ".jpg", ".jpeg", ".webp", ".woff2", ".pdf"}
            archive.writestr(info, read(root, name), compress_type=ZIP_STORED if compressed else ZIP_DEFLATED)

    with ZipFile(output) as archive:
        require(set(archive.namelist()) == members, "Unexpected archive inventory")
        for name in members:
            require(archive.read(name) == read(root, name), "Archive mismatch for " + name)
    return sha(output.read_bytes()) + "  " + output.name


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, help="New directory for both ZIP files and their checksums")
    args = parser.parse_args()
    web, code = check()
    if args.output:
        args.output.mkdir(parents=True, exist_ok=False)
        sums = [pack(SITE, web, args.output / "OSNativeAgent-pages.zip"),
                pack(CODE, code, args.output / "OSNativeAgent-code.zip")]
        (args.output / "SHA256SUMS").write_text("\n".join(sums) + "\n")
        print("Reopened both ZIPs and verified each file byte for byte.")
