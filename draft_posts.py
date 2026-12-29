#!/usr/bin/env python3
"""
draft_posts.py — writes this week's three Substack drafts from the monitor's data:

    posts/AAAA-MM-DD-argentina.md   every indicator in the monitor, governors and economy included
    posts/AAAA-MM-DD-latam.md       presidential ranking, then one chart + paragraph per country
    posts/AAAA-MM-DD-europa.md      ranking of European heads of government, then one chart + paragraph per country

Every number and every week-on-week / month-on-month change is filled in from the repo. Each chart
line is the Datawrapper address from datawrapper_charts.json: in Substack, paste it on its own line
and the live chart appears. The wording follows the author's house style (see the note above
argentina()): numbers and changes only, one interpretive sentence at most, link to the monitor.

Usage:  python draft_posts.py [--date AAAA-MM-DD]
"""

import sys, json, datetime, pathlib
import post_data as P

HERE = pathlib.Path(__file__).parent
STATE = HERE / "datawrapper_charts.json"
SIGN = "F.M.O."


def embed(key, state):
    s = state.get(key)
    if s and s.get("published") and s.get("embed"):
        return s["embed"]
    return f"[gráfico {key}: todavía no publicado en Datawrapper; ver datawrapper_log.txt]"


def trend_word(d, small=1.0):
    if d is None:
        return "sin comparación"
    if abs(d) < small:
        return "estable"
    return "en alza" if d > 0 else "en baja"


def ylist(xs):
    """'a, b y c' (Spanish list with 'y' before the last item)."""
    xs = list(xs)
    if not xs:
        return ""
    return xs[0] if len(xs) == 1 else ", ".join(xs[:-1]) + " y " + xs[-1]


def month_span(a, b):
    """'entre febrero y noviembre de 2026' (year once when both months share it). a, b: 'YYYY-MM'."""
    fa, fb = P.fmonth(a + "-15"), P.fmonth(b + "-15")
    if a[:4] == b[:4]:
        fa = fa.replace(f" de {a[:4]}", "")
    return f"entre {fa} y {fb}"


def month_only(m, today):
    """'noviembre' if the month is in the current year, else 'noviembre de 2025'. m: 'YYYY-MM'."""
    s = P.fmonth(m + "-15")
    return s.replace(f" de {today.year}", "") if m[:4] == str(today.year) else s


def poll_source(firm):
    """(name for the text, whether the figure is 'imagen positiva' rather than approval).
    Pollster labels in the data are partly in English and carry the metric in parentheses."""
    fav = False
    for tag in (" (imagen positiva)", " (favourability)"):
        if tag in firm:
            firm, fav = firm.replace(tag, ""), True
    if firm.startswith("Pollster not named"):
        return "una encuesta citada por la prensa", fav
    return firm, fav


# Women leaders (for 'lo'/'la' and 'la presidenta'); Europe adds its own in post_data.FEMALE
FEMALE = {"Claudia Sheinbaum", "Laura Fernández", "Keiko Fujimori", "Delcy Rodríguez", "Dina Boluarte",
          "Xiomara Castro", "Giorgia Meloni", "Mette Frederiksen", "Kristrún Frostadóttir"} | set(getattr(P, "FEMALE", ()))


def pts(x):
    """'1 punto' / '2,3 puntos' for a positive number of percentage points."""
    t = P.num(x, 1)
    return "1 punto" if t == "1,0" else f"{t.replace(',0', '')} puntos"


def country_paragraph(r, label=None, i=0):
    """One paragraph per leader, worded from what the numbers show: the 30-day move leads, the
    disapproval is mentioned only when it is consistent with the approval figure, and the latest
    poll is singled out when it sits well away from the average or when nothing new came in.
    label: how to name the leader in the first sentence (defaults to the name).
    i: position in the list; rotates the wording so consecutive countries don't read the same."""
    a, d, a30 = r["approve"], r["disapprove"], r["approve_30"]
    pron = "la" if r["president"] in FEMALE else "lo"
    Pron = pron.capitalize()
    name = label or r["president"]
    chg = None if a30 is None else a - a30
    A = P.pct(a)
    if chg is None:
        s = f"{name} promedia {A} de aprobación."
    elif abs(chg) < 1:
        s = [f"{name} se mantiene en {A} de aprobación, prácticamente igual que hace un mes.",
             f"{name} sigue en {A} de aprobación, sin cambios de peso en el último mes.",
             f"{name} promedia {A} de aprobación, estable respecto de hace un mes.",
             f"{name} conserva {A} de aprobación, casi lo mismo que hace un mes."][i % 4]
    elif chg >= 3:
        s = f"{name} sube {pts(chg)} en un mes y llega a {A} de aprobación."
    elif chg > 0:
        s = f"{name} mejora levemente: {A} de aprobación, {pts(chg)} más que hace un mes."
    elif chg <= -3:
        s = f"{name} cae {pts(-chg)} en un mes y queda en {A} de aprobación."
    else:
        s = f"{name} retrocede levemente: {A} de aprobación, {pts(-chg)} menos que hace un mes."
    if d is not None and a + d <= 102:
        if d >= 60:
            s += [f" El rechazo es alto: {P.pct(d)} {pron} desaprueba.",
                  f" Pesa más el rechazo: {pron} desaprueba el {P.pct(d)}.",
                  f" La desaprobación llega al {P.pct(d)}."][i % 3]
        elif d > a:
            s += [f" {Pron} desaprueba más gente de la que {pron} aprueba: {P.pct(d)}.",
                  f" La desaprobación ({P.pct(d)}) supera a la aprobación."][i % 2]
        else:
            s += f" {Pron} desaprueba el {P.pct(d)}."

    lp = r["last"]
    firm, fav = poll_source(lp["firm"])
    press = firm.startswith("una ")
    what = "de imagen positiva" if fav else "de aprobación"
    when = P.fdate(lp["date"])
    gap = lp["approve"] - a if lp.get("approve") is not None else 0
    if r["n_30"] == 0:
        src = "citada por la prensa" if press else f"de {firm}"
        s += f" No hubo encuestas nuevas en el último mes; la más reciente, {src}, es del {when}."
    elif abs(gap) >= 8:
        src = "citada por la prensa" if press else f"de {firm}"
        s += (f" La encuesta más reciente, {src} ({when}), {pron} ubica bastante "
              f"{'por encima' if gap > 0 else 'por debajo'} del promedio, con {P.pct(lp['approve'])} {what}.")
    else:
        tail = (f" y {P.pct(lp['disapprove'])} {'de imagen negativa' if fav else 'de desaprobación'}"
                if lp.get("disapprove") is not None else "")
        src = "Una encuesta citada por la prensa" if press else f"{firm}"
        s += f" {src} ({when}) {'le da' if not fav else 'le mide'} {P.pct(lp['approve'])} {what}{tail}."
    return s


def movers(rows):
    """Sentence naming the biggest 30-day rise and fall, or '' if nobody moved a full point."""
    ch = [(r["approve"] - r["approve_30"], r) for r in rows if r.get("approve_30") is not None]
    if not ch:
        return ""
    up, down = max(ch, key=lambda x: x[0]), min(ch, key=lambda x: x[0])
    bits = []
    if up[0] >= 1:
        bits.append(f"la mayor suba del último mes es la de {up[1]['president']} (+{pts(up[0])})")
    if down[0] <= -1:
        bits.append(f"la mayor caída, la de {down[1]['president']} (−{pts(-down[0])})")
    return (" " + "; ".join(bits)[0].upper() + "; ".join(bits)[1:] + ".") if bits else ""


PAGES = "https://franciscolivero.github.io/ArgentinaPoliticalMonitor/"
MONITOR_AR = PAGES + "index.html"
MONITOR_LATAM = "https://franciscolivero.github.io/ArgentinaPoliticalMonitor/latam.html"
MONITOR_EUROPE = PAGES + "europe.html"
MONITOR_ECO = PAGES + "economy.html"

# House style (from the author's edits to the first edition):
#   * plain title, no date in it and no "Actualizado…" line; the date goes in the sign-off
#   * state the number, the change and nothing else: no methodological caveats, no
#     rhetorical flourishes ("todavía no tiene dueño", "conviene leerlo como un techo")
#   * one interpretive sentence is allowed where the data invite it (a technical tie in the runoff)
#   * country-by-country paragraphs (Latin America, Europe) are worded from the data: the 30-day move
#     leads, the wording rotates so consecutive countries don't read the same, and the latest poll is
#     singled out only when it sits 8+ points from the average (country_paragraph)
#   * close with the link to the monitor and "F.M.O., <fecha>"


def rel(v, up="por encima", down="por debajo"):
    return f"{P.pct(abs(v), 1)} {up if v > 0 else down}"


def rose(v, up="subió", down="cayó"):
    return f"{up if v > 0 else down} {P.pct(abs(v), 1)}" if abs(v) >= 0.05 else "no cambió"


def bcra_section(b, today, w, img):
    """Central bank series of economy.html: dollar, reserves, external sector and credit."""
    mon = lambda m: month_only(m, today)
    whole = lambda v: f"{round(v):,}".replace(",", ".")
    bn = lambda v: P.num(abs(v) / 1000, 1)
    usd, res, buy, bal, cr = (b[k] for k in ("dollar", "reserves", "purchases", "balance", "credit"))
    back = lambda d, n: (datetime.date.fromisoformat(d) - datetime.timedelta(days=n)).isoformat()

    w("### Dólar y reservas")
    w("")
    d, v = usd["dates"][-1], usd["wholesale"]
    ch = lambda n: (v[-1] / P.at(usd["dates"], v, back(d, n)) - 1) * 100
    w(f"El dólar oficial mayorista cerró a {whole(v[-1])} pesos el {P.fdate(d)} y el minorista, a {whole(usd['retail'][-1])}. "
      f"En 30 días el mayorista {rose(ch(30))}; en un año {rose(ch(365))}.")
    img("dollar", "Dólar oficial, minorista y mayorista")
    d, g = res["dates"][-1], res["gross"]
    df = g[-1] - P.at(res["dates"], g, back(d, 30))
    n, m = buy["net"], buy["dates"]
    side = lambda x: f"{'compró' if x >= 0 else 'vendió'} {whole(abs(x))} millones"
    w(f"Las reservas brutas del Banco Central eran de {whole(g[-1])} millones de dólares el {P.fdate(d)}, "
      f"{whole(abs(df))} millones {'más' if df >= 0 else 'menos'} que 30 días antes.")
    img("reserves", "Reservas internacionales del Banco Central")
    year = sum(x for k, x in zip(m, n) if k[:4] == m[-1][:4])
    w(f"En {mon(m[-1])}, hasta el día {int(buy['through'][8:])}, el Banco Central {side(n[-1])} de dólares netos. En "
      f"{mon(m[-2])} {side(n[-2])}. En lo que va de {m[-1][:4]} {side(year)}.")
    img("purchases", "Compras netas de dólares del Banco Central")

    w("### Sector externo")
    w("")
    t = lambda k: bal[k + "_12m"][-1]
    sign = lambda x: "un superávit" if x >= 0 else "un déficit"
    w(f"En los doce meses hasta {mon(bal['dates'][-1])}, la cuenta corriente del balance cambiario tuvo {sign(t('current'))} de "
      f"{whole(abs(t('current')))} millones de dólares, contra {sign(bal['current_12m'][-13])} de "
      f"{whole(abs(bal['current_12m'][-13]))} millones un año antes. Los bienes dejaron un saldo de {P.num(t('goods') / 1000, 1)} mil "
      f"millones; los servicios, de {P.num(t('services') / 1000, 1)}, y los intereses y utilidades, de {P.num(t('income') / 1000, 1)}.")
    img("external", "Cuenta corriente del balance cambiario, acumulado de 12 meses")
    c = [-x for x in bal["cash"]]
    net = lambda x: f"{'compró' if x >= 0 else 'vendió'} {bn(x)} mil millones de dólares netos"
    w(f"El sector privado {net(c[-1])} en {mon(bal['dates'][-1])} para ahorrar o invertir en el exterior. En doce meses "
      f"{net(sum(c[-12:]))}, contra {P.num(sum(c[-24:-12]) / 1000, 1)} mil millones en los doce anteriores.")
    img("demand", "Compra neta de dólares del sector privado")

    w("### Crédito")
    w("")
    r = cr["real"]
    w(f"Descontada la inflación, en {mon(cr['dates'][-1])} el crédito en pesos al sector privado estaba {rel(r[-1] - 100)} de "
      f"noviembre de 2023. En el último año {rose((r[-1] / r[-13] - 1) * 100)}.")
    img("credit", "Crédito en pesos al sector privado, descontada la inflación")


def economy_section(e, today, w):
    """'La economía': one paragraph and one image per topic of economy.html. The images come from
    make_post_images.py, not Datawrapper."""
    def img(key, alt):
        w("")
        w(f"![{alt}]({PAGES}post_images/ar-eco-{key}.png?v={today.isoformat()})")
        w("")
    mon = lambda m: month_only(m, today)
    c, wa, em, x, po, ic = (e[k] for k in ("cpi", "wages", "emae", "exports", "poverty", "icc"))

    w("## La economía")
    w("")
    w("### Precios")
    w("")
    w(f"La inflación de {mon(c['dates'][-1])} fue de {P.pct(c['general_mom'][-1], 1)}, contra "
      f"{P.pct(c['general_mom'][-2], 1)} en {mon(c['dates'][-2])}, y suma {P.pct(c['general_yoy'][-1], 1)} en doce meses. "
      f"Los servicios aumentaron {P.pct(c['services_mom'][-1], 1)} y los bienes, {P.pct(c['goods_mom'][-1], 1)}; en un año, "
      f"{P.pct(c['services_yoy'][-1], 1)} y {P.pct(c['goods_yoy'][-1], 1)}.")
    img("prices", "Inflación mensual de bienes y de servicios")

    w("### Salarios")
    w("")
    pr, pu, inf = wa["private_real"], wa["public_real"], [(d, v) for d, v in zip(wa["dates"], wa["informal_real"]) if v]
    y = lambda s: (s[-1] / s[-13] - 1) * 100
    w(f"Descontada la inflación, en {mon(wa['dates'][-1])} el salario privado registrado estaba {rel(pr[-1] - 100)} "
      f"de noviembre de 2023 y el público, {rel(pu[-1] - 100)}. En el último año, el privado {rose(y(pr))} y el público "
      f"{rose(y(pu))}. El salario informal, medido hasta {mon(inf[-1][0])}, estaba {rel(inf[-1][1] - 100)} de ese nivel.")
    img("wages", "Poder de compra del salario por tipo de empleo")

    w("### Actividad")
    w("")
    sec = P.sectors_now(e)
    n_up = sum(1 for _, v in sec if v >= 0.05)
    named = lambda rows: ylist(f"{n} ({'+' if v > 0 else '−'}{P.pct(abs(v), 1)})" for n, v in rows)
    m = em["mom"][-1]
    w(f"La actividad económica {rose(em['yoy'][-1])} en {mon(em['dates'][-1])} contra el mismo mes del año anterior y "
      f"{rose(m)} contra {mon(em['dates'][-2])}. Crecieron {n_up} de los {len(sec)} sectores. Los de mejor desempeño fueron "
      f"{named(sec[:2])}; los de peor, {named(reversed(sec[-2:]))}.")
    img("sectors", "Actividad económica por sector, variación interanual")

    w("### Exportaciones")
    w("")
    names = ("agro", "industry", "energy", "mining", "undisclosed")
    tot = lambda i: sum(x[k + "_12m"][i] for k in names)
    usd = lambda v: f"{round(v / 100) * 100:,}".replace(",", ".")      # 104068.5 -> 104.100
    b = lambda k: usd(x[k + "_12m"][-1])
    ch = (tot(-1) / tot(-13) - 1) * 100
    w(f"En los doce meses hasta {mon(x['dates'][-1])} se exportaron bienes por {usd(tot(-1))} millones de "
      f"dólares, {P.pct(abs(ch), 1)} {'más' if ch > 0 else 'menos'} que un año antes. El agro aportó {b('agro')} millones; "
      f"la industria, {b('industry')}; el petróleo y la energía, {b('energy')}, y la minería, {b('mining')}. Otros "
      f"{b('undisclosed')} millones figuran sin sector, porque el INDEC reserva ese dato.")
    img("exports", "Exportaciones de bienes por sector, acumulado de 12 meses")

    b = P.bcra()
    if b:
        bcra_section(b, today, w, img)

    w("### Pobreza")
    w("")
    s = lambda d: f"{'primer' if d.endswith('1') else 'segundo'} semestre de {d[:4]}"
    P_, I_ = po["poverty"], po["indigence"]
    w(f"La pobreza alcanzó al {P.pct(P_[-1], 1)} de las personas en el {s(po['dates'][-1])}, contra {P.pct(P_[-2], 1)} en el "
      f"semestre anterior y {P.pct(P_[-3], 1)} un año antes. La indigencia fue de {P.pct(I_[-1], 1)}, contra "
      f"{P.pct(I_[-2], 1)} en el semestre anterior.")
    img("poverty", "Pobreza e indigencia por semestre")

    w("### Confianza del consumidor")
    w("")
    n = ic["national"]
    w(f"El Índice de Confianza del Consumidor de la Di Tella fue de {P.num(n[-1], 1)} puntos en {mon(ic['dates'][-1])}, contra "
      f"{P.num(n[-2], 1)} en {mon(ic['dates'][-2])} y {P.num(n[-13], 1)} un año antes.")
    img("icc", "Índice de Confianza del Consumidor")
    w(f"Todas las series están en [el monitor económico]({MONITOR_ECO}).")
    w("")


def argentina(today, state):
    L = []
    w = L.append
    t30 = P.ago(30, today)
    _, ap = P.approval()
    A = ap["avg"]
    a_now, d_now = A["approve"][-1], A["disapprove"][-1]
    a_30 = P.at(A["dates"], A["approve"], t30)
    new_polls = sorted([p for p in ap["polls"] if p["date"] >= t30], key=lambda p: p["date"])
    _, ro = P.runoff()
    m_now, k_now = ro["milei"][-1], ro["kicillof"][-1]
    m_30, k_30 = P.at(ro["dates"], ro["milei"], t30), P.at(ro["dates"], ro["kicillof"], t30)
    _, es = P.espacio(["La Libertad Avanza"])
    sp = {k: v["avg"] for k, v in es["spaces"].items()}

    def esv(name, when=None):
        a = sp.get(name, {"dates": [], "values": []})
        if when is None:
            return a["values"][-1] if a["values"] else None
        return P.at(a["dates"], a["values"], when)
    _, _, icg = P.icg()
    idx = icg["index"]
    i_now, i_prev = idx[-1], idx[-2]
    comp = icg["components"]
    _, reg = P.icg_votes(i_now["value"])
    _, pres, maxm = P.icg_by_president()
    at_m = {P.PRES_ES.get(k, k): v.get(maxm) for k, v in pres.items() if v.get(maxm) is not None}
    _, cands = P.polymarket()
    _, govs, gmonth = P.governors()

    w("# Monitor Electoral Argentina 2027")
    w("")
    eco = P.economy()
    n_facts = 5 + bool(P.load("forecast_sim.json") or P.load("forecast_ar.json")) + bool(eco)
    w(f"## La foto en {('cinco', 'seis', 'siete')[n_facts - 5]} números")
    w("")
    w(f"- Aprobación de Milei: {P.pct(a_now, 1)} ({P.delta(a_now, a_30)} en 30 días); desaprobación {P.pct(d_now, 1)}.")
    w(f"- Ballotage Milei–Kicillof: {P.pct(m_now, 1)} a {P.pct(k_now, 1)} en el promedio de encuestas.")
    w(f"- Primera vuelta por espacio: LLA {P.pct(esv('La Libertad Avanza'), 1)}, peronismo "
      f"{P.pct(esv('Peronismo'), 1)}, indecisos {P.pct(esv('Sin definir'), 1)}.")
    w(f"- Confianza en el gobierno (UTDT): {P.num(i_now['value'])} en {P.fmonth(i_now['date'])} "
      f"({P.delta(i_now['value'], i_prev['value'], 2, '')} contra el mes anterior).")
    if cands:
        w(f"- Polymarket: {cands[0]['name']} {P.pct(cands[0]['points'][-1][1])} de probabilidad de ganar en 2027.")
    _, FA = P.forecast_ar()
    FS, FB = (FA or {}).get("sim"), (FA or {}).get("blend")
    if FS or FB:
        bits = []
        if FS:
            bits.append(f"{P.pct(100 * FS['latest']['p'])} de chances de ganar en 2027 según el modelo de simulación")
        if FB:
            bits.append(f"{P.pct(100 * FB['latest']['p'])} según el modelo combinado")
        w(f"- Pronóstico: Milei tiene {' y '.join(bits)}.")
    if eco:
        bc = P.bcra()
        usd = f"; dólar mayorista a {round(bc['dollar']['wholesale'][-1]):,} pesos".replace(",", ".") if bc else ""
        w(f"- Economía: inflación de {P.pct(eco['cpi']['general_mom'][-1], 1)} en "
          f"{month_only(eco['cpi']['dates'][-1], today)}{usd}; pobreza de {P.pct(eco['poverty']['poverty'][-1], 1)}.")
    w("")

    if FS or FB:
        w("## El pronóstico")
        w("")
        if FS:
            L0, s30 = FS["latest"], FS["series"]
            p30 = P.at(s30["date"], s30["p"], t30)
            txt = (f"El modelo de simulación le asigna a Milei un {P.pct(100 * L0['p'])} de chances de ganar"
                   + (f" ({P.delta(100 * L0['p'], 100 * p30, 0)} en 30 días)" if p30 is not None else "") + ". "
                   f"Simula {FS['n_sims']:,}".replace(",", ".") + " veces la elección con sus dos vueltas: "
                   f"Milei gana en primera vuelta en el {P.pct(100 * L0['p_first_round_win'])} de los casos y hay "
                   f"ballotage en el {P.pct(100 * L0['p_runoff'])}"
                   + (f"; de esos ballotages, gana el {P.pct(100 * L0['p_win_runoff_if_held'])}"
                      if L0.get("p_win_runoff_if_held") is not None else "")
                   + f". Si LLA y el PRO compitieran juntos, su chance "
                   f"subiría a {P.pct(100 * L0['p_alliance'])}.")
            w(txt)
            w("")
        if FB:
            L1 = FB["latest"]
            model = P.load("forecast_latam_model.json") or {}
            txt = (f"El modelo combinado, que promedia encuestas, fundamentales y mercado, le da {P.pct(100 * L1['p'])}. "
                   f"Las encuestas del ballotage le dan {P.pct(100 * L1['p_polls'])}")
            if L1.get("p_fund") is not None:
                txt += (f"; los fundamentales, un modelo de machine learning entrenado con {model.get('n', '—')} "
                        f"elecciones presidenciales latinoamericanas, {P.pct(100 * L1['p_fund'])}")
            if L1.get("p_market") is not None:
                txt += f"; Polymarket, {P.pct(100 * L1['p_market'])}"
            w(txt + ".")
            w("")
        w(embed("ar-forecast", state))
        w("")

    w("## La aprobación de Milei")
    w("")
    move = a_now - a_30 if a_30 is not None else None
    if move is None:
        then = ""
    elif abs(move) < 1:
        then = f" Hace un mes estaba en {P.pct(a_30, 1)}: prácticamente sin cambios."
    else:
        then = (f" Hace un mes estaba en {P.pct(a_30, 1)}: {'sube' if move > 0 else 'baja'} "
                f"{P.num(abs(move), 1)} puntos.")
    w(f"El promedio ubica la aprobación de la gestión en {P.pct(a_now, 1)} y la desaprobación en "
      f"{P.pct(d_now, 1)}, un saldo neto de {P.num(a_now - d_now, 1)} puntos.{then}")
    w("")
    w(embed("ar-approval", state))
    w("")
    if new_polls:
        lst = "; ".join(f"{poll_source(p['firm'])[0]} ({P.pct(p['approve'])} aprueba"
                        + (f", {P.pct(p['disapprove'])} desaprueba" if p.get("disapprove") is not None else "") + ")"
                        for p in new_polls[-6:])
        n = len(new_polls)
        w(f"{'Entró 1 encuesta' if n == 1 else f'Entraron {n} encuestas'} en los últimos 30 días: {lst}.")
        w("")

    w("## Milei contra Kicillof")
    w("")
    gap = m_now - k_now
    txt = (f"En un ballotage hipotético el promedio da {P.pct(m_now, 1)} a {P.pct(k_now, 1)}, una diferencia de "
           f"{P.num(abs(gap), 1)} puntos. " + ("No cambió en el último mes." if (m_30, k_30) == (m_now, k_now)
           else f"Hace un mes era {P.pct(m_30, 1)} a {P.pct(k_30, 1)}."))
    if abs(gap) < 3:
        txt += " Es un empate técnico."
    w(txt)
    w("")
    w(embed("ar-runoff", state))
    w("")

    w("## La primera vuelta, por espacio")
    w("")
    und, und30 = esv("Sin definir"), esv("Sin definir", t30)
    verb = "suben" if (und is not None and und30 is not None and und > und30 + 0.05) else (
        "bajan" if (und is not None and und30 is not None and und < und30 - 0.05) else "se ubican")
    w(f"Agrupando por espacio, La Libertad Avanza promedia {P.pct(esv('La Libertad Avanza'), 1)} "
      f"({P.delta(esv('La Libertad Avanza'), esv('La Libertad Avanza', t30))}) y el peronismo "
      f"{P.pct(esv('Peronismo'), 1)} ({P.delta(esv('Peronismo'), esv('Peronismo', t30))}). Los indecisos {verb} "
      f"{'en ' if verb == 'se ubican' else 'a '}{P.pct(und, 1)} ({P.delta(und, und30)}).")
    w("")
    w(embed("ar-espacio", state))
    w("")
    w(f"Si se suma el PRO, el bloque LLA + PRO llega a {P.pct(esv('Alianza LLA+PRO'), 1)}.")
    w("")
    w(embed("ar-alianza", state))
    w("")

    w("## Confianza en el gobierno")
    w("")
    w(f"El Índice de Confianza en el Gobierno de la Di Tella fue de {P.num(i_now['value'])} en "
      f"{P.fmonth(i_now['date'])}, contra {P.num(i_prev['value'])} el mes anterior.")
    w("")
    w(embed("ar-icg", state))
    w("")
    parts = []
    for k, v in comp["series"].items():
        parts.append((P.COMP_ES.get(k, k), v[-1], v[-1] - v[-2] if len(v) > 1 else None))
    parts.sort(key=lambda x: x[2] if x[2] is not None else 0)
    w("Por componentes: " + "; ".join(
        f"{n} {P.num(v)} ({'sin cambios' if d is None or abs(d) < 0.005 else ('+' if d > 0 else '−') + P.num(abs(d))})"
        for n, v, d in parts) + ".")
    w("")
    w(embed("ar-icg-comp", state))
    w("")
    others = {k: v for k, v in at_m.items() if k != "Milei"}
    above = sorted(k for k, v in others.items() if v > at_m.get("Milei", 0))
    below = sorted(set(others) - set(above))
    if below and above:
        rel = f"por encima de {ylist(below)}, y por debajo de {ylist(above)}"
    elif below:
        rel = f"por encima de todos sus antecesores ({ylist(below)})"
    else:
        rel = f"por debajo de todos sus antecesores ({ylist(above)})"
    w(f"En su mes {maxm} de gestión, Milei está en {P.num(at_m.get('Milei'))}: {rel} en el mismo punto de "
      f"sus mandatos.")
    w("")
    w(embed("ar-icg-pres", state))
    w("")
    alliance = esv("Alianza LLA+PRO")
    refs = [x for x in (alliance, a_now) if x is not None]
    if refs and all(abs(reg["fitted"] - x) <= 4 for x in refs):
        cmp = ("Son números parecidos a los del bloque LLA+PRO en la intención de voto y a la aprobación "
               "presidencial.")
    elif refs and all(reg["fitted"] > x for x in refs):
        cmp = (f"Es más de lo que hoy muestran el bloque LLA+PRO ({P.pct(alliance, 1)}) y la aprobación "
               f"presidencial ({P.pct(a_now, 1)}).")
    elif refs and all(reg["fitted"] < x for x in refs):
        cmp = (f"Es menos de lo que hoy muestran el bloque LLA+PRO ({P.pct(alliance, 1)}) y la aprobación "
               f"presidencial ({P.pct(a_now, 1)}).")
    else:
        cmp = (f"Para comparar, el agregado LLA+PRO está en {P.pct(alliance, 1)} y la aprobación presidencial "
               f"en {P.pct(a_now, 1)}.")
    w(f"¿Cuánto vale ese número en votos? Desde 2005, el ICG del mes de la elección multiplicado por 20 "
      f"anticipa razonablemente el voto del oficialismo (r = {P.num(reg['r'])} en once elecciones). Con el ICG "
      f"actual, el voto implícito es {P.pct(reg['implied'], 1)} y la recta de ajuste lo lleva a "
      f"{P.pct(reg['fitted'], 1)}. {cmp}")
    w("")
    w(embed("ar-icg-votes", state))
    w("")

    if cands:
        w("## Lo que dicen los mercados")
        w("")
        bits = []
        for c in cands:
            pts = c["points"]
            old = P.at([p[0] for p in pts], [p[1] for p in pts], t30)
            bits.append(f"{c['name']} {P.pct(pts[-1][1])} ({P.delta(pts[-1][1], old, 0)})")
        w("En Polymarket, la probabilidad de ganar en 2027 (y su cambio en 30 días): " + "; ".join(bits) + ".")
        w("")
        w(embed("ar-polymarket", state))
        w("")

    if govs:
        top, bot = govs[:3], govs[-3:]
        ch = sorted([(g, g["pos"] - g["prev"]) for g in govs if g["prev"] is not None], key=lambda x: x[1])
        avg = sum(g["pos"] for g in govs) / len(govs)
        withprev = [g for g in govs if g["prev"] is not None]
        pavg = sum(g["prev"] for g in withprev) / len(withprev) if withprev else None
        kic = next((g for g in govs if "Kicillof" in g["gov"]), None)
        w("## Los gobernadores")
        w("")
        w(f"En el ranking de CB de {str(gmonth).lower().replace(' 20', ' de 20')}, la imagen positiva promedio de los "
          f"{len(govs)} gobernadores es {P.pct(avg, 1)} ({P.delta(avg, pavg)}). Arriba están " +
          ylist(f"{g['gov']} ({g['prov']}, {P.pct(g['pos'], 1)})" for g in top) + "; abajo, " +
          ylist(f"{g['gov']} ({g['prov']}, {P.pct(g['pos'], 1)})" for g in reversed(bot)) + ".")
        w("")
        w(embed("ar-governors", state))
        w("")
        line = ""
        if ch:
            line = (f"La mayor suba fue la de {ch[-1][0]['gov']} ({P.delta(ch[-1][0]['pos'], ch[-1][0]['prev'])}) "
                    f"y la mayor caída, la de {ch[0][0]['gov']} ({P.delta(ch[0][0]['pos'], ch[0][0]['prev'])}).")
        if kic:
            line += (f" Kicillof, el principal candidato opositor en las encuestas nacionales, tiene "
                     f"{P.pct(kic['pos'], 1)} de imagen positiva en su propia provincia, puesto "
                     f"{govs.index(kic) + 1} de {len(govs)}.")
        if line:
            w(line.strip())
            w("")

    _, ev = P.prov_evolution()
    if ev and len(ev["months"]) >= 2:
        S, D = ev["summary"], ev["data"]
        f, l = S[0], S[-1]
        a, b = f["month"], l["month"]
        provs = sorted({k[2] for k in D if k[0] == b and k[1] == "Milei"})
        ch = sorted(((D[(b, "Milei", q)][0] - D[(a, "Milei", q)][0]), q) for q in provs if (a, "Milei", q) in D)
        fell = sum(1 for d, _ in ch if d < -0.05)
        mlong = lambda m: P.fmonth(m + "-15")
        w("## Milei, Kicillof y Bullrich en las provincias")
        w("")
        w(f"CB mide la imagen de los principales dirigentes nacionales en cada provincia. "
          f"{month_span(a, b)[0].upper() + month_span(a, b)[1:]}, la imagen positiva de Milei bajó en {fell} de los "
          f"{len(provs)} distritos; en promedio pasó de "
          f"{P.pct(f['Milei'], 1)} a {P.pct(l['Milei'], 1)}, mientras la de Kicillof se mantuvo cerca de "
          f"{P.pct(l['Kicillof'], 1)}. Las caídas más fuertes de Milei fueron en " +
          ylist([f"{P.PROV_SHORT.get(q, q)} ({P.num(d, 1)} pp)" for d, q in ch[:3]]) + "." +
          (f" Casi toda esa baja se produjo antes de {month_only(S[1]['month'], today)}: desde entonces su promedio se movió "
           f"{P.delta(l['Milei'], S[1]['Milei'])}." if len(S) > 2 and abs(l["Milei"] - S[1]["Milei"]) < 2 else ""))
        w("")
        w(f"![Imagen positiva de Milei, Kicillof y Bullrich, provincia por provincia]({PAGES}post_images/"
          f"ar-prov-small-multiples.png?v={today.isoformat()})")
        w("")
        w(embed("ar-prov-shift", state))
        w("")
        line = (f"En {month_only(a, today)} Milei tenía mejor imagen que Kicillof en {f['milei_ahead']} de los "
                f"{f['n']} distritos; en {month_only(b, today)}, en {l['milei_ahead']}.")
        if l.get("Bullrich") is not None:
            better = [q for q in provs if (b, "Bullrich", q) in D and D[(b, "Bullrich", q)][0] > D[(b, "Milei", q)][0]]
            line += (f" Patricia Bullrich, medida por primera vez, promedia {P.pct(l['Bullrich'], 1)} y supera a Milei en "
                     f"{len(better)} distritos, entre ellos " + ylist([P.PROV_SHORT.get(q, q) for q in better[:3]]) + ".")
        w(line)
        w("")

    if eco:
        economy_section(eco, today, w)

    w(f"Los datos completos, con cada encuesta y su fuente, están en [el monitor]({MONITOR_AR}).")
    w("")
    w(f"F.M.O., {P.fdate(today.isoformat())} de {today.year}")
    return "\n".join(L)


def latam(today, state):
    rows = P.latam()
    L = []
    w = L.append
    w("# Monitor de Aprobación Presidencial en América Latina")
    w("")
    w("## El ranking")
    w("")
    w(embed("latam-ranking", state))
    w("")
    if rows:
        best, worst = rows[0], rows[-1]
        pos_ar = next((i + 1 for i, r in enumerate(rows) if r["code"] == "AR"), None)
        w(f"{best['president']} encabeza el ranking con {P.pct(best['approve'])} y {worst['president']} lo "
          f"cierra con {P.pct(worst['approve'])}."
          + (f" Milei está en el puesto {pos_ar} de {len(rows)}." if pos_ar else "")
          + movers([r for r in rows if r["code"] != "AR"]))
        w("")
    _, FL = P.forecast_latam()
    if FL and FL.get("forecasts"):
        fr = FL["forecasts"]
        mdl = FL["model"]
        w("## El pronóstico")
        w("")
        w(embed("latam-forecast", state))
        w("")
        w(f"Con la aprobación actual, el modelo le da al oficialismo de {P.COUNTRY_ES.get(fr[0]['country'], fr[0]['country'])} "
          f"la mayor chance de retener la presidencia ({P.pct(100 * fr[0]['p'])}, elección de {fr[0]['next_election'][:4]}) y al de "
          f"{P.COUNTRY_ES.get(fr[-1]['country'], fr[-1]['country'])} la menor ({P.pct(100 * fr[-1]['p'])}). "
          f"El modelo se entrenó con {mdl['n']} elecciones presidenciales latinoamericanas desde 2000 y, fuera de muestra, "
          f"acierta el resultado en {P.pct(100 * mdl['loo']['accuracy'])} de los casos.")
        w("")
    w("## País por país")
    w("")
    for i, r in enumerate(x for x in rows if x["code"] != "AR"):
        lp = r["last"]
        w(f"### {r['country']}")
        w("")
        w(embed(f"latam-{r['code'].lower()}", state))
        w("")
        w(country_paragraph(r, i=i))
        w("")
    w(f"Los datos completos, con cada encuesta y su fuente, están en [el monitor]({MONITOR_LATAM}).")
    w("")
    w(f"F.M.O., {P.fdate(today.isoformat())} de {today.year}")
    return "\n".join(L)


def europe(today, state):
    rows = P.europe()
    L = []
    w = L.append
    w("# Monitor de Aprobación de Gobiernos en Europa")
    w("")
    if not rows:
        w("Todavía no hay datos de Europa en el repositorio (europe_approval.json). "
          "Corré la acción “Update Europe approval” y volvé a generar el borrador.")
        return "\n".join(L)
    w("## El ranking")
    w("")
    w(embed("europe-ranking", state))
    w("")
    best, worst = rows[0], rows[-1]
    w(f"{best['president']} encabeza el ranking con {P.pct(best['approve'])} y {worst['president']} lo "
      f"cierra con {P.pct(worst['approve'])}." + movers(rows))
    w("")
    w("## País por país")
    w("")
    for i, r in enumerate(rows):
        w(f"### {r['country']}")
        w("")
        w(embed(f"europe-{r['code'].lower()}", state))
        w("")
        # name the office on first mention: "El canciller Friedrich Merz ..."
        art = "La" if r["office"].endswith("a") else "El"
        w(country_paragraph(r, label=f"{art} {r['office']} {r['president']}", i=i))
        w("")
    w(f"Los datos completos, con cada encuesta y su fuente, están en [el monitor]({MONITOR_EUROPE}).")
    w("")
    w(f"F.M.O., {P.fdate(today.isoformat())} de {today.year}")
    return "\n".join(L)


def main():
    args = sys.argv[1:]
    today = (datetime.date.fromisoformat(args[args.index("--date") + 1]) if "--date" in args
             else datetime.date.today())
    state = json.loads(STATE.read_text(encoding="utf-8")) if STATE.exists() else {}
    out = HERE / "posts"
    out.mkdir(exist_ok=True)
    for name, fn in (("argentina", argentina), ("latam", latam), ("europa", europe)):
        p = out / f"{today.isoformat()}-{name}.md"
        p.write_text(fn(today, state) + "\n", encoding="utf-8")
        print(f"wrote {p.relative_to(HERE)}")


if __name__ == "__main__":
    main()
