from flask import Blueprint, jsonify
from config import VERSION
health = Blueprint("health", __name__)

@health.get("/api/health")
def check():
    return jsonify(status="ok", version=VERSION)
