# -*- coding: utf-8 -*-
"""解析 PDF 题库 -> questions.json，并输出核对报告"""
import re, json, sys
import pymupdf

PDF = r"C:\Users\18779\Desktop\卫生保健 (106001) 每年通用 考试题库.pdf"

FOOTER_PAT = re.compile(
    r"(未经许可严禁转载|本试卷由欣知资源库授权|扫描页面左上二维码|联创教科欣知实验室"
    r"|sufe\.iceawa\.com|欣知实验室|欣知资源站|上财小助手|^\s*第\s*\d+\s*页[，,]\s*共\s*\d+\s*页\s*$)"
)
Q_START = re.compile(r"^(\d{1,4})\s*[．.、]\s*(.*)$")
OPT = re.compile(r"^([A-H])\s*[．.、]\s*(.*)$")
ANS = re.compile(r"^——\s*答案\s*[:：]\s*(.*)$")
SECTION = re.compile(r"^Part\s+([IVX]+)\s*(单选题|多选题|判断题)?\s*[（(]\s*共\s*(\d+)\s*题\s*[）)]")

TYPE_MAP = {"单选题": "single", "多选题": "multi", "判断题": "judge"}


def extract_lines():
    doc = pymupdf.open(PDF)
    lines = []
    for pno in range(doc.page_count):
        for raw in doc[pno].get_text().split("\n"):
            s = raw.strip()
            if not s:
                continue
            if FOOTER_PAT.search(s):
                continue
            lines.append(s)
    return lines


def parse():
    lines = extract_lines()
    questions = []
    cur = None
    section = None
    sec_no = 0
    anomalies = []
    declared = {}

    def flush():
        nonlocal cur
        if cur:
            questions.append(cur)
            cur = None

    for line in lines:
        m = SECTION.match(line)
        if m:
            flush()
            sec_no += 1
            section = TYPE_MAP.get(m.group(2) or "", "single")
            declared[m.group(1)] = int(m.group(3))
            continue

        m = ANS.match(line)
        if m and cur is not None:
            cur["answerRaw"] = m.group(1).strip()
            continue

        m = OPT.match(line)
        if m and cur is not None and m.group(1) in "ABCD":
            cur["options"].append({"key": m.group(1), "text": m.group(2).strip()})
            cur["_last"] = "opt"
            continue

        m = Q_START.match(line)
        if m and not OPT.match(line) and cur is None or (m and cur is not None and cur.get("answerRaw") is not None):
            flush()
            cur = {
                "no": int(m.group(1)),
                "section": section,
                "stem": m.group(2).strip(),
                "options": [],
                "answerRaw": None,
                "_last": "stem",
            }
            continue

        # 续行
        if cur is not None:
            if cur.get("_last") == "opt" and cur["options"]:
                cur["options"][-1]["text"] += line
            else:
                cur["stem"] += line
    flush()

    return questions, declared, anomalies


def normalize(q, idx):
    raw = q.get("answerRaw") or ""
    stem = q["stem"]
    stem = re.sub(r"[（(]\s*[)）]\s*$", "", stem).strip()

    letters = []
    m = re.match(r"^([A-H]+)", raw)
    if m:
        letters = list(m.group(1))
    paren = ""
    pm = re.search(r"[（(](.*)[)）]", raw)
    if pm:
        paren = pm.group(1)

    if q["section"] == "judge":
        if "正确" in raw and "错误" not in raw:
            answer = ["正确"]
        elif "错误" in raw:
            answer = ["错误"]
        else:
            answer = []
        options = [{"key": "正确", "text": "正确"}, {"key": "错误", "text": "错误"}]
    else:
        answer = letters
        options = q["options"]

    qid = f'{q["section"][0].upper()}{q["no"]}'
    item = {
        "id": qid,
        "no": q["no"],
        "type": q["section"],
        "stem": stem,
        "options": options,
        "answer": answer,
        "answerText": paren,
        "answerRaw": raw,
        "explanation": "",
        "flags": [],
    }
    return item


def main():
    qs, declared, _ = parse()
    out = []
    seen = {}
    dup = []
    for q in qs:
        item = normalize(q, len(out))
        key = (item["type"], item["no"])
        if key in seen:
            dup.append(key)
            item["id"] = f'{item["id"]}_{len(out)}'
        seen[key] = True
        out.append(item)

    # 校验
    report = {"declared": declared, "parsed": {}, "anomalies": []}
    for t in ("single", "multi", "judge"):
        report["parsed"][t] = sum(1 for i in out if i["type"] == t)

    for it in out:
        if not it["answer"]:
            it["flags"].append("答案缺失或无法识别")
        if it["type"] != "judge":
            if len(it["options"]) < 4:
                it["flags"].append(f'选项不完整({len(it["options"])}项)')
            for o in it["options"]:
                if not o["text"]:
                    it["flags"].append(f'选项{o["key"]}内容为空')
            if any(o["key"] not in [x["key"] for x in it["options"]] for o in [{"key": a} for a in it["answer"]]):
                it["flags"].append("答案字母超出选项范围")
        else:
            if it["answer"] not in (["正确"], ["错误"]):
                it["flags"].append("判断题答案异常")

    # 编号连续性
    gaps = {}
    for t in ("single", "multi", "judge"):
        nums = sorted(i["no"] for i in out if i["type"] == t)
        if nums:
            missing = [n for n in range(1, nums[-1] + 1) if n not in nums]
            if missing:
                gaps[t] = missing
    report["missing_numbers"] = gaps
    report["duplicates"] = dup

    flagged = [i for i in out if i["flags"]]
    report["anomalies"] = [{"id": i["id"], "stem": i["stem"][:40], "flags": i["flags"]} for i in flagged]
    report["total"] = len(out)

    json.dump(out, open("questions.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    json.dump(report, open("report.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)

    print("declared:", declared)
    print("parsed:", report["parsed"], "total:", report["total"])
    print("missing numbers:", gaps)
    print("duplicates:", dup)
    print("anomaly count:", len(flagged))
    for a in report["anomalies"][:25]:
        print(" ", a["id"], a["flags"], a["stem"])


if __name__ == "__main__":
    main()
