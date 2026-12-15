"""Fetch the official quarterly HIRA snapshot and Michuhol late-night pharmacy roster."""
import datetime as dt
import json
import re
import os
import subprocess
import sys
import tempfile
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen

PORTAL = "https://www.data.go.kr"
SOURCE = PORTAL + "/data/15051059/fileData.do"
NIGHT = "https://www.michuhol.go.kr/clinic/content.do?sq=1731"
ROOT = Path(__file__).resolve().parents[1]


def fetch(url, values=None, timeout=100):
    data = urlencode(values).encode() if values else None
    req = Request(url, data, {"Referer": SOURCE} if values else {})
    with urlopen(req, timeout=timeout) as response:
        return response.read()


def refresh():
    if not os.getenv("NEMC_SERVICE_KEY"):
        raise RuntimeError("NEMC_SERVICE_KEY is required to refresh schedules")
    html = fetch(SOURCE).decode()
    pk = re.search(r"fn_fileDataDown\('15051059',\s*'(uddi:[\w-]+)'", html)[1]
    item = json.loads(fetch(PORTAL + "/tcs/dss/selectFileDataDownload.do", {
        "publicDataDetailPk": pk, "publicDataPk": "15051059", "atchFileId": "",
        "fileDetailSn": 1, "publicDataTyCode": "PR0051",
    }))
    date = dt.datetime.strptime(item["dataSetFileDetailInfo"]["dataNm"][-8:], "%Y%m%d").date()
    existing = json.loads((ROOT / "src/content/hira-places.json").read_text(encoding="utf-8"))
    if date.isoformat() < existing["asOf"]:
        raise ValueError("Older HIRA dataset")
    url = PORTAL + "/cmm/cmm/fileDownload.do?" + urlencode({
        "atchFileId": item["atchFileId"], "fileDetailSn": item["fileDetailSn"],
    })
    with tempfile.TemporaryDirectory() as tmp:
        path = Path(tmp)
        (path / "data.zip").write_bytes(fetch(url))
        args = [sys.executable, str(ROOT / "scripts/import-hira-places.py"),
                str(path / "data.zip"), str(date)]
        # A municipal outage should not stop the two nationwide APIs from refreshing.
        try:
            night = fetch(NIGHT, timeout=15)
        except OSError:
            print("::warning::Michuhol roster unavailable. Only recent verified night shifts will be retained.", flush=True)
        else:
            (path / "night.html").write_bytes(night)
            args.extend(["--night", str(path / "night.html")])
        subprocess.run(args, check=True)


if __name__ == "__main__":
    refresh()
