# -*- coding: utf-8 -*-
"""
把 questions.json 转成网页可直接加载的数据文件 data/questions.js
（题库与网页逻辑分离：换题库只需替换本文件，或重新跑本脚本）

用法： python tools/build_data.py
"""
import json, os, sys

sys.stdout.reconfigure(encoding="utf-8")

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(BASE, "questions.json")
OUT_DIR = os.path.join(BASE, "data")
os.makedirs(OUT_DIR, exist_ok=True)

questions = json.load(open(SRC, encoding="utf-8"))

counts = {t: sum(1 for q in questions if q["type"] == t) for t in ("single", "multi", "judge")}
flagged = [q["id"] for q in questions if q.get("flags")]

meta = {
    "title": "卫生保健（106001）每年通用 考试题库",
    "grade": "卫生保健 · 106001",
    "source": "卫生保健 (106001) 每年通用 考试题库.pdf",
    "total": len(questions),
    "counts": counts,
    "flaggedCount": len(flagged),
    "flaggedIds": flagged,
    "parsedAt": "2026-12-04",
    "note": "题目、选项、答案均按 PDF 原始内容导入，未做任何改写与猜测；"
            "13 道题在 PDF 原件中选项即为空白，已在题目 flags 字段标注，界面上会显示提示。",
}

payload = {"meta": meta, "questions": questions}

js_path = os.path.join(OUT_DIR, "questions.js")
with open(js_path, "w", encoding="utf-8") as f:
    f.write("/* 题库数据文件 —— 由 tools/build_data.py 自动生成，请勿手工编辑。\n")
    f.write("   如需更换题库，替换本文件即可（格式见 README.md）。 */\n")
    f.write("window.QUESTION_BANK = ")
    json.dump(payload, f, ensure_ascii=False, separators=(",", ":"))
    f.write(";\n")

json_path = os.path.join(OUT_DIR, "questions.json")
with open(json_path, "w", encoding="utf-8") as f:
    json.dump(payload, f, ensure_ascii=False, indent=1)

print("counts:", counts, "total:", len(questions))
print("flagged:", len(flagged), flagged)
print("written:", js_path, os.path.getsize(js_path), "bytes")
print("written:", json_path, os.path.getsize(json_path), "bytes")
