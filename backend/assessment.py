"""Module 1 - Career assessment: collect answers, score careers, give advice."""
from backend import llm, rag
from backend.storage import read_json

W_SKILL, W_INTEREST, W_STRENGTH = 2, 3, 1
FIELD_HINTS = {"cyber": "cyber", "security": "cyber", "data": "data", "ai": "aiml", "machine": "aiml",
               "computer": "fullstack", "information": "fullstack", "software": "fullstack",
               "commerce": "business", "mba": "business", "bba": "business", "design": "uiux", "education": "academia"}


def get_questions():
    return read_json("questions.json")


def _tags(answers, key):
    v = answers.get(key) or []
    return v if isinstance(v, list) else [v]


def score_careers(answers):
    skills, interests, strengths = _tags(answers, "skills"), _tags(answers, "interests"), _tags(answers, "strengths")
    field = str(answers.get("field", "")).lower()
    ranked = []
    for c in read_json("knowledge/careers.json"):
        s = sum((W_SKILL if t in skills else 0) + (W_INTEREST if t in interests else 0)
                + (W_STRENGTH if t in strengths else 0) for t in c["tags"])
        s += 3 * sum(1 for k, cid in FIELD_HINTS.items() if k in field and cid == c["id"])
        if c["id"] == "publicservice" and answers.get("preference") in ("govt", "both"):
            s += 5 if answers.get("preference") == "govt" else 2
        pct = max(8, min(97, round(100 * s / (len(c["tags"]) * 3.2))))
        ranked.append({"id": c["id"], "title": c["title"], "summary": c["summary"], "match": pct,
                       "skills_to_build": c["skills"][:4]})
    ranked.sort(key=lambda x: -x["match"])
    return ranked


def _labels(answers, key, qid):
    """Convert stored tags back to readable labels."""
    q = next(q for q in get_questions() if q["id"] == qid)
    m = {o.get("tag") or o.get("value"): o["label"] for o in q["options"]}
    return [m.get(t, t) for t in _tags(answers, key)]


def _fallback_advice(name, answers, top):
    strengths = ", ".join(_labels(answers, "strengths", "strengths")) or "your willingness to learn"
    skills = ", ".join(_labels(answers, "skills", "skills")) or "no listed skills yet"
    gap = answers.get("gap", "none")
    parts = [f"{name}, your strengths ({strengths}) and current skills ({skills}) point most strongly to "
             f"{top[0]['title']} ({top[0]['match']}% match), then {top[1]['title']} and {top[2]['title']}.",
             f"Start by building: {', '.join(top[0]['skills_to_build'])}."]
    if gap != "none":
        parts.append("About your career gap: be honest and short on your resume - show what you learned or built during it, "
                     "and restart with a small project plus one certificate to prove you are current.")
    parts.append("Study a little every day instead of a lot once a week, and build one visible project in the first 60 days.")
    return " ".join(parts)


def evaluate(name, answers):
    ranked = score_careers(answers)
    top = ranked[:3]
    ctx = rag.search(f"{answers.get('field','')} {answers.get('goal','')} {top[0]['title']}", k=3)
    prompt = (f"Student name: {name}\nAnswers: {answers}\nTop matches: {top}\n"
              f"Knowledge:\n" + "\n".join(c['text'] for c in ctx) +
              "\n\nWrite warm, specific career advice in under 170 words: 1) strengths you see, 2) best-fit career and why, "
              "3) the 3 skills to build first, 4) one note about their career gap if any, 5) one action for this week. "
              "Plain text, no markdown tables.")
    advice = llm.generate("You are Ariva AI, a friendly career counsellor for Indian UG/PG students and career-gap learners.", prompt) \
        or _fallback_advice(name, answers, top)
    return {"top_careers": top, "all_matches": ranked, "advice": advice}
