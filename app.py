"""Ariva AI - Career guidance chatbot (Flask)."""
import os
from flask import Flask, jsonify, render_template, request, redirect, url_for, session, flash
from flask_cors import CORS
from config import BASE_DIR, Config
from backend import assessment, govt, llm, rag, roadmap, storage
from backend.database import Assessment, Message, User, db
from werkzeug.security import generate_password_hash, check_password_hash
from sqlalchemy import inspect, text

app = Flask(__name__, template_folder="templates", static_folder="static")
app.config.from_object(Config)
CORS(app, supports_credentials=True)
app.config.update(SESSION_COOKIE_HTTPONLY=True, SESSION_COOKIE_SAMESITE="Lax", SESSION_COOKIE_SECURE=os.getenv("COOKIE_SECURE", "0") == "1", PERMANENT_SESSION_LIFETIME=60 * 60 * 24 * 30)


def _use_sqlite_if_postgres_down():
    """If DATABASE_URL points to PostgreSQL but it is not reachable (or login fails), fall back to local SQLite."""
    uri = app.config["SQLALCHEMY_DATABASE_URI"]
    if not uri.startswith("postgresql"):
        return
    try:
        from sqlalchemy import create_engine
        engine = create_engine(uri, connect_args={"connect_timeout": 3})
        with engine.connect():
            pass
        engine.dispose()
    except Exception as e:
        print(f"PostgreSQL not usable ({type(e).__name__}). Using SQLite instead: ariva.db")
        app.config["SQLALCHEMY_DATABASE_URI"] = "sqlite:///" + os.path.join(BASE_DIR, "ariva.db")


_use_sqlite_if_postgres_down()
db.init_app(app)
with app.app_context():
    db.create_all()
    # Backward-compatible schema upgrade for existing SQLite/PostgreSQL databases.
    columns = {c["name"] for c in inspect(db.engine).get_columns("user")}
    with db.engine.begin() as conn:
        if "email" not in columns:
            conn.execute(text('ALTER TABLE \"user\" ADD COLUMN email VARCHAR(255)'))
        if "password_hash" not in columns:
            conn.execute(text('ALTER TABLE \"user\" ADD COLUMN password_hash VARCHAR(255)'))
    # Unique email index; existing anonymous users keep a NULL email.
    try:
        with db.engine.begin() as conn:
            conn.execute(text('CREATE UNIQUE INDEX IF NOT EXISTS uq_user_email ON "user" (email)'))
    except Exception as exc:
        print(f"Could not create email index: {type(exc).__name__}")


def _user(uid):
    return db.session.get(User, uid)


@app.get("/login")
def login():
    if session.get("user_id"):
        return redirect(url_for("index"))
    return render_template("auth.html", mode="login", error=request.args.get("error"))


@app.post("/login")
def login_submit():
    email = (request.form.get("email") or "").strip().lower()
    password = request.form.get("password") or ""
    user = User.query.filter(db.func.lower(User.email) == email).first() if email else None
    if not user or not user.password_hash or not check_password_hash(user.password_hash, password):
        return render_template("auth.html", mode="login", error="Invalid email or password. Please try again."), 401
    session.clear()
    session["user_id"] = user.id
    session.permanent = request.form.get("remember") == "1"
    return redirect(url_for("index"))


@app.get("/register")
def register():
    if session.get("user_id"):
        return redirect(url_for("index"))
    return render_template("auth.html", mode="register", error=None)


@app.post("/register")
def register_submit():
    name = (request.form.get("name") or "").strip()
    email = (request.form.get("email") or "").strip().lower()
    password = request.form.get("password") or ""
    confirm = request.form.get("confirm_password") or ""
    error = None
    if not name or len(name) > 120:
        error = "Please enter your name."
    elif not email or len(email) > 255 or "@" not in email:
        error = "Please enter a valid email address."
    elif len(password) < 8:
        error = "Password must contain at least 8 characters."
    elif password != confirm:
        error = "Passwords do not match."
    elif User.query.filter(db.func.lower(User.email) == email).first():
        error = "An account with this email already exists. Please sign in."
    if error:
        return render_template("auth.html", mode="register", error=error), 400
    user = User(name=name, email=email, password_hash=generate_password_hash(password))
    db.session.add(user)
    db.session.commit()
    storage.save(user.id, user_id=user.id, name=name)
    session.clear()
    session["user_id"] = user.id
    session.permanent = True
    return redirect(url_for("index"))


@app.post("/logout")
def logout():
    session.clear()
    return redirect(url_for("login"))


@app.get("/")
def index():
    if not session.get("user_id"):
        return redirect(url_for("login"))
    return render_template("index.html")


@app.get("/api/careers")
def careers():
    """Read-only list of career tracks from the knowledge base (used by the dashboard, Courses and Resources views)."""
    return jsonify([{k: c[k] for k in ("id", "title", "summary", "skills", "roadmap", "resources")} for c in storage.read_json("knowledge/careers.json")])


@app.post("/api/session")
def create_session():
    uid = session.get("user_id")
    u = _user(uid) if uid else None
    if not u:
        return jsonify({"error": "Please sign in first."}), 401
    return jsonify({"user_id": u.id, "name": u.name})


@app.get("/api/auth/me")
def auth_me():
    u = _user(session.get("user_id"))
    if not u:
        return jsonify({"authenticated": False}), 401
    return jsonify({"authenticated": True, "user_id": u.id, "name": u.name})


@app.get("/api/assessment/questions")
def questions():
    return jsonify(assessment.get_questions())


@app.post("/api/assessment/submit")
def submit_assessment():
    d = request.json or {}
    u = _user(d.get("user_id"))
    if not u or u.id != session.get("user_id"):
        return jsonify({"error": "Unknown user. Start a new session."}), 404
    answers = d.get("answers", {})
    result = assessment.evaluate(u.name, answers)
    u.profile = answers
    db.session.add(Assessment(user_id=u.id, answers=answers, result=result))
    db.session.commit()
    storage.save(u.id, profile=answers, assessment=result)
    return jsonify(result)


@app.post("/api/roadmap")
def make_roadmap():
    u = _user((request.json or {}).get("user_id"))
    if not u or u.id != session.get("user_id") or not u.profile:
        return jsonify({"error": "Complete the career assessment first."}), 400
    result = roadmap.build(u.name, u.profile)
    storage.save(u.id, roadmap=result)
    return jsonify(result)


@app.get("/api/govt")
def govt_jobs():
    u = _user(request.args.get("user_id", ""))
    if not u or u.id != session.get("user_id"):
        return jsonify({"error": "Please sign in first."}), 401
    p = (u.profile if u else {}) or {}
    tags = (p.get("skills") or []) + (p.get("interests") or []) + (p.get("strengths") or [])
    return jsonify(govt.recommend(request.args.get("education") or p.get("education", "ug"), tags, request.args.get("q")))


@app.post("/api/chat")
def chat():
    d = request.json or {}
    u = _user(d.get("user_id"))
    msg = (d.get("message") or "").strip()
    if not u or u.id != session.get("user_id") or not msg:
        return jsonify({"error": "Missing user or message"}), 400
    ctx = rag.search(msg, k=4)
    history = Message.query.filter_by(user_id=u.id).order_by(Message.id.desc()).limit(6).all()[::-1]
    convo = "\n".join(f"{m.role}: {m.content}" for m in history)
    prompt = (f"User profile (JSON): {u.profile}\nRecent chat:\n{convo}\n\nKnowledge:\n"
              + "\n---\n".join(c["text"] for c in ctx) + f"\n\nQuestion: {msg}\n"
              "Answer in under 160 words using the knowledge. Mention official websites when relevant. "
              "If you are unsure about dates or age limits, tell the user to check the official notification.")
    reply = llm.generate("You are Ariva AI, a trustworthy career guide for Indian UG/PG students and career-gap learners.", prompt)
    if not reply:
        reply = ("Here is what I found:\n\n" + "\n\n".join(f"- {c['title']}: {c['text'][:260]}..." for c in ctx[:3])
                 if ctx else "I could not find that yet. Try asking about a career, a skill, or a government exam.")
    db.session.add_all([Message(user_id=u.id, role="user", content=msg), Message(user_id=u.id, role="assistant", content=reply)])
    db.session.commit()
    return jsonify({"reply": reply, "sources": [c["title"] for c in ctx]})


@app.get("/api/profile/<uid>")
def profile(uid):
    if uid != session.get("user_id"):
        return jsonify({"error": "Please sign in first."}), 401
    data = storage.load(uid)
    u = _user(uid)
    if u:
        data.update({"user_id": u.id, "name": u.name, "profile": u.profile or {}})
    return jsonify(data)


if __name__ == "__main__":
    app.run(debug=True, port=5000)
