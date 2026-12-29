#!/usr/bin/env python3
"""
make_post_images.py — static images for the Substack posts. Every chart of the Argentina post is an
image from here, so the post does not depend on Datawrapper credits.

  post_images/ar-{forecast,approval,runoff,espacio,alianza,icg,icg-comp,icg-pres,icg-votes,polymarket,
                  governors,prov-shift}.png
      Same data, titles and colours as the Datawrapper charts: they come from build_specs() in
      publish_datawrapper.py, so a change there shows up in both.

  post_images/ar-prov-small-multiples.png
      Positive image of Milei, Kicillof and Bullrich in each of the 24 districts, one panel per
      province, every CB measurement (provincial_image_CB.csv). Same design as the province grid
      on governors.html: panels ordered by Milei's latest reading, shared 0–70% scale.

  post_images/ar-eco-{prices,wages,sectors,exports,poverty,icc}.png
      Economy section of the Argentina post, from economy.json; same series as economy.html.

Run by the "Substack charts and drafts" workflow; the drafts link the image by its GitHub Pages
address, so it can be pasted into Substack straight from the draft.
"""

import csv
import datetime
import io
import pathlib
import textwrap
import matplotlib
matplotlib.use("Agg")
import matplotlib.dates as mdates
import matplotlib.pyplot as plt
from matplotlib import font_manager

import post_data as P
import publish_datawrapper as DW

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
    return datetime.date(int(p[:4]), int(p[5:7]), 1)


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
    fig.savefig(OUT / f"{key}.png", dpi=150)
    plt.close(fig)


def line_chart(key, title, sub, source, dates, series, unit="", since=None, zero=True, base=None, marker=None):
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
        name = f"{label} {P.num(v, 1)}{unit}".strip()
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
    save(fig, f"ar-eco-{key}")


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
    save(fig, "ar-eco-sectors", left=0.34, right=0.97, top=0.86, bottom=0.1)
    return ["prices", "wages", "sectors", "exports", "poverty", "icc"]


# ------------------------------------------------------------------ charts shared with Datawrapper
SUBTITLE = {
    "ar-forecast": "Probabilidad según cada modelo y según Polymarket",
    "ar-approval": "Últimos 12 meses. Líneas, promedio; puntos, cada encuesta",
    "ar-runoff": "Líneas, promedio; puntos, cada encuesta",
    "ar-espacio": "Líneas, promedio; puntos, cada encuesta",
    "ar-alianza": "Líneas, promedio; puntos, cada encuesta. LLA + PRO es la suma de los dos promedios",
    "ar-icg": "Escala de 0 a 5, por mes, gobierno de Javier Milei",
    "ar-icg-comp": "Escala de 0 a 5, por mes, gobierno de Javier Milei",
    "ar-icg-pres": "ICG, escala de 0 a 5; mes 0 es el de la asunción",
    "ar-icg-votes": "Cada punto es una elección nacional: ICG de ese mes por 20 y voto del oficialismo",
    "ar-polymarket": "Precio de cada candidato en el mercado",
    "ar-governors": "Porcentaje de imagen positiva, negativa y sin opinión",
    "ar-prov-shift": "Imagen positiva en la primera y en la última medición",
}
CREDIT = {"ar-icg": "UTDT", "ar-icg-comp": "UTDT", "ar-icg-pres": "UTDT", "ar-icg-votes": "UTDT, resultados oficiales",
          "ar-polymarket": "Polymarket", "ar-governors": "CB Consultora", "ar-prov-shift": "CB Consultora",
          "ar-forecast": "modelos propios, Polymarket"}
WIDTH = {"style3": 3.2, "style1": 2.2, "style0": 1.4}


def cells(text):
    """CSV text -> (header, rows) with numbers as floats and blanks as None."""
    rows = list(csv.reader(io.StringIO(text)))
    val = lambda s: None if s == "" else float(s)
    return rows[0], [[r[0]] + [val(c) if c.replace(".", "").replace("-", "").isdigit() or c == "" else c
                               for c in r[1:]] for r in rows[1:]]


def end_labels(ax, ends, wrap=18):
    """Name every line at its end; labels are pushed apart, never on top of each other."""
    lo, hi = ax.get_ylim()
    line = (hi - lo) * 0.056
    span = ax.get_xlim()[1] - ax.get_xlim()[0]
    ends = sorted(ends, key=lambda e: e[0])
    texts = [textwrap.wrap(e[2], wrap) for e in ends]
    ys, top = [], None
    for e, t in zip(ends, texts):
        half = line * len(t) / 2
        y = e[0] if top is None else max(e[0], top + half)
        ys.append(y)
        top = y + half + line * 0.15
    over = max(0, top - hi - line)          # stack too tall: slide it down
    for e, t, y in zip(ends, texts, ys):
        x = mdates.date2num(e[1]) if isinstance(e[1], datetime.date) else e[1]
        # a leader in the line's colour, so that crowded labels stay tied to their lines
        ax.plot([x, x + span * 0.03], [e[0], y - over], color=e[3], lw=1.4, clip_on=False, zorder=4)
        ax.text(x + span * 0.036, y - over, "\n".join(t), va="center", color=INK, fontsize=11.5, fontweight="bold",
                linespacing=1.1)
        ax.plot([e[1]], [e[0]], "o", color=e[3], ms=7, zorder=5)


def shared_lines(key, title, head, rows, meta):
    vis = meta["visualize"]
    colours, style = vis["custom-colors"], vis.get("lines", {})
    unit = meta["describe"].get("number-append", "")
    nd = 2 if not unit else (0 if key in ("ar-forecast", "ar-polymarket") else 1)
    by_date = "-" in rows[0][0]
    xs = [datetime.date.fromisoformat(r[0]) if by_date else int(r[0]) for r in rows]
    fig, ax = frame(title, SUBTITLE[key], CREDIT.get(key, "encuestas de consultoras"))
    ends, seen = [], []
    for i, name in enumerate(head[1:], 1):
        pts = [(x, r[i]) for x, r in zip(xs, rows) if r[i] is not None]
        if not pts or name not in colours:
            continue
        px, py = zip(*pts)
        seen += py
        st = style.get(name, {})
        if st.get("width") == "invisible":
            ax.plot(px, py, "o", color=colours[name], ms=4.5, mew=0, zorder=2)
            continue
        ax.plot(px, py, color=colours[name], lw=WIDTH.get(st.get("width"), 2.4), ls="--" if st.get("dash") else "-", zorder=3)
        ends.append((py[-1], px[-1], f"{name} {P.num(py[-1], nd)}{unit}", colours[name]))
    lim = [float(v) if v else None for v in vis.get("custom-range-y", [])]
    if lim:                     # the chart's own range, widened if a value would fall outside it
        lo, hi = ax.get_ylim()
        ax.set_ylim(lim[0] if min(seen) >= lim[0] else lo, hi if lim[1] is None or max(seen) >= lim[1] else lim[1])
    end_labels(ax, ends)
    ax.grid(axis="y", color=GRID, lw=1)
    ax.yaxis.set_major_formatter(lambda v, _: f"{v:g}".replace(".", ",") + unit)
    if by_date:
        months = (xs[-1] - xs[0]).days / 30
        step = 1 if months <= 9 else 2 if months <= 14 else 6
        ticks = [datetime.date(y, m, 1) for y in range(xs[0].year, xs[-1].year + 1) for m in range(1, 13)]
        ticks = [d for d in ticks if xs[0] - datetime.timedelta(days=5) <= d <= xs[-1]][::step]
        ax.set_xticks(ticks, [P.MONTHS_ES[d.month - 1] + (f" {d.year}" if step == 6 or n == 0 or d.year != ticks[n - 1].year
                                                         else "") for n, d in enumerate(ticks)])
    else:
        ax.set_xticks(range(0, xs[-1] + 1, 6))
        ax.set_xlabel("Meses de gestión", color=MUTED, fontsize=11)
    return fig, dict(right=0.79)


def shared_scatter(key, title, head, rows, meta):
    fig, ax = frame(title, SUBTITLE[key], CREDIT[key], height=6.4)
    colours = meta["visualize"]["color-category"]["map"]
    pts = [(r[2], r[3], r[0], r[1]) for r in rows]
    _, fit = P.icg_votes(P.load("data.json")["icg"]["index"][-1]["value"])
    x0, x1 = min(p[0] for p in pts) - 2, max(p[0] for p in pts) + 2
    ax.plot([x0, x1], [fit["a"] + fit["b"] * x for x in (x0, x1)], color=GREY, lw=1.5, ls="--", zorder=1)
    for kind, colour in colours.items():
        sel = [p for p in pts if p[3] == kind]
        ax.plot([p[0] for p in sel], [p[1] for p in sel], "o", color=colour, ms=10, mec="white", label=kind, zorder=3)
    for x, y, year, _ in pts:
        crowded = any(0 < x2 - x < 2.5 and abs(y2 - y) < 1 for x2, y2, *_ in pts)
        ax.annotate(year, (x, y), xytext=(0, 13) if crowded else (9, 0), textcoords="offset points", va="center",
                    ha="center" if crowded else "left", color=INK, fontsize=11.5)
    ax.plot([fit["implied"]], [fit["fitted"]], "D", color=DW.C["milei"], ms=10, mec="white", zorder=4, label="ICG actual, según la recta")
    ax.legend(loc="lower right", frameon=False, fontsize=11, labelcolor=INK)
    ax.grid(color=GRID, lw=1)
    pc = lambda v, _: f"{v:g}%"
    ax.xaxis.set_major_formatter(pc)
    ax.yaxis.set_major_formatter(pc)
    ax.set_xlabel("Voto implícito (ICG × 20)", color=MUTED, fontsize=11)
    ax.set_ylabel("Voto del oficialismo", color=MUTED, fontsize=11)
    return fig, dict(left=0.1, right=0.97, top=0.83, bottom=0.15)


def shared_stacked(key, title, head, rows, meta):
    fig, ax = frame(title, SUBTITLE[key], CREDIT[key], height=9)
    colours, names, left = meta["visualize"]["custom-colors"], [r[0] for r in rows], [0] * len(rows)
    for i, part in enumerate(head[1:], 1):
        v = [r[i] or 0 for r in rows]
        ax.barh(names, v, left=left, height=0.74, color=colours[part], edgecolor="white", lw=1.2, label=part)
        for j, a in enumerate(v):
            if a >= 7:
                ax.text(left[j] + a / 2, j, P.num(a, 1), ha="center", va="center", color="white", fontsize=10.5, fontweight="bold")
        left = [a + b for a, b in zip(left, v)]
    ax.invert_yaxis()
    ax.set_xlim(0, max(left))
    ax.margins(y=0.01)
    ax.xaxis.set_visible(False)
    ax.spines["bottom"].set_visible(False)
    ax.tick_params(axis="y", labelsize=11, labelcolor=INK)
    ax.legend(loc="lower left", bbox_to_anchor=(0, 1.0), ncol=3, frameon=False, fontsize=11, labelcolor=INK, borderpad=0.2)
    return fig, dict(left=0.35, right=0.97, top=0.85, bottom=0.05)


def shared_dots(key, title, head, rows, meta):
    fig, ax = frame(title, SUBTITLE[key], CREDIT[key], height=8.4)
    colours, names = meta["visualize"]["custom-colors"], [r[0] for r in rows]
    for j, (_, a, b) in enumerate(rows):
        ax.plot([a, b], [j, j], color=LINE, lw=3, zorder=1)
        lo, hi = min(a, b), max(a, b)
        ax.text(lo - 0.9, j, P.num(lo, 1), ha="right", va="center", color=INK, fontsize=10.5)
        ax.text(hi + 0.9, j, P.num(hi, 1), ha="left", va="center", color=INK, fontsize=10.5)
    for i, col in enumerate(head[1:], 1):
        ax.plot([r[i] for r in rows], range(len(rows)), "o", color=colours[col], ms=9, mec="white", label=col, zorder=1 + i)
    ax.set_yticks(range(len(names)), names)
    ax.invert_yaxis()
    ax.margins(y=0.02)
    lo, hi = ax.get_xlim()
    ax.set_xlim(lo - 3, hi + 3)
    ax.grid(axis="x", color=GRID, lw=1)
    ax.xaxis.set_major_formatter(lambda v, _: f"{v:g}%")
    ax.tick_params(axis="y", labelsize=11, labelcolor=INK)
    ax.legend(loc="lower left", bbox_to_anchor=(0, 1.0), ncol=2, frameon=False, fontsize=11, labelcolor=INK, borderpad=0.2)
    return fig, dict(left=0.22, right=0.97, top=0.84, bottom=0.08)


def shared_images():
    draw = {"d3-lines": shared_lines, "d3-scatter-plot": shared_scatter, "d3-bars-stacked": shared_stacked,
            "d3-dot-plot": shared_dots}
    done = []
    for key, title, kind, text, meta, post in DW.build_specs():
        if post != "ar":
            continue
        head, rows = cells(text)
        fig, margins = draw[kind](key, title, head, rows, meta)
        save(fig, key, **margins)
        done.append(key)
    return done


def main():
    OUT.mkdir(exist_ok=True)
    for key in shared_images():
        print(f"wrote post_images/{key}.png")
    for key in economy_images():
        print(f"wrote post_images/ar-eco-{key}.png")
    if small_multiples(OUT / "ar-prov-small-multiples.png"):
        print("wrote post_images/ar-prov-small-multiples.png")


if __name__ == "__main__":
    main()
