import re
from datetime import date
from utils.state_codes import STATES
from utils.company_types import TYPES

def validate_cin(cin: str) -> dict:
    errors, warnings = [], []
    if len(cin) != 21:
        return {"errors": [f"CIN must be 21 characters; got {len(cin)}."], "warnings": [], "details": {}}
    listing, industry, state, year, kind, number = (
        cin[0], cin[1:6], cin[6:8], cin[8:12], cin[12:15], cin[15:])
    for ok, message in (
        (listing in ("L", "U"), "Position 1 must be L or U."),
        (re.fullmatch(r"[0-9]{5}", industry), "Positions 2-6 (industry code) must be digits."),
        (re.fullmatch(r"[A-Z]{2}", state), "Positions 7-8 (state code) must be letters."),
        (re.fullmatch(r"[0-9]{4}", year) and 1850 <= int(year) <= date.today().year,
         f"Positions 9-12 (year) must be between 1850 and {date.today().year}."),
        (re.fullmatch(r"[A-Z]{3}", kind), "Positions 13-15 (classification) must be letters."),
        (re.fullmatch(r"[0-9]{6}", number), "Positions 16-21 (registration number) must be digits."),
    ):
        if not ok:
            errors.append(message)
    if errors:
        return {"errors": errors, "warnings": [], "details": {}}
    if state not in STATES:
        warnings.append(f"State code {state} is not in the supported list.")
    if kind not in TYPES:
        warnings.append(f"Classification {kind} is not in the supported list.")
    return {"errors": [], "warnings": warnings, "details": {
        "listing_status": "Listed" if listing == "L" else "Unlisted", "industry_code": industry,
        "state_code": state, "state": STATES.get(state), "incorporation_year": int(year),
        "classification_code": kind, "classification": TYPES.get(kind), "registration_number": number}}
