"""RAG: embeds knowledge chunks into Qdrant and retrieves the best ones for a query.
Falls back to simple keyword scoring if Qdrant / fastembed is not running."""
import re
from config import Config
from backend.storage import read_json

_embedder = None
_qdrant = None
DIM = 384  # BAAI/bge-small-en-v1.5


def build_chunks():
    chunks = []
    for c in read_json("knowledge/careers.json"):
        text = (f"Career: {c['title']}. {c['summary']} Skills: {', '.join(c['skills'])}. "
                f"Roadmap: {' | '.join(s['title'] + ' - ' + s['detail'] for s in c['roadmap'])}")
        chunks.append({"text": text, "type": "career", "title": c["title"]})
    for e in read_json("knowledge/govt_exams.json"):
        text = (f"Government exam: {e['name']} ({e['body']}). Roles: {', '.join(e['roles'])}. "
                f"Eligibility: {e['eligibility']}. Stages: {e['stages']}. Tips: {' '.join(e['tips'])} "
                f"Official site: {e['website']}")
        chunks.append({"text": text, "type": "govt", "title": e["name"]})
    return chunks


def _embed(texts):
    global _embedder
    if _embedder is None:
        from fastembed import TextEmbedding
        _embedder = TextEmbedding("BAAI/bge-small-en-v1.5")
    return [list(map(float, v)) for v in _embedder.embed(texts)]


def _client():
    global _qdrant
    if _qdrant is None:
        from qdrant_client import QdrantClient
        _qdrant = QdrantClient(url=Config.QDRANT_URL, timeout=5)
    return _qdrant


def ingest():
    from qdrant_client.models import Distance, VectorParams, PointStruct
    chunks = build_chunks()
    vectors = _embed([c["text"] for c in chunks])
    c = _client()
    if c.collection_exists(Config.QDRANT_COLLECTION):
        c.delete_collection(Config.QDRANT_COLLECTION)
    c.create_collection(Config.QDRANT_COLLECTION,
                        vectors_config=VectorParams(size=DIM, distance=Distance.COSINE))
    c.upsert(Config.QDRANT_COLLECTION,
             points=[PointStruct(id=i, vector=v, payload=ch) for i, (v, ch) in enumerate(zip(vectors, chunks))])
    return len(chunks)


def _keyword_search(query, k):
    stop = {"how", "to", "the", "a", "an", "for", "of", "and", "in", "what", "is", "do", "i", "my", "can", "me", "on"}
    words = set(re.findall(r"[a-z0-9+#]+", query.lower())) - stop
    scored = []
    for ch in build_chunks():
        score = len(words & set(re.findall(r"[a-z0-9+#]+", ch["text"].lower())))
        score += 3 * len(words & set(re.findall(r"[a-z0-9+#]+", ch["title"].lower())))
        scored.append((score, ch))
    scored.sort(key=lambda x: -x[0])
    return [ch for s, ch in scored[:k] if s > 0]


def search(query, k=4):
    try:
        vec = _embed([query])[0]
        hits = _client().query_points(Config.QDRANT_COLLECTION, query=vec, limit=k).points
        return [h.payload for h in hits]
    except Exception as e:
        print("RAG fallback (keyword search):", type(e).__name__)
        return _keyword_search(query, k)
