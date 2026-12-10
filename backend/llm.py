"""LLM wrapper. Uses Anthropic when a key exists; otherwise returns None so callers use rule-based text."""
from config import Config

_client = None


def available():
    return bool(Config.ANTHROPIC_API_KEY)


def generate(system, prompt, max_tokens=900):
    global _client
    if not available():
        return None
    try:
        if _client is None:
            import anthropic
            _client = anthropic.Anthropic(api_key=Config.ANTHROPIC_API_KEY)
        r = _client.messages.create(
            model=Config.ANTHROPIC_MODEL, max_tokens=max_tokens, system=system,
            messages=[{"role": "user", "content": prompt}])
        return "".join(b.text for b in r.content if b.type == "text")
    except Exception as e:  # network / quota problems must not crash the app
        print("LLM error:", e)
        return None
