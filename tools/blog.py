#!/usr/bin/env python3
"""Blog helper. Standard library only, no installs needed.

    python3 tools/blog.py new "My Post Title"   create posts/my-post-title/index.txt (as a draft)
    python3 tools/blog.py build                 rebuild data/posts.json and sitemap.xml from the posts

A post is one file: posts/<slug>/index.txt, with front-matter at the top:

    ---
    title: "My Post Title"
    date: "May 2026"
    category: "Research"
    excerpt: "Optional. Defaults to the first paragraph."
    readtime: "Optional. Defaults to words / 200."
    draft: true            <- remove this line to publish
    ---

Several posts can form one series. Give each the same `series` name and its own `part`
number (0 = overview). The blog page then shows the series as ONE card with its parts
listed inside it, and each post gets automatic "series" navigation:

    series: "Robust Classifiers as Energy-Based Models"
    part: "1"
"""
import json
import re
import sys
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
POSTS = ROOT / "posts"
SITE = "https://hussainmujtaba7.github.io"
MONTHS = ["january", "february", "march", "april", "may", "june", "july",
          "august", "september", "october", "november", "december"]

TEMPLATE = '''---
title: "{title}"
date: "{date}"
category: "Research"
excerpt: ""
draft: true
---

Write a short introduction here. It becomes the preview on the blog page if you leave `excerpt` empty.

## First section

Normal **Markdown** works: lists, links, `code`, tables and quotes.

Inline math: $y = wx + b$

Display math:

$$ \\min_\\theta \\; \\mathbb{{E}}\\big[ L(f_\\theta(x), y) \\big] $$

To add an image, drop the file into this folder and reference its name:

![Describe the image](my-image.png)
'''


def parse(text):
    """Return (front-matter dict, body) for a post file."""
    text = text.lstrip("﻿").replace("\r\n", "\n").replace("\r", "\n")
    fm, body = {}, text
    m = re.match(r"---[ \t]*\n(.*?)\n---[ \t]*(?:\n|$)", text, re.S)
    if m:
        body = text[m.end():]
        for line in m.group(1).split("\n"):
            if ":" in line:
                key, val = line.split(":", 1)
                fm[key.strip().lower()] = re.sub(r'^["\']|["\']$', "", val.strip())
    return fm, body.strip()


def sort_key(value):
    """Newest first. Understands '2026-03-14', 'March 2026' and '2026'."""
    value = (value or "").strip().lower()
    m = re.match(r"(\d{4})-(\d{2})(?:-(\d{2}))?", value)
    if m:
        return (int(m[1]), int(m[2]), int(m[3] or 0))
    year = re.search(r"\d{4}", value)
    month = next((i + 1 for i, name in enumerate(MONTHS) if name in value or name[:3] in value), 0)
    return (int(year[0]) if year else 0, month, 0)


def plain(text):
    """Strip Markdown and math down to readable text."""
    text = re.sub(r"```.*?```", " ", text, flags=re.S)
    text = re.sub(r"\$\$.*?\$\$", " ", text, flags=re.S)
    text = re.sub(r"\$[^$\n]+\$", " ", text)
    text = re.sub(r"!\[[^\]]*\]\([^)]*\)", " ", text)
    text = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", text)
    text = re.sub(r"<[^>]+>", " ", text)
    text = re.sub(r"[*_`>#~]", "", text)
    return re.sub(r"\s+", " ", text).strip()


def auto_excerpt(body, limit=220):
    for block in re.split(r"\n\s*\n", body):
        block = block.strip()
        if not block or block.startswith(("#", "![", "---", "$$", "<", "```", ">", "|")):
            continue
        text = plain(block)
        if len(text) < 40:
            continue
        if len(text) <= limit:
            return text
        return text[:limit].rsplit(" ", 1)[0].rstrip(",;:.") + "…"
    return ""


def minutes(text):
    m = re.search(r"\d+", text or "")
    return int(m[0]) if m else 0


def part_label(part):
    return "Overview" if str(part) == "0" else f"Part {part}"


def part_order(post):
    m = re.search(r"\d+", post["part"] or "")
    return int(m[0]) if m else 999


def group(posts, problems):
    """Turn posts that share a `series` into one entry that lists its parts."""
    result, series = [], {}
    for post in posts:
        name = post.pop("series")
        if not name:
            post.pop("part")
            result.append(post)
        else:
            series.setdefault(name, []).append(post)
    for name, parts in series.items():
        parts.sort(key=lambda p: (part_order(p), p["slug"]))
        numbers = [p["part"] for p in parts]
        if "" in numbers or len(set(numbers)) != len(numbers):
            problems.append(f"series '{name}': every post needs its own `part` number")
        first = parts[0]
        result.append({
            "series": name,
            "slug": first["slug"],
            "title": name,
            "date": max((p["date"] for p in parts), key=sort_key),
            "category": first["category"] or "Series",
            "readtime": f"{sum(minutes(p['readtime']) for p in parts)} min read",
            "excerpt": first["excerpt"],
            "parts": [{"slug": p["slug"], "label": part_label(p["part"]), "title": p["title"],
                       "readtime": p["readtime"]} for p in parts],
        })
    return result


def build():
    entries, problems = [], []
    for path in sorted(POSTS.glob("*/index.txt")):
        slug = path.parent.name
        fm, body = parse(path.read_text(encoding="utf-8"))
        if fm.get("draft", "").lower() == "true":
            print(f"  draft    {slug}  (not published)")
            continue
        if not fm.get("title"):
            problems.append(f"{slug}: missing title")
            continue
        for ref in re.findall(r"!\[[^\]]*\]\(([^)\s]+)", body):
            if not re.match(r"(https?:)?//|/", ref) and not (path.parent / ref).exists():
                problems.append(f"{slug}: image not found: {ref}")
        words = len(plain(body).split())
        entries.append({
            "slug": slug,
            "title": fm["title"],
            "date": fm.get("date", ""),
            "category": fm.get("category", ""),
            "readtime": fm.get("readtime") or f"{max(1, round(words / 200))} min read",
            "excerpt": fm.get("excerpt") or auto_excerpt(body),
            "series": fm.get("series", ""),
            "part": fm.get("part", ""),
        })
        print(f"  publish  {slug}")
    flat = list(entries)
    entries = group(entries, problems)
    entries.sort(key=lambda e: sort_key(e["date"]), reverse=True)

    (ROOT / "data").mkdir(exist_ok=True)
    (ROOT / "data" / "posts.json").write_text(
        json.dumps(entries, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    urls = [f"{SITE}/", f"{SITE}/blog.html"] + [f"{SITE}/post.html?slug={e['slug']}" for e in flat]
    sitemap = ('<?xml version="1.0" encoding="UTF-8"?>\n'
               '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
               + "".join(f"  <url><loc>{u}</loc></url>\n" for u in urls) + "</urlset>\n")
    (ROOT / "sitemap.xml").write_text(sitemap, encoding="utf-8")

    print(f"\n{len(flat)} post(s) published ({len(entries)} on the blog page) -> data/posts.json, sitemap.xml")
    for p in problems:
        print("  WARNING:", p)
    return 1 if problems else 0


def new(title):
    slug = re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-")
    if not slug:
        sys.exit("Please give a title with letters or numbers.")
    folder = POSTS / slug
    if folder.exists():
        sys.exit(f"posts/{slug} already exists.")
    folder.mkdir(parents=True)
    today = date.today()
    (folder / "index.txt").write_text(
        TEMPLATE.format(title=title.replace('"', "'"), date=f"{today:%B %Y}"), encoding="utf-8")
    print(f"Created posts/{slug}/index.txt (draft).")
    print("Write the post, delete the 'draft: true' line, then run: python3 tools/blog.py build")


if __name__ == "__main__":
    args = sys.argv[1:]
    if args[:1] == ["build"]:
        sys.exit(build())
    if args[:1] == ["new"] and len(args) > 1:
        new(" ".join(args[1:]))
    else:
        print(__doc__)
