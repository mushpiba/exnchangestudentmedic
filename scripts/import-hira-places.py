"""Import the HIRA hospital/pharmacy ZIP published at https://www.data.go.kr/data/15051059/fileData.do."""

import argparse
import csv
import hashlib
import io
import json
import math
import os
import datetime as dt
from nemc import supplement
import re
import unicodedata
import zipfile
from collections import Counter
from pathlib import Path

CONTENT = Path(__file__).resolve().parents[1] / "src" / "content"
KINDS = {
    "의원": "clinic", "치과의원": "dentist", "치과병원": "dentist",
    "한의원": "kmed", "한방병원": "kmed", "약국": "pharmacy",
    "보건소": "public", "보건지소": "public", "보건진료소": "public",
    "상급종합": "hospital", "종합병원": "hospital", "병원": "hospital",
    "요양병원": "hospital", "정신병원": "hospital",
}
# Official names resolved against the old label and the local coordinates.
ALIASES = {
    "n368759148": "다정한내과의원",
    "n368757748": "연세소아과의원",
    "n368757062": "연세참가정의학과의원",
    "w469324107": "인천기독병원",
    "w1267597129": "의료법인 아인의료재단 아인병원",
    "n368758059": "현대유비스병원",
    "w472324192": "한국보훈복지의료공단 인천보훈병원",
    "n4432273859": "의료법인 인천사랑병원",
    "w410767647": "인하대학교의과대학부속병원",
    "n368759038": "(의)광혜원한방병원",
    "n368756710": "용현보화한의원",
}
# Provider listings still use these older names or locations. The current HIRA name
# and the provider record were reconciled by the public telephone number.
PHONE_ALIASES = {
    "n368755948": ("용현늘밝은안과의원", "032-881-9300"),
    "n368755208": ("미추산부인과의원", "032-865-0270"),
    "n368755991": ("참바른한방병원", "032-886-1725"),
}


def normalize(name):
    return re.sub(r"[\W_]+", "", unicodedata.normalize("NFKC", name).casefold())


def distance(a, b):
    return math.hypot((a["lat"] - b["lat"]) * 111000, (a["lng"] - b["lng"]) * 88000)


def clock(value):
    if not value.isdigit():
        return None
    hour, minute = divmod(int(value), 100)
    if hour > 24 or minute > 59 or (hour == 24 and minute):
        return None
    return hour * 60 + minute


def interval(value):
    # Free text is not a reliable schedule. Accept only unambiguous time ranges.
    pair = re.fullmatch(r"\s*(\d\d?)[:시]\s*(\d\d)?분?\s*[~-]\s*(\d\d?)[:시]\s*(\d\d)?분?\s*(?:진료)?\s*", value)
    if not pair:
        return None
    a, b, c, d = pair.groups()
    start, end = clock(a + (b or "00")), clock(c + (d or "00"))
    if start is not None and end is not None and start < end:
        return [start, end]
    if start is not None and end is not None and 720 <= start < 900 and end <= 180:
        return [start, end + 720]
    return None


def schedule(row):
    # Sunday = 0, statutory holiday = 7. Never infer holiday hours from the weekday.
    hours = {}
    for n, day in enumerate("일월화수목금토"):
        a, b = (clock(row["진료" + key + "시간_" + day + "요일"]) for key in ("시작", "종료"))
        if a is None or b is None or not 0 < a < b <= 1440 or b - a < 60:
            continue
        if n == 0 and re.search("휴진|휴무|격주|째", row["휴진안내_일요일"]):
            continue
        bucket = "토요일" if n == 6 else "평일"
        pause = interval(row["점심시간_" + bucket]) if n else None
        intake = interval(row["접수시간_" + bucket]) if n else None
        if intake and a <= intake[0] < intake[1] <= b:
            a, b = intake
        slots = [[a, b]]
        if pause and a < pause[1] and pause[0] < b:
            slots = [[x, y] for x, y in [(a, pause[0]), (pause[1], b)] if x < y]
        if slots:
            hours[str(n)] = slots
    holiday = interval(row["휴진안내_공휴일"])
    if holiday:
        hours["7"] = [holiday]
    return hours


def add_night_shift(place, days):
    for day in days:
        slots = place.setdefault("hours", {}).setdefault(str(day), [])
        if slots and slots[-1][1] >= 1320:
            slots[-1][1] = max(slots[-1][1], 1500)
        else:
            slots.append([1320, 1500])


def night_pharmacies(path, places, today):
    if not path:
        snapshot = json.loads((CONTENT / "hira-places.json").read_text(encoding="utf-8"))
        by_address = {(p["name"], p["address"]): p for p in places if p["kind"] == "pharmacy"}
        for old in snapshot["places"]:
            if old["kind"] != "pharmacy":
                continue
            current = by_address.get((old["name"], old["address"]))
            checked = old.get("nightChecked", snapshot["hoursChecked"])
            if not current or not 0 <= (today - dt.date.fromisoformat(checked)).days <= 30:
                continue
            days = [d for d, slots in old.get("hours", {}).items() if [1320, 1500] in slots]
            if days:
                add_night_shift(current, days)
                current["nightChecked"] = checked
        print("Cached night pharmacies:", sum("nightChecked" in p for p in places))
        return
    html = path.read_text(encoding="utf-8")
    # Named public night shifts are only partial hours, not the pharmacy's full opening day.
    matched = 0
    for name, mode, block in re.findall(r'<h3[^>]*>([^<]+약국)\((365일|요일제)\)</h3>(.*?)(?=<h3|$)', html, re.S):
        text = re.sub(r"<[^>]+>", "", block)
        time = re.search(r"운영시간\s*:\s*22:00~다음 날 01:00(?:\s*\(([월화수목금토일·]+)\))?", text)
        number = re.search(r"032-\d{3,4}-\d{4}", text)
        found = [p for p in places if p["kind"] == "pharmacy" and p["name"] == name]
        if not time or not number or len(found) != 1:
            continue
        p, = found
        street = re.search(r"[가-힣0-9]+(?:로|길) \d+(?:-\d+)?", p["address"])
        if not street or street[0] not in text:
            continue
        days = range(8) if mode == "365일" else ["일월화수목금토".index(day) for day in (time[1] or "") if day != "·"]
        if days:
            add_night_shift(p, days)
            p["nightChecked"] = today.isoformat()
            p["phone"] = number[0]
            matched += 1
    if not matched:
        raise ValueError("No matching night pharmacy shifts")
    print("Matched night pharmacies:", matched)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("zip", type=Path)
    parser.add_argument("date", help="HIRA reference date (YYYY-MM-DD)")
    parser.add_argument("--night", type=Path)
    args = parser.parse_args()
    osm = json.loads((CONTENT / "osm-places.json").read_text(encoding="utf-8"))
    south, west, north, east = osm["bbox"]
    places = {}
    with zipfile.ZipFile(args.zip) as archive:
        for key in ("병원정보서비스", "약국정보서비스"):
            member, = [name for name in archive.namelist() if key in name and name.endswith(".csv")]
            with io.TextIOWrapper(archive.open(member), encoding="cp949", newline="") as rows:
                for row in csv.DictReader(rows):
                    if row["시도코드명"] != "인천":
                        continue
                    try:
                        lat, lng = float(row["좌표(Y)"]), float(row["좌표(X)"])
                    except ValueError:
                        continue
                    if not (south <= lat <= north and west <= lng <= east):
                        continue
                    hira_id = hashlib.sha256(row["암호화요양기호"].encode()).hexdigest()[:20]
                    places[hira_id] = {
                        "id": "hira-" + hira_id, "name": row["요양기관명"].strip(),
                        "kind": KINDS[row["종별코드명"]], "category": row["종별코드명"],
                        "lat": lat, "lng": lng, "address": row["주소"].strip(),
                        "phone": row["전화번호"].strip(),
                    }

        member, = [name for name in archive.namelist() if "진료과목정보" in name and name.endswith(".csv")]
        with io.TextIOWrapper(archive.open(member), encoding="cp949", newline="") as rows:
            for row in csv.DictReader(rows):
                key = hashlib.sha256(row["암호화요양기호"].encode()).hexdigest()[:20]
                if key in places:
                    places[key].setdefault("departments", set()).add(row["진료과목코드"].zfill(2))
        for p in places.values():
            if "departments" in p or p["kind"] == "hospital":
                p["departments"] = sorted(p.get("departments", []))

        member, = [name for name in archive.namelist() if "세부정보" in name and name.endswith(".csv")]
        with io.TextIOWrapper(archive.open(member), encoding="cp949", newline="") as rows:
            for row in csv.DictReader(rows):
                key = hashlib.sha256(row["암호화요양기호"].encode()).hexdigest()[:20]
                if key in places and (hours := schedule(row)):
                    places[key]["hours"] = hours

    if not os.getenv("NEMC_SERVICE_KEY"):
        raise RuntimeError("The import requires NEMC_SERVICE_KEY")
    supplement(places.values(), clock)
    today = dt.datetime.now(dt.timezone(dt.timedelta(hours=9))).date()
    night_pharmacies(args.night, places.values(), today)
    if len(places) < 500 or sum("hours" in p for p in places.values()) < 500:
        raise ValueError("Unexpected drop in regional records or schedules")
    matched = set()
    for old in osm["places"]:
        if old["id"] in PHONE_ALIASES:
            name, phone = PHONE_ALIASES[old["id"]]
            candidates = [p for p in places.values() if p["name"] == name and p["phone"] == phone and p["kind"] == old["kind"]]
        else:
            wanted = normalize(ALIASES.get(old["id"], old["name"]))
            candidates = [
                p for p in places.values()
                if p["kind"] == old["kind"] and normalize(p["name"]) == wanted and distance(old, p) <= 150
            ]
        if len(candidates) != 1:
            print("OSM only:", old["name"])
            continue
        match, = candidates
        if not match["id"].startswith("hira-"):
            raise ValueError(f"Multiple OSM records match {match['name']}")
        matched.add(old["id"])
        match.update(id=old["id"], **{k: old[k] for k in ("nameEn", "emergency") if k in old and k not in match})
        if match["name"] != old["name"]:
            match["alias"] = old["name"]

    for p in places.values():
        if not p.get("emergency"):
            p.pop("emergency", None)
    output = {"asOf": args.date, "places": sorted(places.values(), key=lambda p: (p["name"], p["id"]))}
    output["hoursChecked"] = today.isoformat()
    # Keep intervals on one line to make schedule updates reviewable.
    encoded = json.dumps(output, ensure_ascii=False, indent=2)
    encoded = re.sub(r'\[\s+(\d+),\s+(\d+)\s+\]', r'[\1, \2]', encoded)
    (CONTENT / "hira-places.json").write_text(encoded + "\n", encoding="utf-8")
    print("With hours:", sum("hours" in p for p in places.values()))
    print(f"HIRA {len(places)}, matched {len(matched)}, new {len(places) - len(matched)}")
    print(Counter(p["category"] for p in places.values() if p["id"].startswith("hira-")))


if __name__ == "__main__":
    main()
