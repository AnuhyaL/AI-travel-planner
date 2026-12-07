"""Shared HTTP client for external APIs (Google, Open-Meteo) plus a small TTL cache.

One client means connections are reused. Tests replace the transport with
httpx.MockTransport through set_http_client().
"""

import threading
import time
from collections import OrderedDict
from typing import Any

import httpx

from app.core.config import get_settings

_client: httpx.Client | None = None
_client_lock = threading.Lock()


def http_client() -> httpx.Client:
    global _client
    with _client_lock:
        if _client is None:
            settings = get_settings()
            _client = httpx.Client(
                timeout=httpx.Timeout(settings.http_timeout_seconds, connect=5.0),
                headers={"User-Agent": f"{settings.app_name}/{settings.app_version}"},
            )
        return _client


def set_http_client(client: httpx.Client | None) -> None:
    """Swap the client (tests use a MockTransport). None resets to the default."""
    global _client
    with _client_lock:
        _client = client


class TTLCache:
    """A tiny thread-safe cache: keeps up to max_items for ttl_seconds each."""

    def __init__(self, ttl_seconds: float, max_items: int = 512) -> None:
        self.ttl = ttl_seconds
        self.max_items = max_items
        self._data: OrderedDict[Any, tuple[float, Any]] = OrderedDict()
        self._lock = threading.Lock()

    def get(self, key: Any) -> Any | None:
        with self._lock:
            item = self._data.get(key)
            if item is None:
                return None
            stored_at, value = item
            if time.monotonic() - stored_at > self.ttl:
                del self._data[key]
                return None
            self._data.move_to_end(key)
            return value

    def set(self, key: Any, value: Any) -> None:
        with self._lock:
            self._data[key] = (time.monotonic(), value)
            self._data.move_to_end(key)
            while len(self._data) > self.max_items:
                self._data.popitem(last=False)

    def clear(self) -> None:
        with self._lock:
            self._data.clear()
