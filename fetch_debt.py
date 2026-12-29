"""Foreign-currency debt payments due each month of 2027 -> debt.json + charts_data/ar-debt-2027.csv.

Treasury debt: monthly profile (principal and interest) in the quarterly workbook of the Finance Secretariat,
  https://www.argentina.gob.ar/economia/finanzas/datos-trimestrales-de-la-deuda
  A new workbook replaces the months it covers; months already past keep the last value published for them.
BOPREAL (central bank bonds): own calculation from the outstanding stock (BCRA API, series 158) and the terms
  of each series (BCRA Communications B 12697 and B 12999). Series 1 repays 50% on 30 April and 50% on
  31 October 2027 and pays 5% a year; Series 4 matures in 2028 and pays 3% a year. The API gives only the total,
  so Series 1 = total - Series 4 (US$ 845 million awarded, BCRA, 16 July 2025). On 30 Nov 2026 this matched the
  BCRA's reserves template for the IMF: principal 4,044.5 and interest 177.0 due in 3 to 12 months.
Central bank repos: none matures in 2027. The BCRA refinanced all of them to September 2028 on 3 July 2026.

Left out: what the Treasury owes to the public sector itself in bills (LETRA/U$S/INTRA-SP, BCRA
non-transferable bills, bills given as collateral), guarantees (avales) and commercial banks.
If a source fails, the last good data stay and the script exits with 1.
"""
import csv, datetime as dt, io, json, re, sys
import openpyxl, requests

PAGE = "https://www.argentina.gob.ar/economia/finanzas/datos-trimestrales-de-la-deuda"
API = "https://api.bcra.gob.ar/estadisticas/v4.0/Monetarias/158"
OUT, CSV = "debt.json", "charts_data/ar-debt-2027.csv"
MONTHS = [f"2027-{m:02d}" for m in range(1, 13)]
KEYS = ["bonds", "bopreal", "official", "imf"]
SERIES4 = 845.0
UA = {"User-Agent": "Mozilla/5.0"}


def get(url, **kw):
    r = requests.get(url, headers=UA, timeout=90, **kw)
    r.raise_for_status()
    return r


def newest():
    """(cut-off date, address) of the latest workbook on the page."""
    links = re.findall(r'href="([^"]*deuda_publica_(\d\d)-(\d\d)-(\d{4})[^"/]*\.xlsx)"', get(PAGE).text)
    if not links:
        raise RuntimeError("no workbook on the Finance Secretariat's page")
    u, d, m, y = max(links, key=lambda x: (x[3], x[2], x[1]))
    return f"{y}-{m}-{d}", requests.compat.urljoin(PAGE, u)


def treasury(blob):
    """{month: {bonds, official, imf}} in US$ millions, principal plus interest, for the 2027 months covered."""
    wb = openpyxl.load_workbook(io.BytesIO(blob), read_only=True, data_only=True)
    out, kinds = {}, {}
    for ws in wb.worksheets:
        if not ws.title.strip().startswith("A.3."):
            continue
        rows = [list(r) for r in ws.iter_rows(max_col=40, values_only=True)]
        head = " ".join(str(c) for r in rows[:8] for c in r if c)
        if "PERFIL MENSUAL" not in head:
            continue
        kind = "interest" if "DE INTER" in head else "principal"
        at = next(i for i, r in enumerate(rows) if sum(isinstance(c, dt.datetime) for c in r) >= 3)
        cols = {}
        for i, c in enumerate(rows[at]):
            if isinstance(c, dt.datetime) and f"{c:%Y-%m}" in MONTHS:
                cols.setdefault(f"{c:%Y-%m}", i)
        for m, i in cols.items():
            v = {}
            for r in rows[at + 1:]:
                name = next((re.sub(r"\s+", " ", c).strip(" .·") for c in r[:3] if isinstance(c, str) and c.strip()), None)
                x = r[i] if i < len(r) else None
                if name and isinstance(x, (int, float)):
                    v.setdefault(name, []).append(x)
            one = lambda n: v[n][0] if n in v else 0.0
            need = ("TOTAL DEUDA EN MONEDA EXTRANJERA", "Organismos Internacionales", "Organismos Oficiales", "FMI")
            if any(n not in v for n in need):
                raise RuntimeError(f"{ws.title}: the layout changed")
            banks = guarantees = letes = 0.0
            block = ""
            for r in rows[at + 1:]:      # "En moneda extranjera" repeats under several headings
                name = next((re.sub(r"\s+", " ", c).strip(" .·") for c in r[:3] if isinstance(c, str) and c.strip()), "")
                x = r[i] if i < len(r) and isinstance(r[i], (int, float)) else 0.0
                if name.startswith("En moneda extranjera"):
                    if block == "Banca Comercial": banks += x
                    if block == "Avales": guarantees += x
                    if block == "LETRAS DEL TESORO": letes += x
                elif not name.startswith(("En moneda", "Otros")):
                    block = name
            imf, official = one("FMI"), one("Organismos Internacionales") - one("FMI") + one("Organismos Oficiales")
            own = one("LETRA INTRANSFERIBLE - BCRA") + one("Letras en Garantía") + letes
            bonds = one(need[0]) - imf - official - banks - guarantees - own
            # the bonds must also add up one by one
            listed = sum(x[0] for n, x in v.items() if re.match(r"(BONO GLOBAL|BONO R\.A\.|BONAR/U\$S|BONTE/U\$S|Discount/JPY|Par/(U\$S|EUR|JPY))", n))
            if abs(listed - bonds) > 3:
                raise RuntimeError(f"{ws.title} {m}: bonds {bonds:.1f}, one by one {listed:.1f}")
            o = out.setdefault(m, {"bonds": 0.0, "official": 0.0, "imf": 0.0, "left_out": 0.0})
            for k, x in (("bonds", bonds), ("official", official), ("imf", imf), ("left_out", banks + guarantees + own)):
                o[k] += x
            kinds.setdefault(m, set()).add(kind)
    out = {m: o for m, o in out.items() if kinds[m] == {"principal", "interest"}}
    if not out:
        raise RuntimeError("no monthly profile of 2027 in the workbook")
    return out


def bopreal(stock):
    s1 = stock - SERIES4
    if not 0 < s1 <= 5000:
        raise RuntimeError(f"BOPREAL Series 1 = {s1}")
    coupon4 = SERIES4 * 0.015
    return {"2027-04": s1 * (0.5 + 0.025) + coupon4, "2027-10": s1 * (0.5 + 0.0125) + coupon4}


def main():
    try:
        with open(OUT, encoding="utf-8") as f:
            old = json.load(f)
    except FileNotFoundError:
        old = {}
    new, failed = json.loads(json.dumps(old)) or {"dates": MONTHS}, False
    try:
        cut, url = newest()
        if url != old.get("treasury_url"):
            t = treasury(get(url).content)
            for k in ("bonds", "official", "imf", "left_out"):
                before = old.get(k) or [None] * 12
                new[k] = [round(t[m][k], 1) if m in t else before[i] for i, m in enumerate(MONTHS)]
            if None in new["bonds"]:
                raise RuntimeError("months of 2027 missing")
            new["treasury_url"], new["treasury_date"] = url, cut
    except Exception as e:
        print("::error::treasury:", str(e)[:200]); failed = True
        new = json.loads(json.dumps(old))
    try:
        # once the first instalment is paid (30 April 2027) the stock no longer gives the original schedule
        if dt.date.today() < dt.date(2027, 4, 28) and new:
            d = get(API, params={"limit": 10}).json()["results"][0]["detalle"]
            last = max(d, key=lambda x: x["fecha"])
            b = bopreal(last["valor"])
            if "bopreal" not in new or last["valor"] != new.get("bopreal_stock"):
                new["bopreal_date"] = last["fecha"][:10]
            new["bopreal"], new["bopreal_stock"] = [round(b.get(m, 0.0), 1) for m in MONTHS], last["valor"]
    except Exception as e:
        print("::error::bopreal:", str(e)[:200]); failed = True
    if any(k not in new for k in KEYS):
        sys.exit(1)
    new["total"] = [round(sum(new[k][i] for k in KEYS), 1) for i in range(12)]
    if not all(0 < x < 20000 for x in new["total"]):
        print("::error::total out of range", new["total"]); sys.exit(1)
    if new != old:
        with open(OUT, "w", encoding="utf-8") as f:
            json.dump(new, f, ensure_ascii=False, separators=(",", ":"))
        with open(CSV, "w", newline="", encoding="utf-8") as f:
            w = csv.writer(f)
            w.writerow(["month", "bonds_usd_mn", "bopreal_usd_mn", "multilateral_bilateral_usd_mn", "imf_usd_mn", "total_usd_mn"])
            w.writerows([m] + [new[k][i] for k in KEYS] + [new["total"][i]] for i, m in enumerate(MONTHS))
        print("updated:", new["treasury_date"], "total 2027:", round(sum(new["total"])))
    else:
        print("No new data")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
