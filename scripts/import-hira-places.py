"""Import the HIRA hospital/pharmacy ZIP published at https://www.data.go.kr/data/15051059/fileData.do."""

import argparse
import csv
import hashlib
import io
import json
import math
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


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("zip", type=Path)
    parser.add_argument("date", help="HIRA reference date (YYYY-MM-DD)")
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
        hospital_ids = {key for key, place in places.items() if place["kind"] == "hospital"}
        with io.TextIOWrapper(archive.open(member), encoding="cp949", newline="") as rows:
            for row in csv.DictReader(rows):
                key = hashlib.sha256(row["암호화요양기호"].encode()).hexdigest()[:20]
                if key in hospital_ids:
                    places[key].setdefault("departments", set()).add(row["진료과목코드"])
        for key in hospital_ids:
            places[key]["departments"] = sorted(places[key].get("departments", []))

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
        match.update(id=old["id"], **{k: old[k] for k in ("nameEn", "emergency") if k in old})
        if match["name"] != old["name"]:
            match["alias"] = old["name"]

    output = {"asOf": args.date, "places": sorted(places.values(), key=lambda p: (p["name"], p["id"]))}
    (CONTENT / "hira-places.json").write_text(json.dumps(output, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"HIRA {len(places)}, matched {len(matched)}, new {len(places) - len(matched)}")
    print(Counter(p["category"] for p in places.values() if p["id"].startswith("hira-")))


if __name__ == "__main__":
    main()
