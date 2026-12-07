#!/usr/bin/env python3
"""
fetch_europe_approval.py — daily approval tracker for European heads of government, built the same
way as the Latin America tracker (fetch_latam_approval.py) and sharing its average. Feeds europe.html.
There is no election forecast for Europe: only each leader's approval series and the ranking.

Sources, in order of trust:
  * Wikipedia poll tables (English pages, MediaWiki API): United Kingdom (leader approval), France
    (Macron presidency), Poland (Tusk), Italy (Meloni government), Portugal (Montenegro cabinet).
  * Pollsters' own releases: ARD-DeutschlandTrend (infratest dimap, monthly: share satisfied with the
    Chancellor) and YouGov's monthly EuroTrack (favourable opinion of the leader in Britain, France,
    Germany, Italy, Spain and Denmark; labelled "favourability").
  * Google News, searched daily in each country's language and edition. A headline counts when it
    names the leader and no other tracked leader, talks about approval / satisfaction / popularity
    (not voting intention), and gives a percentage next to an approval word. Headlines that do not
    name a pollster count at half weight. Press reports are placed four days before publication.
  * Multi-country rankings in the press (Morning Consult's Global Leader Approval, YouGov EuroTrack):
    each leader named gets the first percentage that follows the name, before any other leader.

Hand-verified rows live in europe_seed.json (origin=manual) and are merged on every run. A country
with fewer than 6 polls is backfilled from Google News over the last two years, two months at a time.

The average is the Latin America one: Gaussian kernel, 21-day bandwidth, weekly grid, a pollster that
publishes several times a month counts as one voice in that month.

Edit LEADERS when a head of government changes; polls before `since` are ignored for that country,
and a new name starts a fresh series.

Usage:
    pip install requests numpy beautifulsoup4 lxml
    python fetch_europe_approval.py            # scrape + rebuild averages
    python fetch_europe_approval.py --rebuild  # only rebuild averages from the stored polls
    python fetch_europe_approval.py --dry-run  # print what would be added
"""

import time, re, sys, json, html, datetime, pathlib
from email.utils import parsedate_to_datetime
from xml.etree import ElementTree as ET

import latam_sources as ls
from fetch_latam_approval import key, average, add as _add_latam, UNNAMED, screen, prune_implausible

HERE = pathlib.Path(__file__).parent
OUT = HERE / "europe_approval.json"
SEED = HERE / "europe_seed.json"
LOG = HERE / "europe_log.txt"

# code: (country, leader, office, name tokens that must appear, in office since, news edition, pollsters)
# `since` for long-serving leaders is the start of the current term.
LEADERS = {
    "GB": ("United Kingdom", "Andy Burnham", "Prime minister", ["burnham"], "2026-07-20", "en-GB",
           ["yougov", "ipsos", "opinium", "more in common", "deltapoll", "savanta", "techne", "bmg",
            "survation", "find out now", "redfield", "lord ashcroft", "focaldata", "jl partners", "verian"]),
    "FR": ("France", "Emmanuel Macron", "President", ["macron"], "2022-05-14", "fr-FR",
           ["ifop", "elabe", "odoxa", "ipsos", "bva", "verian", "harris interactive", "toluna", "opinionway",
            "cluster17", "yougov", "kantar", "odoxa backbone"]),
    "DE": ("Germany", "Friedrich Merz", "Chancellor", ["merz"], "2025-05-06", "de-DE",
           ["infratest dimap", "infratest", "deutschlandtrend", "forschungsgruppe wahlen", "politbarometer",
            "forsa", "trendbarometer", "insa", "allensbach", "yougov", "civey", "gms", "verian", "ipsos",
            "spiegel ipsos", "politikmonitor"]),
    "IT": ("Italy", "Giorgia Meloni", "Prime minister", ["meloni"], "2022-10-22", "it-IT",
           ["swg", "ipsos", "demos", "termometro politico", "quorum", "youtrend", "emg", "tecne", "bidimedia",
            "ixe", "euromedia", "noto", "piepoli", "demopolis", "only numbers", "yougov"]),
    "ES": ("Spain", "Pedro Sánchez", "Prime minister", ["sanchez"], "2023-11-17", "es-ES",
           ["cis", "40db", "sigma dos", "gad3", "sociometrica", "nc report", "dym", "gesop", "imop", "invymark",
            "metroscopia", "celeste tel", "simple logica", "key data", "ipsos", "yougov", "opina 360", "target point"]),
    "PL": ("Poland", "Donald Tusk", "Prime minister", ["tusk"], "2023-12-13", "pl-PL",
           ["cbos", "ibris", "united surveys", "opinia24", "ogb", "sw research", "ipsos", "pollster", "ucE research",
            "kantar", "estymator", "research partner"]),
    "PT": ("Portugal", "Luís Montenegro", "Prime minister", ["montenegro"], "2025-06-05", "pt-PT",
           ["aximage", "intercampus", "cesop", "catolica", "pitagorica", "ics iscte", "iscte", "consulmark2",
            "duplimetria"]),
    "NO": ("Norway", "Jonas Gahr Støre", "Prime minister", ["støre", "store", "gahr støre"], "2021-10-14", "no-NO",
           ["norstat", "opinion", "respons", "verian", "ipsos", "infact", "nettavisen"]),
    "FI": ("Finland", "Petteri Orpo", "Prime minister", ["orpo"], "2023-06-20", "fi-FI",
           ["taloustutkimus", "verian", "kantar agri", "hs gallup", "maaseudun tulevaisuus", "ilta sanomat"]),
    "IS": ("Iceland", "Kristrún Frostadóttir", "Prime minister", ["frostadottir", "kristrun"], "2024-12-21", "is-IS",
           ["gallup", "maskina", "maskína", "prosent", "prósent"]),
    "CH": ("Switzerland", "Guy Parmelin", "President of the Confederation", ["parmelin", "bundesrat", "conseil federal"],
           "2026-01-01", "de-CH", ["gfs.bern", "gfs bern", "sotomo", "leewas", "tamedia", "yougov", "srg"]),
    "SK": ("Slovakia", "Robert Fico", "Prime minister", ["fico"], "2023-10-25", "sk-SK",
           ["ako", "focus", "median", "ipsos", "nms"]),
    "HR": ("Croatia", "Andrej Plenković", "Prime minister", ["plenkovic"], "2024-05-17", "hr-HR",
           ["crobarometar", "ipsos", "promocija plus", "2x1 komunikacije", "hrejting"]),
}
REGIONAL = ["morning consult", "yougov", "ipsos", "eurobarometer", "ecfr", "gallup"]

# ------------------------------------------------------------------------------- language keywords
# Approval words and their negatives. A percentage is credited to the nearest keyword in its clause;
# negatives are checked first because "unzufrieden" contains "zufrieden", "insatisfaits" "satisfaits"...
A_WORDS = {
    "en": r"approv\w*|favou?rab\w*|popular\w*|positive\w*|doing (?:a )?(?:good|well)|satisf\w*|trust\w*",
    "fr": r"approuv\w*|satisfait\w*|popularit\w*|confiance|bonne opinion|opinions? (?:positives?|favorables?)|"
          r"favorables?|jug\w* favorable\w*|[ée]valu\w* positivement|bon pr[ée]sident|cote",
    "de": r"zufrieden\w*|zustimmung|befürwort\w*|beliebt\w*|positiv\w*|vertrauen|eher gut|gute arbeit|"
          r"(?:arbeit|sache|job)\s+(?:als\s+\w+\s+)?(?:eher\s+)?gut",
    "it": r"gradimento|approv\w*|fiducia|favorevol\w*|consenso|promoss\w*",
    "es": r"aprob\w*|aprueb\w*|valoraci[oó]n positiva|buena opini[oó]n|confianza|favorab\w*",
    "pl": r"popier\w*|aprob\w*|dobrze ocen\w*|pozytywn\w*|zadowolen\w*|zaufan\w*|ocen\w* dobrze",
    "nl": r"tevreden\w*|vertrouwen|goedkeur\w*|positie\w*|populair\w*",
    "pt": r"aprova\w*|avalia[cç][aã]o positiva|positiv\w*|confian[cç]a|popularidade",
    "hu": r"elégedett\w*|támogat\w*|népszerű\w*|pozitív\w*|bizalom|bízik",
    "cs": r"důvěř\w*|duver\w*|spokojen\w*|pozitivn\w*|podpor\w*",
    "da": r"tilfreds\w*|godkend\w*|tillid|positiv\w*|populær\w*",
    "el": r"ικανοποι\w*|θετικ\w*|δημοφιλ\w*|εμπιστ\w*",
    "no": r"fornøyd\w*|tillit\w*|godkjen\w*|positiv\w*|populær\w*",
    "sv": r"högt förtroende|förtroende|nöjd\w*|godkänn\w*|positiv\w*|stöd\w*",
    "fi": r"luottamus\w*|luottaa|luottavat|tyytyväi\w*|kannatta\w*",
    "is": r"stuðning\w*|styðja|styður|ánægð\w*|traust\w*",
    "sk": r"dôver\w*|dôveryhodn\w*|spokojn\w*|podpor\w*",
    "sl": r"podpor\w*|zaupanj\w*|zaupa\w*|zadovoljn\w*|pozitivn\w*",
    "hr": r"pozitivn\w*|zadovolj\w*|povjerenj\w*|podršk\w*|podrška",
    "uk": r"довіря\w*|довір\w*|підтриму\w*|схвалю\w*|trust\w*",
}
D_WORDS = {
    "en": r"disapprov\w*|unfavou?rab\w*|unpopular\w*|negative\w*|dissatisf\w*|distrust\w*|doing (?:a )?(?:bad|badly|poor)",
    "fr": r"impopularit\w*|désapprouv\w*|desapprouv\w*|insatisfait\w*|mécontent\w*|mecontent\w*|opinions? défavorables?|"
          r"défavorables?|mauvaise opinion|défiance|mauvais pr[ée]sident|jug\w* n[ée]gativement",
    "de": r"unzufrieden\w*|ablehn\w*|negativ\w*|misstrau\w*|eher schlecht|schlecht\w*",
    "it": r"disapprov\w*|sfiducia|contrari\w*|bocciat\w*|bocci\w*|insoddisf\w*",
    "es": r"desaprob\w*|desaprueb\w*|suspend\w*|valoraci[oó]n negativa|mala opini[oó]n|rechazo|desconfianza",
    "pl": r"nie popier\w*|źle ocen\w*|negatywn\w*|niezadowol\w*|nieufn\w*|krytyczn\w*|ocen\w* źle",
    "nl": r"ontevreden\w*|wantrouwen|negatie\w*|afkeur\w*",
    "pt": r"desaprova\w*|reprova\w*|avalia[cç][aã]o negativa|negativ\w*|desconfian[cç]a",
    "hu": r"elégedetlen\w*|elutasít\w*|negatív\w*|bizalmatlan\w*",
    "cs": r"nedůvěř\w*|neduver\w*|nespokojen\w*|negativn\w*",
    "da": r"utilfreds\w*|mistillid|negativ\w*|upopulær\w*",
    "el": r"δυσαρεστ\w*|αρνητικ\w*|δυσπιστ\w*",
    "no": r"misfornøyd\w*|mistillit\w*|negativ\w*|upopulær\w*",
    "sv": r"lågt förtroende|missnöjd\w*|negativ\w*|misstro\w*",
    "fi": r"tyytymätön\w*|tyytymättöm\w*|epäluottamus\w*|ei luota",
    "is": r"óánægð\w*|vantraust\w*|andvíg\w*",
    "sk": r"nedôver\w*|nespokojn\w*",
    "sl": r"nezadovoljn\w*|nezaupanj\w*|ne zaupa\w*|negativn\w*",
    "hr": r"negativn\w*|nezadovolj\w*|nepovjerenj\w*",
    "uk": r"не довіря\w*|недовір\w*|не підтриму\w*|distrust\w*",
}
POLL_WORDS = (r"poll|survey|tracker|sondage|barom[eè]tre|enqu[eê]te|umfrage|deutschlandtrend|politbarometer|"
              r"sondaggio|sondaggi|encuesta|bar[oó]metro|sonda[zż]|badanie|peiling|onderzoek|sondagem|inqu[eé]rito|"
              r"felmérés|közvélemény|kutatás|průzkum|pruzkum|måling|undersøgelse|δημοσκόπηση|meningsmåling|"
              r"undersøkelse|morning consult|yougov|ipsos|undersökning|opinionsmätning|mätning|kysely|könnun|"
              r"prieskum|anketa|raziskav\w*|javnomnenj\w*|crobarometar|istraživanj\w*|опитуван\w*|соцопитуван\w*|"
              r"кміс|kiis|novus|demoskop|taloustutkimus|maskína|gallup|mediana|ninamedia|hrejting")
OFF_TOPIC = re.compile(
    r"voting intention|vote intention|seat projection|\bseats\b|leadership (?:race|contest|election)|"
    r"intention de vote|intentions de vote|1er tour|premier tour|second tour|"
    r"sonntagsfrage|wahlumfrage|kanzlerfrage|direktwahl|"
    r"intenzion[ei] di voto|intención de voto|estimaci[oó]n de voto|esca[ñn]os|"
    r"intencj[ae] g[łl]osowania|mandat[oó]w|zetels|zetelpeiling|inten[cç][aã]o de voto|deputados|"
    r"mandátů|mandát|pártpreferencia|mandátum|mandater|stortingsvalg|folketingsvalg|πρόθεση ψήφου|"
    r"campo largo|centrodestra|centrosinistra|beszéd|speech|euróz\w*|eurozone|euro area|referend\w*|\bnato\b|"
    r"väljarbarometer|partisympati|puoluekannatus|kannatusmittaus|fylgi flokka|preferenci\w* strán|volebn\w*|"
    r"stranačk\w*|rejting stranak|рейтинг партій|партійн\w*|"
    r"trump|biden|putin", re.I)
PCT = re.compile(r"(\d{1,2}(?:[.,]\d{1,2})?)\s*(?:%|per ?cent|prozent|pour ?cent|por ?ciento|procent|prosent|"
                 r"százalék|procent\w*|τοις εκατό|percent\w*|posto|odstot\w*|відсот\w*|prósent\w*|prosent\w*)", re.I)
NEG = re.compile(r"(?:\bne\b|\bn'|\bpas\b|\bnicht\b|\bkein\w*|\bnot\b|\bno\b|\bnon\b|\bnie\b|\bniet\b|\bnão\b|"
                 r"\bikke\b|\bnem\b|\bδεν\b|\binte\b|\bei\b|\bekki\b|\bне\b)[^.;,]{0,18}$", re.I)
CHANGE = re.compile(r"(?:verliert|verloren|gewinnt|loses|lost|gains?|gained|drops?|dropped|fell|falls|rose|rises|"
                    r"\bup\b|\bdown\b|\bby\b|\bum\b|minus|plus|perde|guadagna|pierde|gana|perd|gagne|"
                    r"\bна(?:\s+понад)?|зросла|знизилас\w*|впала)\s*$", re.I)
AFTER_CHANGE = re.compile(r"^\s*(?:points?|pts|percentage|punkte|prozentpunkte|punti|puntos|pontos|points de|"
                          r"százalékpont|procentpunt|punkt\w*|behind|ahead|lead|more|less|weniger|mehr)", re.I)
SUBGROUP = re.compile(r"\bmembers\b|\bvoters of\b|among (?:labour|tory|conservative|reform)|electores del|votantes del|"
                      r"anhänger|wähler der|unionswähler|szavazó|tiszás|elettori d|militants|sympathisants|"
                      r"j[oó]venes|young people|junge|jeunes|iscritti", re.I)
VAGUE = re.compile(r"(?:понад|більше|менше|майже|близько|nearly|almost|about|around|près de|presque|knapp|rund|etwa|"
                   r"über|unter|circa|oltre|quasi|casi|cerca de|ponad|prawie|około|bijna|ruim|quase|közel|több mint|"
                   r"téměř|přes|nästan|över|lähes|yli|nær|skoro|više od|preko|manj kot|več kot|skoraj|menej ako|"
                   r"viac ako|takmer)\s*(?:de|del|di|von|than|the)?\s*$", re.I)
NEG_AFTER = re.compile(r"^\W*(?:\w+\W+){0,2}?(?:nicht|not|pas|niet|ikke|inte|ei|nem|ne)\b", re.I)
FROM_TO_NEXT = re.compile(r"\s*(?:до|to|a|à|al|auf|na|till|tot|på|até|->|→|–|-)\s*\d", re.I)
BOUND = re.compile(r"[;!?]|\.\s|\s[–—-]\s|\|")     # clause boundaries (a decimal point is not one)

RSS = "https://news.google.com/rss/search?q={q}+{w}&hl={hl}&gl={gl}&ceid={gl}:{cl}"
QUERIES = {
    "en": ["{s} approval rating poll", "{s} net approval", "{s} favourability poll", "{s} satisfaction poll"],
    "fr": ["{s} popularité sondage", "{s} satisfaits baromètre", "cote de confiance {s}", "{s} sondage approuvent"],
    "de": ["{s} Zufriedenheit Umfrage", "{s} zufrieden Prozent Umfrage", "{s} DeutschlandTrend", "{s} Politbarometer zufrieden"],
    "it": ["{s} gradimento sondaggio", "fiducia governo {s} sondaggio", "{s} approvazione sondaggio"],
    "es": ["{s} aprobación encuesta", "{s} valoración encuesta", "aprueban gestión {s}"],
    "pl": ["{s} sondaż ocena", "{s} sondaż popiera", "rząd {s} ocena sondaż CBOS"],
    "nl": ["{s} peiling tevreden", "kabinet {s} vertrouwen peiling", "{s} populariteit peiling"],
    "pt": ["{s} sondagem avaliação", "{s} sondagem aprovação", "governo {s} avaliação sondagem"],
    "hu": ["{s} közvélemény-kutatás elégedett", "{s} népszerűség felmérés", "{s} kormány támogatottság"],
    "cs": ["{s} důvěra průzkum", "{s} spokojenost průzkum", "vláda {s} důvěra"],
    "da": ["{s} tilfredshed måling", "{s} meningsmåling populær", "{s} Voxmeter tilfreds"],
    "el": ["Μητσοτάκης δημοσκόπηση θετική γνώμη", "Μητσοτάκης δημοσκόπηση ικανοποίηση"],
    "no": ["{s} måling fornøyd", "{s} tillit måling", "regjeringen {s} fornøyd måling"],
    "sv": ["förtroende {s} Novus", "{s} förtroende procent mätning", "regeringen {s} stöd mätning"],
    "fi": ["{s} hallitus tyytyväisyys kysely", "{s} luottamus kysely", "Orpon hallitus kysely tyytyväisiä"],
    "is": ["stuðningur við ríkisstjórnina Gallup", "stuðningur ríkisstjórn könnun", "{s} ríkisstjórn könnun prósent"],
    "sk": ["dôvera {s} prieskum", "{s} dôveryhodnosť prieskum", "vláda {s} prieskum spokojnosť"],
    "sl": ["{s} vlada podpora anketa", "podpora vladi Janša Mediana", "Janševa vlada javnomnenjska raziskava"],
    "hr": ["Crobarometar Vlada Plenković", "{s} rejting istraživanje", "rad Vlade ocjena istraživanje"],
    "uk": ["довіра Зеленському КМІС", "довіряють Зеленському опитування", "KIIS trust Zelensky poll"],
}
RANK_QUERIES = [("Morning Consult approval European leaders", "en-GB"), ("Morning Consult leader approval Meloni", "en-GB"),
                ("Morning Consult Merz approval", "en-GB"), ("most popular leader Europe Morning Consult", "en-US"),
                ("YouGov how popular are national leaders in Europe", "en-GB")]
STOPPERS = ["trump", "modi", "sheinbaum", "milei", "lula", "carney", "albanese", "takaichi", "lee jae", "erdogan",
            "putin", "xi jinping", "starmer", "andersson", "orban", "schoof", "nawrocki", "lecornu", "bayrou", "albares", "feijoo", "farage", "badenoch",
            "weidel", "schlein", "le pen", "bardella", "ventura", "parmelin", "bolojan", "dan", "golob"]
BACKFILL_MIN = 6
BACKFILL_ALWAYS = {"DE"}      # many German pollsters, few in Wikipedia: read the whole term every day


def add(code, p, store, log):
    """The Latin America merge rules, extended to polls that report only the disapproval share."""
    why = screen(p, store[code])
    if why:
        log.append(f"  · {code} {p['firm']} ≈{p['date']}: skipped press reading ({why})")
        return 0
    if p.get("approve") is not None and all(q.get("approve") is not None for q in store[code]):
        return _add_latam(code, p, store, log)
    t = datetime.date.fromisoformat(p["date"])
    for q in store[code]:
        near = abs((datetime.date.fromisoformat(q["date"]) - t).days) <= (12 if p.get("approx") or q.get("approx") else 4)
        if not near or (q["firm"] != p["firm"] and UNNAMED not in (q["firm"], p["firm"])):
            continue
        same = any(p.get(k) is not None and q.get(k) is not None and abs(p[k] - q[k]) <= 1.5
                   for k in ("approve", "disapprove"))
        if same:
            for k in ("approve", "disapprove"):
                if q.get(k) is None and p.get(k) is not None:
                    q[k] = p[k]
            return 0
    store[code].append(p)
    log.append(f"  + {code} {p['firm']} ≈{p['date']}: {p.get('approve')}/{p.get('disapprove')} [{p.get('origin')}]")
    return 1


def lang(code):
    return LEADERS[code][5][:2]


def surname(code):
    return {"HU": "Magyar Péter", "IE": "Micheál Martin", "BE": "De Wever", "GR": "Μητσοτάκης", "UA": "Зеленський",
            "IS": "Kristrún", "SI": "Janša", "HR": "Plenković", "SK": "Fico",
            "NO": "Støre", "ES": "Sánchez", "CZ": "Babiš"}.get(code, LEADERS[code][1].split()[-1])


def rss_url(q, window, hl):
    from urllib.parse import quote_plus
    gl = hl.split("-")[1]
    cl = {"en": "en", "pt": "pt-150", "es": "es"}.get(hl[:2], hl[:2])
    return RSS.format(q=quote_plus(q), w=window, hl=hl, gl=gl, cl=cl)


def read_rss(url):
    import requests
    try:
        r = requests.get(url, timeout=30, headers=ls.UA)
        r.raise_for_status()
        root = ET.fromstring(r.content)
    except Exception as e:
        print(f"  · query failed ({url[:90]}): {e}")
        return []
    items = []
    for it in root.iter("item"):
        try:
            pub = parsedate_to_datetime(it.findtext("pubDate")).date()
        except Exception:
            continue
        items.append({"title": html.unescape(it.findtext("title") or ""),
                      "desc": re.sub(r"<[^>]+>", " ", html.unescape(it.findtext("description") or "")),
                      "pub": pub, "link": it.findtext("link") or ""})
    return items


def queries(code, window, firms=True):
    """The Google News addresses read for one country and time window."""
    hl, s = LEADERS[code][5], surname(code)
    qs = QUERIES[lang(code)]
    if code == "AT":
        qs = ["{s} Zufriedenheit Umfrage", "{s} zufrieden Prozent Umfrage", "Kanzler {s} Umfrage Vertrauen"]
    if code == "DE":                     # Germany: every pollster that asks about the Chancellor
        qs = ["{s} Zufriedenheit Umfrage", "{s} zufrieden Prozent Umfrage", "{s} DeutschlandTrend zufrieden",
              "Politbarometer {s} Arbeit gut", "Forsa {s} zufrieden", "Trendbarometer {s} zufrieden",
              "YouGov {s} Arbeit gut", "Ipsos {s} zufrieden", "INSA {s} zufrieden", "Allensbach {s}",
              "Civey {s} zufrieden", "Bundesregierung zufrieden Prozent Umfrage"]
    if code == "CH":
        qs = ["Bundesrat Vertrauen Umfrage Prozent", "{s} Umfrage Prozent", "gfs.bern Bundesrat Vertrauen"]
    urls = [rss_url(q.format(s=s), window, hl) for q in qs]
    if firms:
        urls += [rss_url(f"{f} {s}", window, hl) for f in LEADERS[code][6][:4]]
    return urls


def read_many(pairs, workers=8):
    """Read many RSS feeds in parallel; pairs = [(country code or None, url)]. Each item remembers the
    country whose edition it came from, so a headline about 'the government' can be credited to it."""
    from concurrent.futures import ThreadPoolExecutor
    out = []
    with ThreadPoolExecutor(max_workers=workers) as ex:
        for (code, _), items in zip(pairs, ex.map(read_rss, [u for _, u in pairs])):
            for it in items:
                it["code"] = code
            out += items
    return out


def fetch(code, window="when:365d"):
    return read_many([(code, u) for u in queries(code, window)])


# --------------------------------------------------------------------------------- headline parser
def norm(s):
    """Lower-case, accent-free, punctuation-free copy that KEEPS non-Latin letters (key() from the Latin
    America tracker drops them, so Greek and Ukrainian names never matched)."""
    import unicodedata
    s = "".join(c for c in unicodedata.normalize("NFKD", s) if not unicodedata.combining(c)).lower()
    return re.sub(r"\s+", " ", re.sub(r"[^\w]+", " ", s)).strip()


# languages that inflect surnames ("Ficova vláda", "Зеленському", "Μητσοτάκη"): match the stem
INFLECTED = {"sk", "sl", "hr", "uk", "el", "cs", "pl", "hu", "fi", "is"}


def has_name(text, toks, code=None):
    t = " " + norm(text) + " "
    end = "" if code and lang(code) in INFLECTED else r"(?!\w)"
    return any(re.search(r"(?<!\w)" + re.escape(norm(x)) + end, t) for x in toks if norm(x))


def find_firm(text, firms):
    t = " " + norm(text) + " "
    for f in sorted(firms, key=len, reverse=True):
        if norm(f) and f" {norm(f)} " in t:
            return nice_firm(f)
    return None


def nice_firm(f):
    names = {"yougov": "YouGov", "ipsos": "Ipsos", "opinium": "Opinium", "more in common": "More in Common",
             "deltapoll": "Deltapoll", "bmg": "BMG Research", "ifop": "Ifop", "elabe": "Elabe", "odoxa": "Odoxa",
             "bva": "BVA", "verian": "Verian", "harris interactive": "Toluna Harris Interactive",
             "toluna": "Toluna Harris Interactive", "opinionway": "OpinionWay", "infratest dimap": "Infratest dimap",
             "infratest": "Infratest dimap", "deutschlandtrend": "Infratest dimap", "politbarometer":
             "Forschungsgruppe Wahlen", "trendbarometer": "Forsa", "spiegel ipsos": "Ipsos", "politikmonitor": "Ipsos", "forschungsgruppe wahlen": "Forschungsgruppe Wahlen", "insa": "INSA",
             "forsa": "Forsa", "swg": "SWG", "emg": "EMG", "tecne": "Tecnè", "bidimedia": "BiDiMedia", "ixe": "Ixè",
             "cis": "CIS", "40db": "40dB", "gad3": "GAD3", "dym": "DYM", "imop": "IMOP", "cbos": "CBOS", "ibris": "IBRiS",
             "ogb": "OGB", "sw research": "SW Research", "ipsos i&o": "Ipsos I&O", "i&o research": "Ipsos I&O",
             "peil.nl": "Peil.nl", "maurice de hond": "Peil.nl", "eenvandaag": "EenVandaag", "cesop": "CESOP–UCP",
             "catolica": "CESOP–UCP", "ics iscte": "ICS/ISCTE", "iscte": "ICS/ISCTE", "pitagorica": "Pitagórica",
             "medián": "Medián", "median": "Median", "nézőpont": "Nézőpont", "nezopont": "Nézőpont",
             "21 kutatóközpont": "21 Kutatóközpont", "21 kutatokozpont": "21 Kutatóközpont", "závecz": "Závecz Research",
             "zavecz": "Závecz Research", "zavecz research": "Závecz Research", "stem": "STEM", "cvvm": "CVVM",
             "nms": "NMS", "red c": "Red C", "ireland thinks": "Ireland Thinks", "ipsos b&a": "Ipsos B&A",
             "mrb": "MRB", "gpo": "GPO", "marc": "MARC", "metron analysis": "Metron Analysis", "pulse": "Pulse RC",
             "oge": "OGM", "ogm": "OGM", "market": "Market", "unique research": "Unique Research",
             "peter hajek": "Peter Hajek", "hajek": "Peter Hajek", "ifdd": "IFDD", "morning consult": "Morning Consult",
             "voxmeter": "Voxmeter", "epinion": "Epinion", "megafon": "Megafon", "norstat": "Norstat",
             "respons": "Respons Analyse", "termometro politico": "Termometro Politico", "quorum": "Quorum",
             "youtrend": "YouTrend", "demos": "Demos & Pi", "sigma dos": "Sigma Dos", "aximage": "Aximage",
             "intercampus": "Intercampus", "republikon": "Republikon", "publicus": "Publicus", "united surveys":
             "United Surveys", "opinia24": "Opinia24", "kantar": "Kantar", "savanta": "Savanta", "techne": "Techne",
             "survation": "Survation", "find out now": "Find Out Now", "allensbach": "Allensbach", "civey": "Civey",
             "novus": "Novus", "demoskop": "Demoskop", "indikator": "Indikator", "taloustutkimus": "Taloustutkimus",
             "maskina": "Maskína", "maskína": "Maskína", "gfs.bern": "gfs.bern", "gfs bern": "gfs.bern",
             "sotomo": "Sotomo", "leewas": "Leewas", "ako": "AKO", "focus": "Focus", "mediana": "Mediana",
             "ninamedia": "Ninamedia", "valicon": "Valicon", "crobarometar": "Ipsos (Crobarometar)",
             "promocija plus": "Promocija plus", "kiis": "KIIS", "кміс": "KIIS", "razumkov": "Razumkov",
             "разумков": "Razumkov", "рейтинг": "Rating", "rating": "Rating", "active group": "Active Group"}
    return names.get(f, f.title())


def readings(text, lg):
    """(approve, disapprove) from free text: each percentage is credited to the nearest approval or
    disapproval word in its clause (within 45 characters); the first credited figure of each wins."""
    a_re, d_re = re.compile(A_WORDS[lg], re.I), re.compile(D_WORDS[lg], re.I)
    words = []
    for m in d_re.finditer(text):
        words.append((m.start(), m.end(), "d"))
    for m in a_re.finditer(text):
        if not any(s <= m.start() < e for s, e, _ in words):
            neg = NEG.search(text[max(0, m.start() - 22):m.start()]) or \
                NEG_AFTER.search(text[m.end():m.end() + 30])           # "nicht zufrieden", "vertrauen ... nicht mehr"
            words.append((m.start(), m.end(), "d" if neg else "a"))
    got = {}
    for m in PCT.finditer(text):
        before = text[max(0, m.start() - 25):m.start()].lower()
        if re.search(r"(?:less|more|under|over|below|above|moins|plus|weniger|mehr|meno|più|menos|más|ponad|poniżej|"
                      r"minder|meer|mais|menos|alatt|felett|méně|více|under|over)\s+(?:than|de|als|di|del|que|niż|dan|"
                      r"mint|než|end|enn)?\s*$", before) or VAGUE.search(before):
            continue
        if CHANGE.search(text[max(0, m.start() - 20):m.start()]) or AFTER_CHANGE.search(text[m.end():m.end() + 25]):
            continue
        if FROM_TO_NEXT.match(text[m.end():m.end() + 12]):
            continue                       # "з 43% до 57%", "from 43% to 57%": the first figure is the old one
        best = None
        for s, e, k in words:
            gap = text[e:m.start()] if e <= m.start() else text[m.end():s]
            if len(gap) > 45 or BOUND.search(gap) or PCT.search(gap):
                continue
            if best is None or len(gap) < best[0]:
                best = (len(gap), k)
        if best and best[1] not in got:
            got[best[1]] = float(m.group(1).replace(",", "."))
    return got.get("a"), got.get("d")


# "the government" in each language: a headline from a country's own edition that rates its government
# ("Vládě důvěřuje 25 procent lidí", "65 Prozent vertrauen Regierung nicht mehr") counts for that country
GOV = {"en": r"government|cabinet|coalition", "fr": r"gouvernement|exécutif", "de": r"regierung|koalition|bundesrat|kabinett",
       "it": r"governo|esecutivo", "es": r"gobierno|ejecutivo", "pl": r"rząd\w*|rzad\w*|gabinet\w*",
       "nl": r"kabinet\w*|regering\w*|coalitie", "pt": r"governo|executivo", "hu": r"kormány\w*",
       "cs": r"vlád\w*|vlad[aě]\w*|kabinet\w*", "da": r"regering\w*", "el": r"κυβέρνηση|κυβέρνησ\w*",
       "no": r"regjering\w*", "sv": r"regering\w*", "fi": r"hallitu\w*|hallituks\w*", "is": r"ríkisstjórn\w*",
       "sk": r"vlád\w*|vlada\w*", "sl": r"vlad\w*", "hr": r"vlad\w*", "uk": r"уряд\w*|влад\w*"}
# other politicians who share poll headlines with the leader ("Залужному довіряють 68%")
RIVALS = {"UA": ["залужн", "буданов", "федоров", "порошенк", "тимошенк", "кличк", "zaluzh", "budanov"],
          "GR": ["καρυστιαν", "τσιπρ", "ανδρουλακ", "σαμαρ"], "HU": ["orbán", "orban"],
          "SK": ["šimečk", "simeck", "pellegrin"], "HR": ["milanovi"], "CZ": ["pavel", "prezident"],
          "ES": ["feijóo", "feijoo", "abascal"], "FR": ["lecornu", "bardella", "le pen", "philippe"],
          "AT": ["kickl", "babler"], "DE": ["weidel", "klingbeil", "söder"]}


def parse_item(item, code):
    country, leader, office, toks, since, hl, firms = LEADERS[code]
    title = re.sub(r"\s+-\s+[^-]{2,60}$", "", item["title"])
    named = has_name(title, toks, code)
    gov = (not named and item.get("code") == code and
           re.search(r"(?<!\w)(?:" + GOV[lang(code)] + r")", title, re.I))
    if not (named or gov):
        return None
    if any(has_name(title, v[3], c) for c, v in LEADERS.items() if c != code) or OFF_TOPIC.search(title) \
            or SUBGROUP.search(title):
        return None
    if any(r in title.lower() for r in RIVALS.get(code, [])):
        return None
    if is_multi(item):
        return None
    text = f"{title}. {item['desc']}"
    firm = find_firm(text, firms + REGIONAL)
    if not firm:
        firm = UNNAMED                     # counted at half weight; the approval word next to the % is the test
    ap, dp = readings(title, lang(code))
    if ap is None:
        ap2, dp2 = readings(text, lang(code))
        ap, dp = ap2, (dp if dp is not None else dp2)
    if dp is not None and not 2 <= dp <= 97:
        dp = None
    if ap is not None and not 3 <= ap <= 97:
        ap = None
    if ap is None and dp is None:
        return None
    if ap is not None and dp is not None and ap + dp > 101.5:
        dp = None
    # a headline that only gives the dissatisfied share ("88 Prozent unzufrieden mit Merz") is kept for the
    # disapproval line; it never enters the approval average or the ranking
    end = item["pub"] - datetime.timedelta(days=4)
    if end.isoformat() < since:
        return None
    return {"date": end.isoformat(), "firm": firm, "approve": ap, "disapprove": dp,
            "approx": True, "source": item["link"], "origin": "news"}


def tracked_in(text):
    return {c for c, v in LEADERS.items() if has_name(text, v[3], c)}


def is_multi(item):
    text = f"{item['title']}. {item['desc']}"
    return len(tracked_in(item["title"])) > 1 or (
        re.search(r"morning consult|eurotrack|national leaders in europe|european leaders|leaders in europe|"
                  r"world leaders|global leader", text, re.I) and len(tracked_in(text)) > 1)


def parse_multi(item):
    """Ranking articles: each leader gets the first percentage after the name, before any other name."""
    title = re.sub(r"\s+-\s+[^-]{2,60}$", "", item["title"])
    text = f"{title}. {item['desc']}"
    if re.search(r"morning consult", text, re.I):
        firm = "Morning Consult"
    elif re.search(r"yougov", text, re.I):
        firm = "YouGov EuroTrack (favourability)"
    else:
        return []
    names = {c: v[3] for c, v in LEADERS.items()}
    figs = ls.credit_figures(text, names, STOPPERS, win=50, need_pct=True)
    end = item["pub"] - datetime.timedelta(days=4)
    out = []
    for c, v in figs.items():
        if end.isoformat() >= LEADERS[c][4]:
            out.append((c, {"date": end.isoformat(), "firm": firm, "approve": v, "disapprove": None,
                            "approx": True, "source": item["link"], "origin": "news-ranking"}))
    return out


# ------------------------------------------------------------------------------------- Wikipedia
# (page, how): "leader" = columns grouped under the leader's name (Pos./Neg. or Approve/Disapprove);
# a regex = the section heading the table sits under, with plain Approve/Disapprove columns.
WIKI = {
    "GB": [("Leadership_approval_opinion_polling_for_the_next_United_Kingdom_general_election", "leader")],
    "FR": [("Opinion_polling_on_the_Emmanuel_Macron_presidency", "leader")],
    "PL": [("Opinion_polling_on_the_incumbent_Tusk_government", r"^Prime Minister Donald Tusk")],
    "IT": [("Opinion_polling_for_the_next_Italian_general_election", r"^Government approval rating$")],
    "PT": [("Opinion_polling_for_the_next_Portuguese_legislative_election", r"^Cabinet approval")],
    "ES": [("Leadership_opinion_polling_for_the_2026_Spanish_general_election", "leader")],
}
EN_MON = {m: i + 1 for i, m in enumerate("jan feb mar apr may jun jul aug sep oct nov dec".split())}


def _headings(tbl):
    """Texts of the nearest h2, h3 and h4 above a table (the API wraps headings in div.mw-heading)."""
    out, rank = {}, {"h2": 2, "h3": 3, "h4": 4}
    top = 5
    for h in tbl.find_all_previous(["h2", "h3", "h4"]):
        if rank[h.name] < top:                     # only headings that enclose the table
            out[h.name] = h.get_text(" ", strip=True).replace("[edit]", "").strip()
            top = rank[h.name]
        if top == 2:
            break
    return out


def _date(txt, year_hint, today):
    hits = re.findall(r"(\d{1,2})\s*([A-Za-z]{3})[a-z]*\.?\s*(\d{4})?", txt)
    if not hits:
        return None
    day, mon, yr = hits[-1]
    m = EN_MON.get(mon.lower())
    if not m:
        return None
    y = int(yr) if yr else (year_hint or today.year)
    try:
        return datetime.date(y, m, min(int(day), 28 if m == 2 else 30 if m in (4, 6, 9, 11) else 31))
    except ValueError:
        return None


def parse_wiki(html_text, leader, how, today=None):
    from bs4 import BeautifulSoup
    soup = BeautifulSoup(html_text, "lxml")
    today = today or datetime.date.today()
    sur = ls._fold(leader.split()[-1])
    out = []
    for tbl in soup.select("table.wikitable"):
        hd = _headings(tbl)
        if how != "leader" and not any(re.search(how, v) for v in hd.values()):
            continue
        g = ls._grid(tbl)
        heads = [r for h, r in g if h]
        if not heads:
            continue
        width = max(len(r) for r in heads)
        labels = [" ".join(ls._fold(r[i]) for r in heads if i < len(r)) for i in range(width)]

        def col(pat, need=None, avoid=None):
            for i, l in enumerate(labels):
                if re.search(pat, l) and (need is None or need in l) and not (avoid and re.search(avoid, l)):
                    return i
            return None
        need = sur if how == "leader" else None
        if how == "leader" and not any(sur in l for l in labels):
            continue
        ia = col(r"\bpos\b|\bapprove|(?:^|\s)y\s*$", need, r"disapprove")     # Spain's tables: Y / N / ?
        idis = col(r"\bneg\b|disapprove|(?:^|\s)n\s*$", need)
        ifirm = col(r"pollster|polling firm")
        idate = col(r"date|fieldwork")
        if None in (ia, ifirm, idate):
            continue
        year_hint = None
        for v in (hd.get("h4"), hd.get("h3"), hd.get("h2")):
            if v and re.fullmatch(r"\d{4}", v):
                year_hint = int(v)
                break
        prev = None
        for h, cells in g:
            if h or len(cells) <= max(ia, ifirm, idate, idis or 0):
                continue
            a, d = ls._num(cells[ia]), (ls._num(cells[idis]) if idis is not None else None)
            dt = _date(cells[idate], year_hint, today)
            if dt is None or not ls._ok(a, d):
                continue
            if prev and not re.search(r"\d{4}", cells[idate]) and dt > prev + datetime.timedelta(days=40):
                dt = dt.replace(year=dt.year - 1)          # rows run newest first within a year table
            prev = dt
            if dt > today:
                continue
            firm = re.sub(r"\s*/.*$", "", cells[ifirm]).strip()      # "United Surveys / WP.pl" -> pollster
            out.append({"date": dt.isoformat(), "firm": firm, "approve": a, "disapprove": d,
                        "approx": False, "origin": "wikipedia"})
    return out


def src_wikipedia(code, log):
    polls = []
    for page, how in WIKI.get(code, []):
        try:
            rows = parse_wiki(ls._wiki_html(page), LEADERS[code][1], how)
        except Exception as e:
            log.append(f"  · {code} Wikipedia {page}: {e}")
            continue
        for r in rows:
            r["source"] = "https://en.wikipedia.org/wiki/" + page
        polls += rows
        log.append(f"  · {code} Wikipedia {page}: {len(rows)} rows")
    return polls


# ----------------------------------------------------------------------- pollsters' own releases
DE_MON = ["januar", "februar", "maerz", "april", "mai", "juni", "juli", "august", "september", "oktober",
          "november", "dezember"]
DE_MON_TXT = {"januar": 1, "februar": 2, "märz": 3, "maerz": 3, "april": 4, "mai": 5, "juni": 6, "juli": 7,
              "august": 8, "september": 9, "oktober": 10, "november": 11, "dezember": 12}


def _deutschlandtrend_page(url, d, since):
    """One ARD-DeutschlandTrend page -> [poll] (empty when the page is missing or has no Chancellor figure)."""
    try:
        from bs4 import BeautifulSoup
        txt = BeautifulSoup(ls._get(url), "lxml").get_text(" ", strip=True)
    except Exception:
        return []
    m = re.search(r"(?:Leistungen|Arbeit) (?:des|von) (?:Bundes)?[Kk]anzlers?(?: Merz| Friedrich Merz)?[^.]{0,40}?"
                  r"(\d{1,2}) Prozent", txt) or \
        re.search(r"Bundeskanzler(?:s)?(?: Friedrich)? Merz[^.]{0,80}?(\d{1,2}) Prozent[^.]{0,30}zufrieden", txt) or \
        re.search(r"(\d{1,2}) Prozent[^.%]{0,60}(?:Merz|Kanzler)[^.%]{0,40}zufrieden", txt) or \
        re.search(r"zufrieden[^.%]{0,40}(?:Merz|Bundeskanzler)[^.%]{0,60}?(\d{1,2}) Prozent", txt) or \
        re.search(r"(?:Kanzler|Bundeskanzler) Friedrich Merz\s*\((\d{1,2}) Prozent", txt)    # politician list
    if not m:
        return []
    f = re.search(r"(\d{1,2})\.\s*(?:[A-Za-zä]+\s+)?bis\s+(\d{1,2})\.\s*([A-Za-zä]+)\s+(\d{4})", txt)
    end = d.replace(day=15)
    if f and f.group(3).lower() in DE_MON_TXT:
        try:
            end = datetime.date(int(f.group(4)), DE_MON_TXT[f.group(3).lower()], int(f.group(2)))
        except ValueError:
            pass
    a = float(m.group(1))
    if not ls._ok(a, None) or end.isoformat() < since:
        return []
    return [{"date": end.isoformat(), "firm": "Infratest dimap", "approve": a, "disapprove": None,
             "approx": not bool(f), "source": url, "origin": "pollster"}]


def src_deutschlandtrend(since, have, log):
    """ARD-DeutschlandTrend pages (infratest dimap): share satisfied with the Chancellor. Reads the monthly
    page and the mid-month 'extra' edition of every month since the Chancellor took office."""
    out = []
    d = datetime.date.fromisoformat(since).replace(day=1)
    today = datetime.date.today()
    while d <= today:
        base = f"https://www.infratest-dimap.de/umfragen-analysen/bundesweit/ard-deutschlandtrend/{d.year}/{DE_MON[d.month - 1]}"
        for url in (base + "/", base + "-extra/"):
            if url not in have:
                out += _deutschlandtrend_page(url, d, since)
                time.sleep(0.3)
        d = (d + datetime.timedelta(days=32)).replace(day=1)
    log.append(f"  · DeutschlandTrend: {len(out)} new readings")
    return out


SV_MON = ["januari", "februari", "mars", "april", "maj", "juni", "juli", "augusti", "september", "oktober",
          "november", "december"]


def src_novus(since, have, log):
    """Novus 'Partiledarförtroende' (Sweden, roughly monthly PDF): share with high confidence in the
    prime minister (approve) and low confidence (disapprove). Reads the last six months."""
    out = []
    today = datetime.date.today()
    d = (today.replace(day=1) - datetime.timedelta(days=150)).replace(day=1)
    while d <= today:
        mon = SV_MON[d.month - 1]
        found = False
        for folder in (d, (d + datetime.timedelta(days=32)).replace(day=1)):
            for name in (mon, mon[:3]):
                url = (f"https://novus.se/wp-content/uploads/{folder.year}/{folder.month:02d}/"
                       f"novuspartiledarfortroende{name}{d.year}.pdf")
                if url in have:
                    found = True
                    break
                try:
                    import io
                    from pypdf import PdfReader
                    txt = " ".join(pg.extract_text() or "" for pg in PdfReader(io.BytesIO(ls._get(url, binary=True))).pages[:6])
                except Exception:
                    continue
                found = True
                txt = re.sub(r"\s+", " ", txt)
                for m in re.finditer(r"Kristersson", txt):
                    nums = re.findall(r"(\d{1,2})\s*%", txt[m.end():m.end() + 140])
                    if len(nums) >= 2:
                        a, dd = float(nums[0]), float(nums[1])
                        if ls._ok(a, dd):
                            end = d.replace(day=19)
                            out.append({"date": end.isoformat(), "firm": "Novus", "approve": a, "disapprove": dd,
                                        "approx": True, "source": url, "origin": "pollster"})
                            break
                break
            if found:
                break
        d = (d + datetime.timedelta(days=32)).replace(day=1)
    log.append(f"  · Novus: {len(out)} new readings")
    return out


YG_COUNTRY = {"united kingdom": "GB", "britain": "GB", "france": "FR", "germany": "DE", "italy": "IT",
              "spain": "ES"}


def src_eurotrack(have, log):
    """YouGov EuroTrack, 'How popular are national leaders in Europe? <Month YYYY>': favourable and
    unfavourable shares for each country's leader. Articles are found through Google News."""
    items = read_rss(rss_url('"how popular are national leaders in Europe"', "when:400d", "en-GB"))
    out, seen = [], set()
    for it in items:
        m = re.search(r"national leaders in Europe\?\s*([A-Za-z]+)\s+(\d{4})", it["title"])
        if not m or m.group(0) in seen:
            continue
        seen.add(m.group(0))
        mon = EN_MON.get(m.group(1).lower()[:3])
        if not mon:
            continue
        date = datetime.date(int(m.group(2)), mon, 22)
        try:
            from bs4 import BeautifulSoup
            import requests
            r = requests.get(it["link"], headers=ls.UA, timeout=40, allow_redirects=True)
            txt = BeautifulSoup(r.text, "lxml").get_text(" ", strip=True)
        except Exception as e:
            log.append(f"  · EuroTrack {m.group(1)} {m.group(2)}: {e}")
            continue
        n = 0
        for code, v in LEADERS.items():
            if code not in YG_COUNTRY.values():
                continue
            sn = re.escape(v[1].split()[-1])
            g = re.search(sn + r"[^.%]{0,120}?(\d{1,2})%\s*(?:have a |of [^.]{0,20})?favou?rable[^.%]{0,60}?(\d{1,2})%", txt)
            if g and date.isoformat() >= v[4]:
                a, d = float(g.group(1)), float(g.group(2))
                if ls._ok(a, d):
                    out.append((code, {"date": date.isoformat(), "firm": "YouGov EuroTrack (favourability)",
                                       "approve": a, "disapprove": d, "approx": True, "source": it["link"],
                                       "origin": "pollster"}))
                    n += 1
        log.append(f"  · EuroTrack {m.group(1)} {m.group(2)}: {n} leaders")
    return out


# ------------------------------------------------------------------------------ full-text articles
# Most press reports give the figure only inside the article. The Google News items gathered for the
# headline parser are opened (link decoded with googlenewsdecoder) and read sentence by sentence with
# the same multilingual reader; the pollster must be named in the sentence or the 400 characters
# before it. Thinnest countries first; each article is read once (europe_articles_seen.json).
ART_SEEN = HERE / "europe_articles_seen.json"
ART_LOOKBACK, ART_CAP, ART_CAP_DENSE, ART_BUDGET, ART_KEEP = 60, 12, 5, 8 * 60, 400
POLL_WORD = re.compile(r"poll|survey|sondage|barom[eè]tre|umfrage|deutschlandtrend|politbarometer|sondaggio|"
                       r"encuesta|sondeo|sondagem|sondaż|badani|peiling|felmérés|kutatás|průzkum|prieskum|måling|"
                       r"mätning|kysely|könnun|anket|istraživan|опитуван|δημοσκόπ", re.I)


def harvest_articles(pool, store, log):
    """[(code, poll)] read from the body of recent press articles not read before."""
    import latam_articles as la
    try:
        seen = json.loads(ART_SEEN.read_text(encoding="utf-8"))
    except Exception:
        seen = {}
    today = datetime.date.today()
    seen = {u: d for u, d in seen.items() if (today - datetime.date.fromisoformat(d)).days <= ART_KEEP}
    have = {p.get("source") for v in store.values() for p in v}
    t0, out, total = time.time(), [], 0
    for code in sorted(LEADERS, key=lambda c: len(store.get(c, []))):
        if time.time() - t0 > ART_BUDGET:
            log.append("  · articles: time budget reached; the rest will be read on the next run")
            break
        country, leader, office, toks, since, hl, firms = LEADERS[code]
        lg = lang(code)
        cands = [it for it in pool
                 if (today - it["pub"]).days <= ART_LOOKBACK and it["pub"].isoformat() >= since
                 and it["link"] not in seen and it["link"] not in have
                 and has_name(it["title"], toks, code)
                 and (POLL_WORD.search(it["title"]) or re.search(A_WORDS[lg], it["title"], re.I)
                      or re.search(D_WORDS[lg], it["title"], re.I))
                 and not any(has_name(it["title"], v[3], c) for c, v in LEADERS.items() if c != code)]
        cands.sort(key=lambda it: it["pub"], reverse=True)
        cap = ART_CAP_DENSE if len(store.get(code, [])) >= 60 else ART_CAP
        n_read = n_new = tries = 0
        for it in cands:
            if n_read >= cap or tries >= 2 * cap or time.time() - t0 > ART_BUDGET:
                break
            tries += 1
            seen[it["link"]] = today.isoformat()
            url = la._decode(it["link"])
            if not url or url in have:
                continue
            try:
                text = it["title"] + "\n" + la._text(url)
            except Exception:
                continue
            n_read += 1
            done = set()
            for pos, sent in la._sentences(text):
                if not PCT.search(sent) or SUBGROUP.search(sent) or OFF_TOPIC.search(sent):
                    continue
                if any(r in sent.lower() for r in RIVALS.get(code, [])):
                    continue
                if any(has_name(sent, v[3], c) for c, v in LEADERS.items() if c != code):
                    continue
                if not (has_name(sent, toks, code) or re.search(r"(?<!\w)(?:" + GOV[lg] + r")", sent, re.I)):
                    continue
                ap, dp = readings(sent, lg)
                if ap is not None and not 3 <= ap <= 97:
                    ap = None
                if dp is not None and not 2 <= dp <= 97:
                    dp = None
                if ap is None and dp is None:
                    continue
                if ap is not None and dp is not None and ap + dp > 101.5:
                    dp = None
                firm = find_firm(text[max(0, pos - 400):pos + len(sent)], firms + REGIONAL)
                if not firm or firm in done:
                    continue
                done.add(firm)
                end = it["pub"] - datetime.timedelta(days=4)
                if end.isoformat() < since:
                    continue
                out.append((code, {"date": end.isoformat(), "firm": firm, "approve": ap, "disapprove": dp,
                                   "approx": True, "source": url, "origin": "news"}))
                n_new += 1
        total += n_read
        if cands:
            log.append(f"  · articles {code}: {n_read} read, {n_new} poll reading(s)")
    try:
        ART_SEEN.write_text(json.dumps(seen, indent=0, sort_keys=True), encoding="utf-8")
    except Exception:
        pass
    log.append(f"  · articles: {total} read in {time.time() - t0:.0f}s")
    return out


def _safe(fn, label, log, *a):
    try:
        return fn(*a)
    except Exception as e:
        log.append(f"  ! {label} crashed: {type(e).__name__}: {e}")
        return []


# ------------------------------------------------------------------------------------------- main
def main():
    args = sys.argv[1:]
    dry, rebuild = "--dry-run" in args, "--rebuild" in args
    data = json.loads(OUT.read_text(encoding="utf-8")) if OUT.exists() else {"countries": {}}
    store, log = {}, []
    for code, (country, leader, office, _, since, _, _) in LEADERS.items():
        blk = data["countries"].setdefault(code, {"polls": []})
        if blk.get("leader") and blk["leader"] != leader:
            blk["polls"] = []                         # new head of government: fresh series
        blk.update({"country": country, "leader": leader, "office": office, "since": since})
        store[code] = [p for p in blk["polls"] if p["date"] >= since and p.get("origin") != "manual"]
    for code in list(data["countries"]):
        if code not in LEADERS:
            del data["countries"][code]

    # hand-verified rows (europe_seed.json) replace scraped copies of the same poll
    if SEED.exists():
        seed = json.loads(SEED.read_text(encoding="utf-8")).get("countries", {})
        for code, rows in seed.items():
            if code not in store:
                continue
            for p in rows:
                if p["date"] < LEADERS[code][4]:
                    continue
                fk = re.sub(r"[^a-z0-9]", "", key(p["firm"]))
                t = datetime.date.fromisoformat(p["date"])
                store[code] = [q for q in store[code] if q.get("origin") == "manual" or not (
                    (q["firm"] == UNNAMED or re.sub(r"[^a-z0-9]", "", key(q["firm"])) == fk) and
                    q.get("approve") is not None and p.get("approve") is not None and
                    abs(q["approve"] - p["approve"]) <= 1.5 and
                    abs((datetime.date.fromisoformat(q["date"]) - t).days) <= 14)]
                store[code].append(dict(p, origin="manual"))

    added = 0
    if not rebuild:
        have = {p.get("source") for v in store.values() for p in v}
        for code in LEADERS:
            for p in _safe(src_wikipedia, f"{code} Wikipedia", log, code, log):
                if p["date"] >= LEADERS[code][4]:
                    added += add(code, p, store, log)
        for p in _safe(src_deutschlandtrend, "DeutschlandTrend", log, LEADERS["DE"][4], have, log):
            added += add("DE", p, store, log)
        for code, p in _safe(src_eurotrack, "EuroTrack", log, have, log):
            added += add(code, p, store, log)

        pool, seen = [], set()

        def take(items):
            for it in items:
                k = it["link"] or it["title"]
                if k not in seen:
                    seen.add(k)
                    pool.append(it)
        today = datetime.date.today()
        urls = [(code, u) for code in LEADERS for u in queries(code, "when:365d")]
        urls += [(None, rss_url(q, "when:365d", hl)) for q, hl in RANK_QUERIES]
        take(read_many(urls))
        # thin country (fewer than BACKFILL_MIN polls): read two years, two months at a time, every run
        for code in LEADERS:
            if len(store[code]) >= BACKFILL_MIN and code not in BACKFILL_ALWAYS:
                continue
            start = max(datetime.date.fromisoformat(LEADERS[code][4]), today - datetime.timedelta(days=730))
            slices, a = [], start
            while a < today:
                b = min(a + datetime.timedelta(days=61), today + datetime.timedelta(days=1))
                slices += [(code, u) for u in queries(code, f"after:{a.isoformat()}+before:{b.isoformat()}", firms=False)]
                a = b
            n0 = len(pool)
            take(read_many(slices))
            log.append(f"  · backfill Google News {code}: {len(pool) - n0} new headlines since {start}")
        log.append(f"  · Google News: {len(pool)} unique articles read")
        for it in sorted(pool, key=lambda x: x["pub"]):
            if is_multi(it):
                for code, p in parse_multi(it):
                    added += add(code, p, store, log)
                continue
            for code in LEADERS:
                p = parse_item(it, code)
                if p:
                    added += add(code, p, store, log)
        # full text of the press articles behind the headlines (polls described only in the body)
        for code, p in _safe(harvest_articles, "articles", log, pool, store, log):
            added += add(code, p, store, log)

    for code in store:
        prune_implausible(code, store[code], log)
    print("\n".join(log))
    from collections import Counter
    rep = [f"run {datetime.datetime.now(datetime.timezone.utc):%Y-%m-%d %H:%M} UTC · {added} new poll(s)", ""]
    for code, polls in store.items():
        c = Counter(p.get("origin", "?") for p in polls)
        rep.append(f"{code} {LEADERS[code][0]:<15} {len(polls):>3} polls  " +
                   ", ".join(f"{k} {v}" for k, v in sorted(c.items())))
    rep += ["", "log:"] + [l for l in log if "query failed" not in l][:400]
    if not dry:
        LOG.write_text("\n".join(rep) + "\n", encoding="utf-8")

    for code, polls in store.items():
        polls.sort(key=lambda p: p["date"])
        blk = data["countries"][code]
        blk["polls"] = polls
        blk["avg"] = {"approve": average(polls, "approve"), "disapprove": average(polls, "disapprove")}
    data["updated"] = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    data["method"] = ("Wikipedia poll tables, pollster releases (ARD-DeutschlandTrend, YouGov EuroTrack), press "
                      "articles in each country's language and multi-country rankings (Morning Consult, YouGov); "
                      "Gaussian-kernel average, 21-day bandwidth, firm-crowding weights.")
    print(f"{added} new poll(s).")
    if not dry:
        OUT.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main()
