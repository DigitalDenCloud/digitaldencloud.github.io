#!/usr/bin/env python3
"""Export Chirpy posts to clean markdown + metadata sidecars for Bedrock KB."""

import json
import re
import shutil
from datetime import date
from pathlib import Path

import yaml  # pip install pyyaml

REPO_ROOT = Path(__file__).resolve().parent.parent
POSTS_DIR = REPO_ROOT / "_posts"
STAGING_DIR = REPO_ROOT / "kb_staging"
SITE_URL = "https://digitalden.cloud"

FRONT_MATTER = re.compile(r"\A---\s*\n(.*?)\n---\s*\n", re.DOTALL)
LIQUID_BLOCK = re.compile(r"{%-?\s*.*?\s*-?%}")
LIQUID_VAR = re.compile(r"{{-?\s*.*?\s*-?}}")
FILENAME = re.compile(r"^(\d{4}-\d{2}-\d{2})-(.+)\.(md|markdown)$")


def export():
    if STAGING_DIR.exists():
        shutil.rmtree(STAGING_DIR)
    STAGING_DIR.mkdir()

    exported, skipped = 0, 0

    for post in sorted(POSTS_DIR.glob("*.m*")):
        m = FILENAME.match(post.name)
        if not m:
            print(f"skip (bad filename): {post.name}")
            skipped += 1
            continue

        post_date, slug = m.group(1), m.group(2)
        raw = post.read_text(encoding="utf-8")

        fm_match = FRONT_MATTER.match(raw)
        if not fm_match:
            print(f"skip (no front matter): {post.name}")
            skipped += 1
            continue

        fm = yaml.safe_load(fm_match.group(1)) or {}

        if fm.get("published") is False:
            print(f"skip (unpublished): {post.name}")
            skipped += 1
            continue
        if date.fromisoformat(post_date) > date.today():
            print(f"skip (future-dated): {post.name}")
            skipped += 1
            continue

        body = raw[fm_match.end():]
        body = LIQUID_BLOCK.sub("", body)
        body = LIQUID_VAR.sub("", body)
        body = re.sub(r"\n{3,}", "\n\n", body).strip()

        title = fm.get("title", slug.replace("-", " ").title())
        categories = fm.get("categories") or []
        if isinstance(categories, str):
            categories = [categories]
        category = str(categories[0]) if categories else "Uncategorised"

        tags = fm.get("tags") or []
        if isinstance(tags, str):
            tags = [tags]

        topic_bits = [str(c) for c in categories] + [str(t) for t in tags]
        topic_line = f"Topics: {', '.join(topic_bits)}\n\n" if topic_bits else ""

        # Title + taxonomy up front so they land in the first chunk's embedding
        content = f"# {title}\n\n{topic_line}{body}\n"

        out = STAGING_DIR / f"{slug}.md"
        out.write_text(content, encoding="utf-8")

        sidecar = {
            "metadataAttributes": {
                "url": f"{SITE_URL}/posts/{slug}/",
                "title": str(title),
                "category": category,
                "tags": ", ".join(str(t) for t in tags) if tags else "",
                "date": post_date,
            }
        }
        (STAGING_DIR / f"{slug}.md.metadata.json").write_text(
            json.dumps(sidecar, indent=2), encoding="utf-8"
        )
        exported += 1

    # Agent context document: who Deniz is, what the site is
    about_src = Path(__file__).resolve().parent / "kb_about.md"
    if about_src.exists():
        shutil.copy(about_src, STAGING_DIR / "about-deniz.md")
        sidecar = {
            "metadataAttributes": {
                "url": f"{SITE_URL}/about/",
                "title": "About Deniz Yilmaz",
                "category": "About",
                "tags": "About, QA Learning Platform",
                "date": date.today().isoformat(),
            }
        }
        (STAGING_DIR / "about-deniz.md.metadata.json").write_text(
            json.dumps(sidecar, indent=2), encoding="utf-8"
        )
        exported += 1
        print("included: about-deniz.md (agent context)")

    print(f"\nexported {exported}, skipped {skipped} -> {STAGING_DIR}")


if __name__ == "__main__":
    export()