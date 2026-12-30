import os
VERSION = "1.0.0"
MAX_ITEMS = 500
MAX_ITEM_LENGTH = 100
MAX_BODY = 64 * 1024
ORIGINS = os.getenv("ALLOWED_ORIGINS", "http://localhost:5173").split(",")
