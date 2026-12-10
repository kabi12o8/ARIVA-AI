"""Human-readable JSON copy of every user's details: data/users/<id>.json"""
import json, os
from config import Config


def _path(uid):
    os.makedirs(Config.USERS_DIR, exist_ok=True)
    return os.path.join(Config.USERS_DIR, f"{uid}.json")


def load(uid):
    try:
        with open(_path(uid), encoding="utf-8") as f:
            return json.load(f)
    except FileNotFoundError:
        return {}


def save(uid, **fields):
    data = load(uid)
    data.update(fields)
    with open(_path(uid), "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)
    return data


def read_json(name):
    with open(os.path.join(Config.DATA_DIR, name), encoding="utf-8") as f:
        return json.load(f)
