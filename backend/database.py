"""PostgreSQL models (SQLite fallback). Profile/answers/results are stored as JSON."""
import uuid
from datetime import datetime
from flask_sqlalchemy import SQLAlchemy
from sqlalchemy import JSON

db = SQLAlchemy()


def _id():
    return uuid.uuid4().hex


class User(db.Model):
    id = db.Column(db.String(32), primary_key=True, default=_id)
    name = db.Column(db.String(120), default="Friend")
    email = db.Column(db.String(255), unique=True, nullable=True, index=True)
    password_hash = db.Column(db.String(255), nullable=True)
    profile = db.Column(JSON, default=dict)      # education, skills, strengths ...
    created_at = db.Column(db.DateTime, default=datetime.utcnow)


class Message(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.String(32), db.ForeignKey("user.id"), index=True)
    role = db.Column(db.String(12))              # user | assistant
    content = db.Column(db.Text)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)


class Assessment(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.String(32), db.ForeignKey("user.id"), index=True)
    answers = db.Column(JSON)
    result = db.Column(JSON)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
