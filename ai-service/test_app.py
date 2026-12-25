from fastapi.testclient import TestClient
from app import app

client = TestClient(app)
URL = "/internal/v1/patterns/cluster"
DAY = {"pain": 3, "bloating": 2, "sleep_hours": 7}


def test_health():
    assert client.get("/internal/health").json()["status"] == "ok"


def test_requires_sufficient_data():
    response = client.post(URL, json={"days": [DAY]})
    assert response.json()["status"] == "insufficient_data"


def test_rejects_invalid_pain():
    response = client.post(URL, json={"days": [{**DAY, "pain": 11}]})
    assert response.status_code == 422


def test_clustering_is_repeatable():
    days = [{"pain": i % 10, "bloating": (i * 3) % 10, "sleep_hours": 6 + i % 3}
            for i in range(21)]
    first = client.post(URL, json={"days": days}).json()
    second = client.post(URL, json={"days": days}).json()
    assert first["status"] == "complete"
    assert first["labels"] == second["labels"]
