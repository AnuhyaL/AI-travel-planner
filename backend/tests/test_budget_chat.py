"""Phase 7: budget planner and trip assistant chat."""

import pytest

from app.services import claude_service
from tests.fakes import FakeClaude, itinerary
from tests.conftest import soon_trip


@pytest.fixture
def trip(client, alex):
    response = client.post("/api/trips", json=soon_trip(budget=2000), headers=alex)
    return response.json()


def add_expense(client, headers, trip, category, amount, day=None):
    body = {"category": category, "amount": amount, "description": "Thing", "spentOn": day or trip["startDate"]}
    assert client.post(f"/api/trips/{trip['id']}/expenses", json=body, headers=headers).status_code == 201


def test_budget_without_plan(client, alex, trip):
    add_expense(client, alex, trip, "food", 50)
    data = client.get(f"/api/trips/{trip['id']}/budget", headers=alex).json()
    assert data["budget"] == 2000
    assert data["estimated"] is None
    assert data["actual"]["byCategory"]["food"] == 50
    assert data["remaining"] == 1950
    assert data["percentUsed"] == 2.5
    assert data["days"] == 4 and data["nights"] == 3
    assert data["actual"]["byDay"][0]["amount"] == 50
    assert data["daysLeft"] == 4 and data["dailyAllowance"] == 487.5


def test_budget_with_claude_estimate_and_alerts(client, alex, trip):
    claude_service.set_client(FakeClaude(structured=itinerary(4)))
    client.post(f"/api/trips/{trip['id']}/itinerary/generate", json={}, headers=alex)
    add_expense(client, alex, trip, "transport", 500)
    data = client.get(f"/api/trips/{trip['id']}/budget", headers=alex).json()
    assert data["estimated"]["source"] == "claude"
    assert data["estimated"]["total"] == 2450
    assert data["itineraryCosts"]["food"] == 4 * 140
    alerts = " ".join(data["alerts"])
    assert "above your budget" in alerts
    assert "Transport spending" in alerts


def test_budget_is_private(client, sam, trip):
    assert client.get(f"/api/trips/{trip['id']}/budget", headers=sam).status_code == 404


def test_chat_round_trip(client, alex, trip):
    fake = FakeClaude(chat_text="Try Nishiki Market for lunch.")
    claude_service.set_client(fake)
    response = client.post(f"/api/trips/{trip['id']}/chat", json={"message": "Where should we eat?"}, headers=alex)
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["userMessage"]["content"] == "Where should we eat?"
    assert body["reply"]["role"] == "assistant"
    assert body["reply"]["content"] == "Try Nishiki Market for lunch."

    client.post(f"/api/trips/{trip['id']}/chat", json={"message": "And dinner?"}, headers=alex)
    history = client.get(f"/api/trips/{trip['id']}/chat", headers=alex).json()
    assert [m["role"] for m in history] == ["user", "assistant", "user", "assistant"]
    assert history[2]["content"] == "And dinner?"

    second = fake.requests[1]
    assert [m["role"] for m in second["messages"]] == ["user", "assistant", "user"]
    assert second["output_config"] == {"effort": "low"}
    assert second["fallbacks"] == "default"
    trip_data = second["system"][1]["text"]
    assert "Kyoto, Japan" in trip_data and '"total": 2000.0' in trip_data
    assert "Never invent opening hours" in second["system"][0]["text"]


def test_failed_reply_saves_nothing(client, alex, trip):
    response = client.post(f"/api/trips/{trip['id']}/chat", json={"message": "Hello"}, headers=alex)
    assert response.status_code == 503
    assert client.get(f"/api/trips/{trip['id']}/chat", headers=alex).json() == []


def test_chat_validation_privacy_and_clear(client, alex, sam, trip):
    claude_service.set_client(FakeClaude())
    assert client.post(f"/api/trips/{trip['id']}/chat", json={"message": ""}, headers=alex).status_code == 422
    assert client.post(f"/api/trips/{trip['id']}/chat", json={"message": "x" * 2001}, headers=alex).status_code == 422
    assert client.post(f"/api/trips/{trip['id']}/chat", json={"message": "hi"}, headers=sam).status_code == 404
    client.post(f"/api/trips/{trip['id']}/chat", json={"message": "hi"}, headers=alex)
    assert client.delete(f"/api/trips/{trip['id']}/chat", headers=alex).status_code == 204
    assert client.get(f"/api/trips/{trip['id']}/chat", headers=alex).json() == []
