import pytest
from app import app
from validators.bulk_validator import validate_one, validate_bulk
GOOD = "L17110MH1973PLC019786"
client = app.test_client()

def test_cin():
    r = validate_one("  " + GOOD.lower() + " ")
    assert r["valid"] and r["details"]["state"] == "Maharashtra" and r["details"]["incorporation_year"] == 1973

@pytest.mark.parametrize("value", [GOOD[:-1], "X" + GOOD[1:], "L17A10" + GOOD[6:],
    GOOD.replace("1973", "2999"), GOOD.replace("1973", "19X3"), "AA-1234", "AAAA123", "INVALID123"])
def test_invalid(value):
    assert not validate_one(value)["valid"]

@pytest.mark.parametrize("value", [GOOD.replace("MH", "ZZ"), GOOD.replace("PLC", "ABC")])
def test_unknown_code(value):
    r = validate_one(value)
    assert r["valid"] and r["status"] == "unknown_code"

@pytest.mark.parametrize("value", ["AAA-1234", "aaa1234", " AAA - 1234 "])
def test_llpin(value):
    r = validate_one(value)
    assert r["normalised"] == "AAA-1234" and r["details"] == {}

def test_bulk_duplicates():
    r = validate_bulk(["AAA-1234", "aaa1234", GOOD, "bad"])
    assert (r["total"], r["valid"], r["llps"], r["companies"]) == (4, 3, 2, 1)
    assert r["results"][1]["duplicate"]

def test_api():
    assert client.get("/api/health").status_code == 200
    assert client.post("/api/validate", json={"identifiers": [GOOD]}).json["valid"] == 1
    assert client.post("/api/validate-single", json={"identifier": "AAA-1234"}).json["valid"]
    for bad in ({}, {"identifiers": []}, {"identifiers": [5]}):
        assert client.post("/api/validate", json=bad).status_code == 400
    assert client.post("/api/validate", data="x").status_code == 400
    assert client.post("/api/validate", json={"identifiers": ["a"] * 501}).status_code == 413
    assert client.post("/api/validate", json={"identifiers": ["a" * 70000]}).status_code == 413
