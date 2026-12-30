from flask import Blueprint, abort, jsonify, request
from config import MAX_ITEMS, MAX_ITEM_LENGTH
from validators.bulk_validator import validate_bulk, validate_one
validation = Blueprint("validation", __name__)

def body():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        abort(400, "Send a JSON object with Content-Type application/json.")
    return data

def check(item):
    if not isinstance(item, str) or not item.strip() or len(item) > MAX_ITEM_LENGTH:
        abort(400, f"Each identifier must be a non-empty string of at most {MAX_ITEM_LENGTH} characters.")

@validation.post("/api/validate")
def bulk():
    items = body().get("identifiers")
    if not isinstance(items, list) or not items:
        abort(400, "'identifiers' must be a non-empty array.")
    if len(items) > MAX_ITEMS:
        abort(413, f"Send at most {MAX_ITEMS} identifiers per request.")
    for item in items:
        check(item)
    return jsonify(validate_bulk(items))

@validation.post("/api/validate-single")
def single():
    item = body().get("identifier")
    check(item)
    return jsonify(validate_one(item))
