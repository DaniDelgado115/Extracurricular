from copy import deepcopy
from fastapi.testclient import TestClient
from src.app import app, activities
import pytest

ORIGINAL_ACTIVITIES = deepcopy(activities)
client = TestClient(app)


@pytest.fixture(autouse=True)
def reset_activities():
    # Restore the activities mapping before and after each test to keep tests isolated
    activities.clear()
    activities.update(deepcopy(ORIGINAL_ACTIVITIES))
    yield
    activities.clear()
    activities.update(deepcopy(ORIGINAL_ACTIVITIES))


def test_root_redirect():
    resp = client.get("/")
    assert resp.status_code == 200
    # TestClient follows redirects; ensure final URL is the static index
    assert str(resp.url).endswith("/static/index.html")
    assert "<" in resp.text  # basic check that HTML was returned


def test_get_activities():
    resp = client.get("/activities")
    assert resp.status_code == 200
    data = resp.json()
    assert isinstance(data, dict)
    assert "Chess Club" in data


def test_signup_and_duplicate():
    resp = client.post("/activities/Chess Club/signup", params={"email": "new@mergington.edu"})
    assert resp.status_code == 200
    assert "Signed up new@mergington.edu for Chess Club" in resp.json()["message"]

    # Duplicate signup should return 400
    resp2 = client.post("/activities/Chess Club/signup", params={"email": "new@mergington.edu"})
    assert resp2.status_code == 400


def test_signup_nonexistent_activity():
    resp = client.post("/activities/Nonexistent/signup", params={"email": "noone@mergington.edu"})
    assert resp.status_code == 404


def test_remove_participant_and_missing():
    # Add a participant then remove them
    resp = client.post("/activities/Chess Club/signup", params={"email": "toremove@mergington.edu"})
    assert resp.status_code == 200

    resp2 = client.delete("/activities/Chess Club/participants", params={"email": "toremove@mergington.edu"})
    assert resp2.status_code == 200

    # Removing again should return 404
    resp3 = client.delete("/activities/Chess Club/participants", params={"email": "toremove@mergington.edu"})
    assert resp3.status_code == 404


def test_remove_from_nonexistent_activity():
    resp = client.delete("/activities/Nope/participants", params={"email": "a@b.c"})
    assert resp.status_code == 404
