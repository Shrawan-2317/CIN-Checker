from .cin_validator import validate_cin
from .llpin_validator import validate_llpin

def validate_one(original: str) -> dict:
    value = "".join(original.split()).upper()
    base = {"input": original, "normalised": value, "entity_type": None,
            "errors": [], "warnings": [], "details": {}}
    llpin = validate_llpin(value)
    if llpin:
        base.update(normalised=llpin, entity_type="LLP")
    elif len(value) >= 15 and value[0] in "LU" or len(value) == 21:
        base.update(validate_cin(value))
        if not base["errors"]:
            base["entity_type"] = "Company"
    else:
        base["errors"] = ["Not a CIN (21 characters) or LLPIN (3 letters, 4 digits, e.g. AAA-1234)."]
    base["valid"] = not base["errors"]
    base["status"] = "invalid" if base["errors"] else "unknown_code" if base["warnings"] else "decoded"
    return base

def validate_bulk(identifiers: list) -> dict:
    results = [validate_one(i) for i in identifiers]
    seen = set()
    for r in results:
        r["duplicate"] = r["normalised"] in seen
        seen.add(r["normalised"])
    valid = sum(r["valid"] for r in results)
    return {"total": len(results), "valid": valid, "invalid": len(results) - valid,
            "companies": sum(r["entity_type"] == "Company" for r in results),
            "llps": sum(r["entity_type"] == "LLP" for r in results), "results": results}
