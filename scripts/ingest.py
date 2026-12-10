"""Run once (and after editing data/knowledge/*.json):  python -m scripts.ingest"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from backend import rag

if __name__ == "__main__":
    print(f"Indexed {rag.ingest()} chunks into Qdrant.")
