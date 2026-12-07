"""Per-user rate limits for the expensive endpoints (Claude, Google).

A sliding one-hour window kept in memory. This is enough for a single server
process. If you run several processes or servers, move the counters to a
shared store such as Redis so every process sees the same numbers.
"""

import threading
import time
from collections import defaultdict, deque

from fastapi import status

from app.core.errors import AppError

WINDOW_SECONDS = 3600

_lock = threading.Lock()
_hits: dict[tuple[str, str], deque[float]] = defaultdict(deque)


def check_rate_limit(user_id: object, bucket: str, limit: int, window: int = WINDOW_SECONDS) -> None:
    """Records one request, or raises 429 if the user is over the limit."""
    if limit <= 0:
        return
    now = time.monotonic()
    key = (str(user_id), bucket)
    with _lock:
        hits = _hits[key]
        while hits and now - hits[0] >= window:
            hits.popleft()
        if len(hits) >= limit:
            retry_after = int(window - (now - hits[0])) + 1
            minutes = max(1, round(retry_after / 60))
            raise AppError(
                f"You've reached the limit for this action. Try again in about {minutes} minute"
                f"{'' if minutes == 1 else 's'}.",
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                details={"retryAfterSeconds": retry_after},
            )
        hits.append(now)


def reset_rate_limits() -> None:
    """Used by tests."""
    with _lock:
        _hits.clear()
