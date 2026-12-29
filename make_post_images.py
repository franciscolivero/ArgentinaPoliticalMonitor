#!/usr/bin/env python3
"""
make_post_images.py — static images for the Substack posts, for charts Datawrapper cannot draw.

  post_images/ar-prov-small-multiples.png
      Positive image of Milei, Kicillof and Bullrich in each of the 24 districts, one panel per
      province, every CB measurement (provincial_image_CB.csv). Same design as the province grid
      on governors.html: panels ordered by Milei's latest reading, shared 0–70% scale.

  post_images/ar-eco-{prices,wages,sectors,exports,poverty,icc}.png
  post_images/ar-eco-{dollar,reserves,purchases,external,demand,credit}.png
      Economy section of the Argentina post, from economy.json and bcra.json; same series as economy.html.

Run by the "Substack charts and drafts" workflow; the drafts link the image by its GitHub Pages
address, so it can be pasted into Substack straight from the draft.
"""

import datetime
import pathlib
import matplotlib
matplotlib.use("Agg")
import matplotlib.dates as mdates
import matplotlib.pyplot as plt
from matplotlib import font_manager

import post_data as P

HERE = pathlib.Path(__file__).parent
OUT = HERE / "post_images"
COL = {"Milei": "#6B3FA0", "Kicillof": "#2F6FA8", "Bullrich": "#C9962B"}
INK, MUTED, GRID, LINE = "#0F2238", "#5B6B7C", "#EEF1F5", "#DDE3EA"
SHORT = {"Buenos Aires": "Buenos Aires (prov.)", "Santiago del Estero": "Sgo. del Estero",
         "Tierra del Fuego": "T. del Fuego"}
MES = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"]


def font():
    have = {f.name for f in font_manager.fontManager.ttflist}
    for name in ("Archivo", "Inter", "DejaVu Sans"):
        if name in have:
            return name
    return "sans-serif"


def small_multiples(path):
    data, months = P.provincial_image()
    if not months:
        return False
    last = months[-1]
    provs = sorted({k[2] for k in data if k[0] == last and k[1] == "Milei"},
                   key=lambda p: -data[(last, "Milei", p)][0])
    X = [int(m[5:7]) for m in months]
    plt.rcParams.update({"font.family": font(), "font.size": 10})
    cols, rows = 6, (len(provs) + 5) // 6
    fig, axes = plt.subplots(rows, cols, figsize=(14, 2.55 * rows + 1.5), sharex=True, sharey=True)
    fig.patch.set_facecolor("white")
    for i, ax in enumerate(axes.flat):
        if i >= len(provs):
            ax.axis("off")
            continue
        p = provs[i]
        for who, c in COL.items():
            pts = [(x, data[(m, who, p)][0]) for x, m in zip(X, months) if (m, who, p) in data]
            if not pts:
                continue
            xs, ys = zip(*pts)
            if len(pts) > 1:
                ax.plot(xs, ys, color=c, lw=2.2, marker="o", ms=4, zorder=3)
            else:
                ax.plot(xs, ys, color=c, lw=0, marker="D", ms=7.5, zorder=4)
        ax.set_ylim(0, 70)
        ax.set_xlim(X[0] - 0.6, X[-1] + 0.6)
        ax.set_yticks([0, 20, 40, 60])
        ax.set_yticklabels(["0", "20%", "40%", "60%"])
        ax.set_xticks(X)
        ax.set_xticklabels([MES[x - 1] for x in X])
        ax.grid(axis="y", color=GRID, lw=1)
        ax.set_axisbelow(True)
        for s in ("top", "right", "left"):
            ax.spines[s].set_visible(False)
        ax.spines["bottom"].set_color(LINE)
        ax.tick_params(colors=MUTED, length=0, labelsize=9)
        ax.set_title(SHORT.get(p, p), loc="left", fontsize=11.5, fontweight="bold", color=INK, pad=6)
    first, lastm = months[0], months[-1]
    fig.text(0.012, 0.985, "Imagen positiva de Milei, Kicillof y Bullrich, provincia por provincia",
             fontsize=17, fontweight="bold", color=INK, va="top")
    sub = (f"CB Consultora, {MES[int(first[5:7]) - 1].lower()}. {first[:4]} a {MES[int(lastm[5:7]) - 1].lower()}. "
           f"{lastm[:4]}. Provincias ordenadas por la imagen de Milei en la última medición; Bullrich se midió "
           f"por primera vez en noviembre.")
    fig.text(0.012, 0.952, sub, fontsize=10.5, color=MUTED, va="top")
    x = 0.012
    for who, c in COL.items():
        fig.text(x, 0.925, "■", color=c, fontsize=12, va="top")
        fig.text(x + 0.014, 0.925, {"Milei": "Javier Milei", "Kicillof": "Axel Kicillof",
                                    "Bullrich": "Patricia Bullrich"}[who], color=INK, fontsize=10.5, va="top")
        x += 0.12
    fig.text(0.988, 0.008, "Fuente: CB Consultora · Monitor Argentina 2027 · Francisco M. Olivero",
             ha="right", fontsize=9, color="#8C99A7")
    fig.subplots_adjust(left=0.035, right=0.99, top=0.885, bottom=0.04, hspace=0.42, wspace=0.12)
    fig.savefig(path, dpi=150)
    plt.close(fig)
    return True


BLUE, ORANGE, GREEN, RED, GREY = "#2F6FA8", "#C2701C", "#24875A", "#C8443A", "#9AA7B4"


def day(p):
    """'2026-11' -> date; '2026-S1' -> middle of the half-year."""
    if "S" in p:
        return datetime.date(int(p[:4]), 4 if p.endswith("1") else 10, 1)
    return datetime.date(int(p[:4]), int(p[5:7]), int(p[8:10] or 1))


def frame(title, sub, source, height=5.6):
    plt.rcParams.update({"font.family": font(), "font.size": 12})
    fig, ax = plt.subplots(figsize=(10, height))
    fig.patch.set_facecolor("white")
    fig.text(0.03, 0.965, title, fontsize=18, fontweight="bold", color=INK, va="top")
    fig.text(0.03, 0.965 - 0.42 / height, sub, fontsize=12, color=MUTED, va="top")
    fig.text(0.97, 0.02, f"Fuente: {source} · Monitor Argentina 2027 · Francisco M. Olivero", ha="right",
             fontsize=9.5, color="#6B7178")
    for s in ("top", "right", "left"):
        ax.spines[s].set_visible(False)
    ax.spines["bottom"].set_color(LINE)
    ax.tick_params(colors=MUTED, length=0, labelsize=11)
    ax.set_axisbelow(True)
    return fig, ax


def save(fig, key, **margins):
    fig.subplots_adjust(**{"left": 0.07, "right": 0.82, "top": 0.8, "bottom": 0.13, **margins})
    fig.savefig(OUT / f"ar-eco-{key}.png", dpi=150)
    plt.close(fig)


def line_chart(key, title, sub, source, dates, series, unit="", since=None, zero=True, base=None, marker=None,
               fmt=lambda v: P.num(v, 1)):
    """series: [(label, values, colour)]. Each line is named at its end, with its latest value."""
    fig, ax = frame(title, sub, source)
    ends = []
    for label, values, colour in series:
        pts = [(day(d), v) for d, v in zip(dates, values) if v is not None and (since is None or d >= since)]
        xs, ys = zip(*pts)
        ax.plot(xs, ys, color=colour, lw=2.4, marker=marker, ms=6, zorder=3)
        ends.append([ys[-1], xs[-1], label, colour])
    lo, hi = ax.get_ylim()
    if zero:
        lo = 0
    ax.set_ylim(lo, hi)
    gap = (hi - lo) * 0.062                      # keep the end labels from overlapping
    ends.sort(key=lambda e: e[0])
    spot = []
    for e in ends:
        spot.append(max(e[0], spot[-1] + gap) if spot else e[0])
    for (v, x, label, colour), y in zip(ends, spot):
        name = f"{label} {fmt(v)}{unit}".strip()
        ax.annotate(name, (x, y), xytext=(9, 0), textcoords="offset points", va="center", color=INK, fontsize=12,
                    fontweight="bold", annotation_clip=False)
        ax.plot([x], [v], "o", color=colour, ms=7, zorder=4)
    if base is not None:
        ax.axhline(base, color=GREY, lw=1, zorder=1)
    gov = datetime.date(2023, 12, 10)
    ax.axvline(gov, color=GREY, lw=1, ls=":", zorder=1)
    ax.annotate("Asume Milei", (gov, 1), xycoords=("data", "axes fraction"), xytext=(3, 3), textcoords="offset points",
                fontsize=10.5, color=MUTED)
    ax.grid(axis="y", color=GRID, lw=1)
    ax.yaxis.set_major_formatter(lambda v, _: f"{v:g}".replace(".", ",") + unit)
    ax.xaxis.set_major_locator(mdates.YearLocator(5 if (ax.get_xlim()[1] - ax.get_xlim()[0]) > 5000 else 1))
    ax.xaxis.set_major_formatter(mdates.DateFormatter("%Y"))
    save(fig, key)


def bar_chart(key, title, sub, source, dates, values, fmt, since, colours, partial=False):
    """Monthly bars; the last one is labelled, and drawn lighter if its month is still running."""
    fig, ax = frame(title, sub, source)
    pts = [(day(d), v) for d, v in zip(dates, values) if d >= since]
    xs, ys = zip(*pts)
    bars = ax.bar(xs, ys, width=23, color=[colours[0] if v >= 0 else colours[1] for v in ys], zorder=3)
    if partial:
        bars[-1].set_alpha(0.55)
    ax.annotate(fmt(ys[-1]), (xs[-1], ys[-1]), xytext=(12, 0), textcoords="offset points", va="center", color=INK, fontsize=12,
                fontweight="bold", annotation_clip=False)
    ax.axhline(0, color=GREY, lw=1, zorder=2)
    gov = datetime.date(2023, 12, 10)
    ax.axvline(gov, color=GREY, lw=1, ls=":", zorder=1)
    ax.annotate("Asume Milei", (gov, 1), xycoords=("data", "axes fraction"), xytext=(3, 3), textcoords="offset points",
                fontsize=10.5, color=MUTED)
    ax.grid(axis="y", color=GRID, lw=1)
    ax.yaxis.set_major_formatter(lambda v, _: fmt(v))
    ax.xaxis.set_major_locator(mdates.YearLocator(1))
    ax.xaxis.set_major_formatter(mdates.DateFormatter("%Y"))
    save(fig, key, right=0.91)


def thousands(v, _=None):
    return f"{round(v):,}".replace(",", ".").replace("-", "−")


def bcra_images():
    b = P.bcra()
    if not b:
        return []
    u, r, q, x, c = (b[k] for k in ("dollar", "reserves", "purchases", "balance", "credit"))
    line_chart("dollar", "Dólar oficial", "Pesos por dólar, por día hábil", "BCRA", u["dates"],
               [("Minorista", u["retail"], BLUE), ("Mayorista", u["wholesale"], INK)], since="2023-01", fmt=thousands)
    line_chart("reserves", "Reservas internacionales del Banco Central", "Reservas brutas, miles de millones de dólares, por día",
               "BCRA", r["dates"], [("", [v / 1000 for v in r["gross"]], BLUE)])
    bar_chart("purchases", "Compras netas de dólares del Banco Central",
              f"Millones de dólares por mes; el último, hasta el {P.fdate(q['through'])}", "BCRA", q["dates"], q["net"], thousands,
              "2023-01", (GREEN, RED), partial=True)
    bn = lambda k: [None if v is None else v / 1000 for v in x[k + "_12m"]]
    line_chart("external", "Sector externo: por dónde entran y salen los dólares",
               "Cuenta corriente del balance cambiario, miles de millones de dólares, acumulado de 12 meses", "BCRA", x["dates"],
               [("Total", bn("current"), INK), ("Bienes", bn("goods"), GREEN), ("Servicios", bn("services"), ORANGE),
                ("Intereses", bn("income"), RED)], zero=False, base=0)
    bar_chart("demand", "Compra de dólares del sector privado",
              "Compras netas para ahorrar o invertir en el exterior, miles de millones de dólares por mes", "BCRA", x["dates"],
              [-v / 1000 for v in x["cash"]], lambda v: P.num(v, 1), "2017-01", (BLUE, BLUE))
    line_chart("credit", "Crédito en pesos al sector privado",
               "Préstamos de los bancos descontada la inflación, noviembre de 2023 = 100", "BCRA e INDEC, elaboración propia",
               c["dates"], [("", c["real"], BLUE)], zero=False, base=100)
    return ["dollar", "reserves", "purchases", "external", "demand", "credit"]


def economy_images():
    e = P.economy()
    if not e:
        return []
    c, w, x, po, ic = (e[k] for k in ("cpi", "wages", "exports", "poverty", "icc"))
    line_chart("prices", "Inflación de bienes y de servicios", "Variación mensual del IPC nacional", "INDEC", c["dates"],
               [("Servicios", c["services_mom"], RED), ("Bienes", c["goods_mom"], BLUE)], "%", since="2023-01")
    line_chart("wages", "Poder de compra del salario, por tipo de empleo",
               "Índice de salarios descontada la inflación, noviembre de 2023 = 100", "INDEC, elaboración propia", w["dates"],
               [("Privado", w["private_real"], BLUE), ("Público", w["public_real"], ORANGE),
                ("Informal", w["informal_real"], GREEN)], since="2017-01", zero=False, base=100)
    bn = lambda k: [None if v is None else v / 1000 for v in x[k + "_12m"]]
    line_chart("exports", "Exportaciones de bienes por sector",
               "Miles de millones de dólares, acumulado de los últimos 12 meses. En gris, ventas cuyo sector el INDEC reserva",
               "INDEC", x["dates"], [("Agro", bn("agro"), GREEN), ("Industria", bn("industry"), BLUE),
                                     ("Petróleo", bn("energy"), INK), ("Minería", bn("mining"), ORANGE),
                                     ("Sin sector", bn("undisclosed"), GREY)])
    line_chart("poverty", "Pobreza e indigencia", "Porcentaje de personas, 31 aglomerados urbanos, por semestre", "INDEC",
               po["dates"], [("Pobreza", po["poverty"], BLUE), ("Indigencia", po["indigence"], RED)], "%", marker="o")
    line_chart("icc", "Confianza del consumidor (ICC)", "Índice de 0 a 100; más alto es más confianza",
               "Universidad Torcuato Di Tella", ic["dates"], [("", ic["national"], BLUE)], zero=False)

    rows = P.sectors_now(e)[::-1]
    m = P.fmonth(e["sectors"]["dates"][-1] + "-15")
    fig, ax = frame("Actividad económica por sector", f"Variación interanual, {m}", "INDEC (EMAE)", height=7)
    v = [r[1] for r in rows]
    ax.barh([r[0][0].upper() + r[0][1:] for r in rows], v, height=0.64, color=[GREEN if a >= 0 else RED for a in v])
    span = max(v + [0]) - min(v + [0])
    for i, a in enumerate(v):
        t = P.pct(abs(a), 1)
        t = t if t == "0,0%" else ("+" if a > 0 else "−") + t
        ax.text(a + (span if a >= 0 else -span) * 0.012, i, t, va="center", ha="left" if a >= 0 else "right", color=INK,
                fontsize=11.5)
    ax.set_xlim(min(v + [0]) - span * 0.12, max(v + [0]) + span * 0.12)
    ax.axvline(0, color=GREY, lw=1)
    ax.grid(axis="x", color=GRID, lw=1)
    ax.xaxis.set_major_formatter(lambda a, _: f"{a:g}%".replace("-", "−"))
    ax.tick_params(axis="y", labelsize=11.5, labelcolor=INK)
    save(fig, "sectors", left=0.34, right=0.97, top=0.86, bottom=0.1)
    return ["prices", "wages", "sectors", "exports", "poverty", "icc"] + bcra_images()


def main():
    OUT.mkdir(exist_ok=True)
    for key in economy_images():
        print(f"wrote post_images/ar-eco-{key}.png")
    if small_multiples(OUT / "ar-prov-small-multiples.png"):
        print("wrote post_images/ar-prov-small-multiples.png")


if __name__ == "__main__":
    main()
