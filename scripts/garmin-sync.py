"""Garmin Connect -> dashboard sync bridge.

Two modes:

  py scripts/garmin-sync.py --login
      Interactive first-time authentication. Prompts for email/password (and
      MFA code if the account requires it), then caches OAuth tokens at
      ~/.garminconnect/. Only needed once (or again if tokens are revoked).

  py scripts/garmin-sync.py [--days N] [--activities M]
      Non-interactive sync. Loads cached tokens, pulls the last N days of
      health metrics and the most recent M activities, and prints ONE JSON
      document to stdout for the Node job to consume:
        {"days": [...], "activities": [...], "errors": [...]}
      All diagnostics go to stderr so stdout stays machine-readable.
"""

import argparse
import json
import sys
from datetime import date, timedelta
from getpass import getpass
from pathlib import Path

TOKEN_DIR = str(Path.home() / ".garminconnect")


def log(msg: str) -> None:
    print(msg, file=sys.stderr)


def err(msg: str) -> None:
    print(f"ERROR: {msg}", file=sys.stderr)


def get_client():
    try:
        from garminconnect import Garmin
    except ImportError:
        err("garminconnect not installed — run: py -m pip install garminconnect curl_cffi")
        sys.exit(2)
    return Garmin


def login() -> None:
    Garmin = get_client()
    email = input("Garmin email: ").strip()
    password = getpass("Garmin password: ")
    client = Garmin(email, password, prompt_mfa=lambda: input("MFA code: "))
    client.login(TOKEN_DIR)
    log(f"Login OK — tokens cached in {TOKEN_DIR}")


def safe(call, errors, label):
    """Run one API call; collect failures instead of aborting the whole sync."""
    try:
        return call()
    except Exception as e:  # noqa: BLE001 — partial data beats no data
        errors.append(f"{label}: {type(e).__name__}: {e}")
        return None


def dig(obj, *keys):
    """First non-None value found at any of the given dotted paths."""
    for path in keys:
        cur = obj
        for k in path.split("."):
            if not isinstance(cur, dict):
                cur = None
                break
            cur = cur.get(k)
        if cur is not None:
            return cur
    return None


def ms_to_iso(v):
    """Garmin returns some timestamps as epoch-ms ints; normalize to ISO strings."""
    if isinstance(v, (int, float)):
        from datetime import datetime, timezone
        return datetime.fromtimestamp(v / 1000, tz=timezone.utc).isoformat()
    return v


def fetch_day(client, cdate: str, errors) -> dict:
    day: dict = {"date": cdate}

    hr = safe(lambda: client.get_heart_rates(cdate), errors, f"{cdate} heart_rates")
    if hr:
        day["restingHr"] = dig(hr, "restingHeartRate")
        day["maxHr"] = dig(hr, "maxHeartRate")
        day["minHr"] = dig(hr, "minHeartRate")

    sleep = safe(lambda: client.get_sleep_data(cdate), errors, f"{cdate} sleep")
    if sleep:
        dto = sleep.get("dailySleepDTO") or {}
        day["sleepSeconds"] = dig(dto, "sleepTimeSeconds")
        day["deepSleepSeconds"] = dig(dto, "deepSleepSeconds")
        day["lightSleepSeconds"] = dig(dto, "lightSleepSeconds")
        day["remSleepSeconds"] = dig(dto, "remSleepSeconds")
        day["awakeSleepSeconds"] = dig(dto, "awakeSleepSeconds")
        day["sleepStart"] = ms_to_iso(dig(dto, "sleepStartTimestampLocal"))
        day["sleepEnd"] = ms_to_iso(dig(dto, "sleepEndTimestampLocal"))

    # sleep scores live in a separate endpoint and aren't produced by all devices
    scores = safe(lambda: client.get_sleep_scores_daily(cdate, cdate), errors, f"{cdate} sleep_scores")
    if isinstance(scores, list) and scores and isinstance(scores[0], dict):
        day["sleepScore"] = dig(scores[0], "overallScore.value", "sleepScore", "score", "overall.value", "value")

    stress = safe(lambda: client.get_stress_data(cdate), errors, f"{cdate} stress")
    if stress:
        day["stressAvg"] = dig(stress, "avgStressLevel", "overallStressLevel")
        day["stressMax"] = dig(stress, "maxStressLevel")

    bb = safe(lambda: client.get_body_battery(cdate), errors, f"{cdate} body_battery")
    if bb:
        # each entry carries a [timestamp, level] values array; high/low are the
        # day's peak/trough levels — NOT the charged/drained delta fields
        entry = bb[0] if isinstance(bb, list) and bb else bb
        if isinstance(entry, dict):
            vals = entry.get("bodyBatteryValuesArray") or []
            levels = [p[1] for p in vals if isinstance(p, list) and len(p) > 1 and isinstance(p[1], (int, float))]
            if levels:
                day["bodyBatteryHigh"] = round(max(levels))
                day["bodyBatteryLow"] = round(min(levels))

    summary = safe(lambda: client.get_user_summary(cdate), errors, f"{cdate} summary")
    if summary:
        day["steps"] = dig(summary, "totalSteps")
        day["calories"] = dig(summary, "totalKilocalories", "activeKilocalories")
        day["intensityMinutes"] = dig(summary, "moderateIntensityMinutes")
        vig = dig(summary, "vigorousIntensityMinutes")
        if vig is not None:
            day["intensityMinutes"] = (day["intensityMinutes"] or 0) + vig
        day["restingHr"] = day["restingHr"] or dig(summary, "restingHeartRate")
        day["avgStress"] = day.get("stressAvg") or dig(summary, "averageStressLevel")
        bb_list = dig(summary, "bodyBatteryMostRecentValue")
        if bb_list is not None and day.get("bodyBatteryHigh") is None:
            day["bodyBatteryHigh"] = bb_list

    return day


def fetch_activities(client, limit: int, errors) -> list:
    acts = safe(lambda: client.get_activities(0, limit), errors, "activities")
    if not acts:
        return []
    out = []
    for a in acts:
        out.append({
            "garminId": str(a.get("activityId")),
            "name": a.get("activityName") or "Activity",
            "type": dig(a, "activityType.typeKey") or "other",
            "startTime": a.get("startTimeLocal"),
            "durationSec": a.get("duration"),
            "distanceM": a.get("distance"),
            "avgHr": a.get("averageHR"),
            "maxHr": a.get("maxHR"),
            "calories": a.get("calories"),
            "elevationM": a.get("elevationGain"),
            "avgSpeed": a.get("averageSpeed"),
        })
    return out


def sync(days: int, act_limit: int) -> int:
    Garmin = get_client()
    client = Garmin()
    try:
        client.login(TOKEN_DIR)
    except Exception as e:  # noqa: BLE001
        err(f"token login failed: {type(e).__name__}: {e}")
        err("run once interactively: py scripts/garmin-sync.py --login")
        return 2

    errors: list = []
    today = date.today()
    out_days = []
    for i in range(days - 1, -1, -1):
        cdate = (today - timedelta(days=i)).isoformat()
        out_days.append(fetch_day(client, cdate, errors))

    activities = fetch_activities(client, act_limit, errors)

    json.dump({"days": out_days, "activities": activities, "errors": errors}, sys.stdout)
    print()  # trailing newline
    if errors:
        log(f"sync completed with {len(errors)} partial error(s)")
    return 0


def main() -> int:
    p = argparse.ArgumentParser()
    p.add_argument("--login", action="store_true", help="interactive first-time authentication")
    p.add_argument("--days", type=int, default=3, help="how many trailing days of health data to pull")
    p.add_argument("--activities", type=int, default=20, help="how many recent activities to pull")
    args = p.parse_args()

    if args.login:
        login()
        return 0
    return sync(args.days, args.activities)


if __name__ == "__main__":
    sys.exit(main())
