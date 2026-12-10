# Ariva AI - Career Guidance Chatbot

Python + Flask + RAG (Qdrant) + LLM + PostgreSQL + HTML/CSS/JS (Three.js 3D).
For UG/PG students and career-gap learners. Private jobs and government exams.

## Run it
```bash
python -m venv venv && source venv/bin/activate      # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env                                  # add ANTHROPIC_API_KEY (optional)
docker compose up -d                                  # PostgreSQL + Qdrant
python -m scripts.ingest                              # builds the Qdrant knowledge index
python app.py                                         # open http://127.0.0.1:5000
```
No Docker? Leave `DATABASE_URL` empty (SQLite is used) - RAG falls back to keyword search and
advice falls back to built-in rules, so the app still works.

## Structure
```
app.py                  Flask routes (+ read-only GET /api/careers for the dashboard)
config.py               settings from .env
backend/
  assessment.py         Module 1: score careers, advice (LLM + RAG)
  roadmap.py            Module 2: roadmap from skills, strengths, education, gap, hours
  govt.py               Government exam eligibility, websites, tips
  rag.py                Qdrant ingest + search (keyword fallback)
  llm.py                Anthropic wrapper
  database.py           PostgreSQL models (users, messages, assessments; JSON columns)
  storage.py            JSON file per user -> data/users/<id>.json
data/
  questions.json        Assessment questions
  knowledge/careers.json, govt_exams.json   Edit these, then re-run scripts.ingest
templates/index.html
static/css/             base (theme tokens), layout (sidebar, dashboard), chat (bubbles + floating widget), cards3d
static/js/              api, main (router/session), dashboard, views, scene3d (Three.js), tilt, assessment, roadmap, govt, ask
static/img/             hero, sidebar, career and avatar artwork
```
## Add more knowledge
Add entries to `data/knowledge/*.json` and run `python -m scripts.ingest`.
Always verify exam dates and age limits on each official website.


## Login and registration

- Start the Flask application as usual, then open `/login`.
- Create an account at `/register`; registration signs the user in and opens the existing dashboard.
- Use the account email and password on later visits. The dashboard is available only to signed-in users.
- Use the profile menu's **Sign out** option to end the session.
- Set a strong, private `SECRET_KEY` in `.env` before deployment. Set `COOKIE_SECURE=1` when serving the app over HTTPS.
- Existing anonymous user rows are retained during the schema update; they are not automatically converted into password accounts.
