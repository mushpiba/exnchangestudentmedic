"""NEMC public hospital and pharmacy hours. Only the build reads the service key."""
import os
import re
import xml.etree.ElementTree as ET
from collections import defaultdict
from urllib.parse import unquote, urlencode
from urllib.request import urlopen

SOURCES = {
    False: "HsptlAsembySearchService/getHsptlMdcncListInfoInqire",
    True: "ErmctInsttInfoInqireService/getParmacyListInfoInqire",
}


def records(endpoint):
    seen = set()
    for page in range(1, 21):
        query = urlencode(dict(serviceKey=unquote(os.environ["NEMC_SERVICE_KEY"].strip()),
                               Q0="인천광역시", pageNo=page, numOfRows=1000))
        try:
            with urlopen("https://apis.data.go.kr/B552657/" + endpoint + "?" + query, timeout=60) as res:
                xml = ET.fromstring(res.read())
        except Exception:
            # The request URL includes the key and must not appear in logs.
            raise RuntimeError("NEMC request failed: " + endpoint) from None
        if xml.findtext(".//resultCode") != "00":
            raise RuntimeError("NEMC response error: " + endpoint)
        for item in xml.findall(".//item"):
            row = {field.tag: (field.text or "").strip() for field in item}
            if row["hpid"] not in seen:
                seen.add(row["hpid"])
                yield row
        if len(seen) >= int(xml.findtext(".//totalCount")):
            return
    raise RuntimeError("Incomplete NEMC listing")


def identity(name, address):
    road = re.search(r"([가-힣0-9·.]+(?:로|길))\s+(\d+(?:-\d+)?)", address)
    if not road:
        return None
    name = re.sub(r"^의료법인", "", re.sub(r"\s", "", name))
    return (name, road[1], road[2].removesuffix("-0"))


def combine(row, existing, clock):
    hours = {}
    for n in range(1, 9):
        day = str(n % 7 if n < 8 else 7)
        start, end = [clock(row.get(f"dutyTime{n}{side}", "")) for side in "sc"]
        if start is None or end is None or start >= 1440 or start == end:
            continue
        if end < start:
            if start < 720 or end > 360:
                continue
            end += 1440
        # Keep known breaks and shorter reception hours. Omit conflicting days.
        slots = [[max(start, a), min(end, b)] for a, b in existing.get(day, [[start, end]])
                 if max(start, a) < min(end, b)]
        if slots:
            hours[day] = slots
    return hours


def supplement(places, clock):
    for pharmacy, source in SOURCES.items():
        index = defaultdict(list)
        for row in records(source):
            key = identity(row["dutyName"], row["dutyAddr"])
            if key:
                index[key].append(row)
        matched = 0
        for p in places:
            if (p["kind"] == "pharmacy") != pharmacy:
                continue
            matches = index.get(identity(p["name"], p["address"]), [])
            if len(matches) != 1:
                continue
            row, = matches
            if not pharmacy:
                p["emergency"] = row.get("dutyEryn") == "1"
            slots = combine(row, p.get("hours", {}), clock)
            if slots:
                p["hours"] = slots
                matched += 1
        print(source, "matched schedules:", matched)
        if matched < (60 if pharmacy else 200):
            raise ValueError("Unexpectedly low NEMC coverage")
