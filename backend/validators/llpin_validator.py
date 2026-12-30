import re

def validate_llpin(value: str):
    """Return the canonical AAA-1234 form, or None. The hyphen is optional on input."""
    match = re.fullmatch(r"([A-Z]{3})-?([0-9]{4})", value)
    return f"{match[1]}-{match[2]}" if match else None
