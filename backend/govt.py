"""Government job guidance: eligibility by qualification, official websites, exam advice."""
from backend.storage import read_json

RANK = {"diploma": 1, "ug": 2, "pg": 3}
GENERAL_TIPS = [
    "Always read the official notification (PDF) first - eligibility, age limit, fee and dates are only reliable there.",
    "Apply only on the official website listed for each exam; avoid agents and paid 'guarantee' groups.",
    "Fix a daily slot (2-3 hours) and finish the syllabus once before starting full mock tests.",
    "Solve previous-year papers; they show the real pattern and difficulty.",
    "Keep documents ready: degree/marksheets, community certificate (if applicable), ID proof, photo and signature scans.",
    "Pick one primary and one backup exam from the same syllabus family (for example SSC + banking + TNPSC).",
]
PORTALS = [
    {"name": "National Career Service", "url": "https://www.ncs.gov.in"},
    {"name": "Employment News (weekly)", "url": "https://www.employmentnews.gov.in"},
    {"name": "TNPSC", "url": "https://www.tnpsc.gov.in"},
    {"name": "UPSC", "url": "https://upsc.gov.in"},
    {"name": "SSC", "url": "https://ssc.gov.in"},
]


def recommend(education, tags=None, query=None):
    rank = RANK.get(education, 2)
    tags = set(tags or [])
    out = []
    for e in read_json("knowledge/govt_exams.json"):
        if RANK[e["min_education"]] > rank:
            continue
        overlap = len(tags & set(e["tags"]))
        if query and query.lower() not in (e["name"] + " " + " ".join(e["roles"]) + " " + e["body"]).lower():
            continue
        out.append({**e, "fit": overlap})
    out.sort(key=lambda x: -x["fit"])
    return {"exams": out, "general_tips": GENERAL_TIPS, "portals": PORTALS,
            "note": "Dates, age limits and fees change every year - confirm on the official website before applying."}
