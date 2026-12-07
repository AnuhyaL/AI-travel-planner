"""Runs the real Anthropic SDK against a mocked HTTP layer.

This proves the request TripWise builds is accepted by the SDK (streaming,
structured output, effort, server-side fallbacks) and that the reply is parsed
and validated, without a key or network.
"""

import json

import anthropic
import httpx2

from app.schemas.itinerary import AIDayPlan
from app.services import claude_service
from tests.fakes import day_plan


def sse(events: list[dict]) -> bytes:
    return "".join(f"event: {e['type']}\ndata: {json.dumps(e)}\n\n" for e in events).encode()


def streamed_text(text: str, stop_reason: str = "end_turn") -> bytes:
    return sse(
        [
            {"type": "message_start", "message": {"id": "msg_1", "type": "message", "role": "assistant",
             "model": "claude-opus-5-5", "content": [], "stop_reason": None, "stop_sequence": None,
             "usage": {"input_tokens": 10, "output_tokens": 1}}},
            {"type": "content_block_start", "index": 0, "content_block": {"type": "text", "text": ""}},
            {"type": "content_block_delta", "index": 0, "delta": {"type": "text_delta", "text": text[:40]}},
            {"type": "content_block_delta", "index": 0, "delta": {"type": "text_delta", "text": text[40:]}},
            {"type": "content_block_stop", "index": 0},
            {"type": "message_delta", "delta": {"stop_reason": stop_reason, "stop_sequence": None},
             "usage": {"output_tokens": 50}},
            {"type": "message_stop"},
        ]
    )


def make_client(handler) -> anthropic.Anthropic:
    return anthropic.Anthropic(
        api_key="sk-test", max_retries=0, http_client=httpx2.Client(transport=httpx2.MockTransport(handler))
    )


def test_structured_generation_through_real_sdk():
    seen = {}

    def handler(request: httpx2.Request) -> httpx2.Response:
        seen["url"] = str(request.url)
        seen["headers"] = dict(request.headers)
        seen["body"] = json.loads(request.content)
        return httpx2.Response(200, headers={"content-type": "text/event-stream"},
                               content=streamed_text(day_plan().model_dump_json()))

    claude_service.set_client(make_client(handler))
    result = claude_service.generate_structured("system rules", "plan day 1", AIDayPlan)

    assert isinstance(result, AIDayPlan)
    assert result.activities[0].place_ref == "P1"
    body = seen["body"]
    assert seen["url"].endswith("/v1/messages?beta=true") or "/v1/messages" in seen["url"]
    assert body["stream"] is True
    assert body["model"] == "claude-opus-5-5"
    assert body["fallbacks"] == "default"
    assert body["output_config"]["effort"] == "medium"
    assert body["output_config"]["format"]["type"] == "json_schema"
    assert "server-side-fallback-2026-07-01" in seen["headers"].get("anthropic-beta", "")
    assert "temperature" not in body and "thinking" not in body


def test_chat_through_real_sdk():
    def handler(request: httpx2.Request) -> httpx2.Response:
        body = json.loads(request.content)
        assert body["cache_control"] == {"type": "ephemeral"}
        assert body["output_config"] == {"effort": "low"}
        return httpx2.Response(200, json={
            "id": "msg_2", "type": "message", "role": "assistant", "model": "claude-opus-5-5",
            "content": [{"type": "text", "text": "Take the bus."}], "stop_reason": "end_turn",
            "stop_sequence": None, "usage": {"input_tokens": 5, "output_tokens": 3},
        })

    claude_service.set_client(make_client(handler))
    assert claude_service.chat("rules", [{"role": "user", "content": "How do I get there?"}]) == "Take the bus."


def test_invalid_json_from_claude_is_rejected():
    def handler(request: httpx2.Request) -> httpx2.Response:
        return httpx2.Response(200, headers={"content-type": "text/event-stream"},
                               content=streamed_text('{"summary": "x", "activities": "not a list"}'))

    claude_service.set_client(make_client(handler))
    try:
        claude_service.generate_structured("s", "p", AIDayPlan)
    except Exception as exc:  # noqa: BLE001
        assert getattr(exc, "status_code", None) == 502
    else:
        raise AssertionError("invalid output was accepted")
