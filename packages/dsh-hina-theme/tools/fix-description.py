"""Rewrite the theme description with correct Chinese text.

Earlier edits round-tripped this string through a console that was not UTF-8, which
left replacement characters behind. This script writes from a UTF-8 source file, so
the bytes are authoritative.
"""
import json
import pathlib

DESCRIPTION = (
    "空崎日奈 · Gehenna Violet —— 给 DeepSeek Harness 的日奈主题："
    "薰衣草瓷感半透表面、梅墨正文、紫罗兰点缀，日奈的壁纸在界面后面缓慢漂移。"
)

TARGETS = [
    pathlib.Path(r"C:\Users\xzh666\Documents\deepseek-harness\default-workspace\dsh-hina-theme\package.json"),
    pathlib.Path(r"C:\Users\xzh666\.dsh\profiles\desktop\node_modules\dsh-hina-theme\package.json"),
    pathlib.Path(
        r"C:\Users\xzh666\Documents\deepseek-harness\default-workspace\dist\DSH-Hina-Plugin\packages\dsh-hina-theme\package.json"
    ),
]

for path in TARGETS:
    if not path.exists():
        print("skip (missing)", path)
        continue
    data = json.loads(path.read_text("utf-8"))
    data["description"] = DESCRIPTION
    try:
        path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", "utf-8")
    except PermissionError as error:
        print("denied (needs permission)", path, "->", error)
        continue
    back = json.loads(path.read_text("utf-8"))["description"]
    print("fixed", path)
    print("  replacement chars:", back.count("\ufffd"), "| length:", len(back))
