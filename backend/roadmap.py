"""Module 2 - Personal roadmap from skills, strengths, education, gap and time available."""
from backend import llm
from backend.assessment import score_careers
from backend.govt import recommend
from backend.storage import read_json

HOURS_LABEL = {"5": "under 5", "10": "5-10", "20": "10-20", "30": "20+"}


def _weekly_plan(hours):
    h = int(hours or 10)
    if h <= 5:
        return ["Mon-Fri: 40 min concept learning", "Sat: 1.5 hours practice project", "Sun: 30 min revision"]
    if h <= 10:
        return ["Mon-Fri: 1 hour learning", "Sat: 3 hours project work", "Sun: 1 hour revision + planning"]
    if h <= 20:
        return ["Mon-Fri: 2 hours (1 learn + 1 practice)", "Sat: 4 hours project", "Sun: 2 hours mock test / review"]
    return ["Mon-Fri: 3 hours (learn, practise, revise)", "Sat: 5 hours project", "Sun: 3 hours test + portfolio"]


def build(name, answers):
    careers = {c["id"]: c for c in read_json("knowledge/careers.json")}
    ranked = score_careers(answers)
    primary = careers[ranked[0]["id"]]
    backup = careers[ranked[1]["id"]]
    gap = answers.get("gap", "none")
    steps = []
    if gap != "none" or answers.get("status") == "gap":
        steps.append({"title": "Restart plan for career gap", "duration": "Week 1-3",
                      "detail": "Set a fixed daily study slot, refresh basics, update your resume with a short honest gap note, "
                                "and finish one small project to show you are current."})
    steps += primary["roadmap"]
    pref = answers.get("preference", "private")
    tags = (answers.get("skills") or []) + (answers.get("interests") or []) + (answers.get("strengths") or [])
    result = {
        "primary_career": {"id": primary["id"], "title": primary["title"], "steps": steps,
                           "resources": primary["resources"]},
        "backup_career": {"id": backup["id"], "title": backup["title"], "steps": backup["roadmap"][:3],
                          "resources": backup["resources"]},
        "weekly_plan": _weekly_plan(answers.get("hours")),
        "hours_per_week": HOURS_LABEL.get(str(answers.get("hours")), "5-10"),
        "resume_tips": ["One page, simple layout, projects before certificates.",
                        "Use the exact skills from job descriptions as keywords.",
                        "Add GitHub / portfolio / LinkedIn links."],
    }
    if pref in ("govt", "both"):
        g = recommend(answers.get("education", "ug"), tags)
        result["government"] = {**g, "exams": g["exams"][:6]}
    summary = llm.generate("You are Ariva AI. Write a motivating 80-word note for this roadmap.",
                           f"Name {name}; primary career {primary['title']}; backup {backup['title']}; "
                           f"hours/week {result['hours_per_week']}; gap {gap}; preference {pref}.", 300)
    result["note"] = summary or (f"{name}, follow the phases in order. Finish each phase with a small proof of work, "
                                 f"and review your progress every Sunday. Consistency beats speed.")
    return result
