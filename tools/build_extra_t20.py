#!/usr/bin/env python3
"""Build extra_t20_2020_2026.csv from Cricsheet ball-by-ball data (IPL excluded).

Run:  pip install openpyxl
      python build_extra_t20.py
Zips are downloaded into ./data. If a download fails, save the zip there by hand.
Season: T20I = calendar year; leagues = year in which that edition started.
"""
import csv, json, urllib.request, zipfile
from collections import Counter, defaultdict
from pathlib import Path

DATA = Path("data")
OUT = "extra_t20_2020_2026.csv"
BASE = "https://cricsheet.org/downloads/"
# cricsheet file code: (competition, tier)
COMPS = {"t20s": ("T20I", 1), "bbl": ("BBL", 2), "cpl": ("CPL", 2), "sat": ("SA20", 2),
         "mlc": ("MLC", 2), "ntb": ("Blast", 2), "hnd": ("Hundred", 2), "psl": ("PSL", 2),
         "ilt": ("ILT20", 3), "lpl": ("LPL", 3), "bpl": ("BPL", 3), "ssm": ("SuperSmash", 3)}
COUNTRY = {"SA": "South Africa", "AFG": "Afghanistan", "AUS": "Australia", "NZ": "New Zealand",
           "ENG": "England", "WI": "West Indies", "SL": "Sri Lanka", "BAN": "Bangladesh"}
EXTRA_TEAMS = {"Tim David": {"Singapore"}}

# listed name | nationality | Cricsheet scorecard name
PLAYERS = """
Dewald Brevis|SA|D Brevis
Noor Ahmad|AFG|Noor Ahmad
Jack Edwards|AUS|JR Edwards
Nathan Smith|NZ|NG Smith
Jamie Overton|ENG|J Overton
Akeal Hosein|WI|AJ Hosein
David Miller|SA|DA Miller
Tristan Stubbs|SA|T Stubbs
Paul Walter|ENG|PI Walter
Mahli Beardman|AUS|M Beardman
Sonny Baker|ENG|S Baker
Kyle Jamieson|NZ|KA Jamieson
Lungisani Ngidi|SA|L Ngidi
Jos Buttler|ENG|JC Buttler
Glenn Phillips|NZ|GD Phillips
Kagiso Rabada|SA|K Rabada
Rashid Khan|AFG|Rashid Khan
Tom Banton|ENG|T Banton
Jason Holder|WI|JO Holder
Anrich Nortje|SA|A Nortje
Finn Allen|NZ|FH Allen
Ben Stokes|ENG|BA Stokes
Cameron Green|AUS|C Green
Sunil Narine|WI|SP Narine
Rovman Powell|WI|R Powell
Tim Seifert|NZ|TL Seifert
Dan Lawrence|ENG|DW Lawrence
Shamar Joseph|WI|S Joseph
Josh Inglis|AUS|JP Inglis
Nicholas Pooran|WI|N Pooran
Aiden Markram|SA|AK Markram
Sam Curran|ENG|SM Curran
Spencer Johnson|AUS|SH Johnson
Dushmantha Chameera|SL|PVD Chameera
Quinton de Kock|SA|Q de Kock
Mitchell Santner|NZ|MJ Santner
Matheesha Pathirana|SL|M Pathirana
Sherfane Rutherford|WI|SE Rutherford
Ryan Rickelton|SA|RD Rickelton
Will Jacks|ENG|WG Jacks
Corbin Bosch|SA|C Bosch
Marcus Stoinis|AUS|MP Stoinis
Trent Boult|NZ|TA Boult
Cooper Connolly|AUS|C Connolly
Nikhil Chaudhary|AUS|N Chaudhary
Azmatullah Omarzai|AFG|Azmatullah Omarzai
Richard Gleeson|ENG|RJ Gleeson
Ben Dwarshuis|AUS|BJ Dwarshuis
Xavier Bartlett|AUS|XC Bartlett
Tim David|AUS|TH David
Phil Salt|ENG|PD Salt
Josh Hazlewood|AUS|JR Hazlewood
Jordan Cox|ENG|JM Cox
Tom Curran|ENG|TK Curran
Romario Shepherd|WI|R Shepherd
Jacob Duffy|NZ|JA Duffy
Nuwan Thushara|SL|N Thushara
Jofra Archer|ENG|JC Archer
Donovan Ferreira|SA|D Ferreira
Lhuan-dre Pretorius|SA|LG Pretorius
Dasun Shanaka|SL|MD Shanaka
James Coles|ENG|JM Coles
Nahid Rana|BAN|Nahid Rana
Nandre Burger|SA|N Burger
JJ Basson|SA|JJ Basson
Heinrich Klaasen|SA|H Klaasen
Pat Cummins|AUS|PJ Cummins
Shimron Hetmyer|WI|SO Hetmyer
Shai Hope|WI|SD Hope
Rachin Ravindra|NZ|R Ravindra
Brydon Carse|ENG|BA Carse
Nathan Ellis|AUS|NT Ellis
Eshan Malinga|SL|E Malinga
"""
PLAYERS = [tuple(l.split("|")) for l in PLAYERS.strip().splitlines()]
STATS = ["matches", "innings", "runs", "balls", "outs", "fours", "sixes",
         "wickets", "balls_bowled", "runs_conceded", "catches"]
BOWLER_WICKETS = {"bowled", "caught", "caught and bowled", "lbw", "stumped", "hit wicket"}


def load(code):
    path = DATA / f"{code}_male_json.zip"
    if not path.exists():
        DATA.mkdir(exist_ok=True)
        try:
            req = urllib.request.Request(BASE + path.name, headers={"User-Agent": "Mozilla/5.0"})
            body = urllib.request.urlopen(req, timeout=120).read()
            path.write_bytes(body)
        except Exception as e:
            print(f"MISSING {path.name}: {e}")
            return []
    with zipfile.ZipFile(path) as z:
        return [json.loads(z.read(n)) for n in z.namelist() if n.endswith(".json")]


def resolve(matches):
    """Map Cricsheet person id -> (listed name, nationality)."""
    ids, t20i_teams, teams = defaultdict(set), defaultdict(set), defaultdict(set)
    for code, m in matches:
        info = m["info"]
        reg = info.get("registry", {}).get("people", {})
        for team, names in info["players"].items():
            for n in names:
                pid = reg.get(n, n)
                ids[n].add(pid)
                teams[pid].add(team)
                if code == "t20s":
                    t20i_teams[pid].add(team)
    found, report = {}, []
    for name, nat, cs in PLAYERS:
        allowed = {COUNTRY[nat]} | EXTRA_TEAMS.get(name, set())
        cands = ids.get(cs, set())
        capped = [p for p in cands if t20i_teams[p] & allowed]
        uncapped = [p for p in cands if not t20i_teams[p]]
        pick = capped if capped else uncapped
        if len(pick) == 1:
            found[pick[0]] = (name, nat)
            report.append((name, cs, "OK", "; ".join(sorted(teams[pick[0]]))))
        else:
            last = cs.split()[-1]
            near = sorted(n for n in ids if n.split()[-1] == last)
            status = "AMBIGUOUS" if cands else "NOT FOUND"
            report.append((name, cs, status, "same surname: " + "; ".join(near)))
    return found, report


def tally(matches, found):
    start = {}
    for code, m in matches:
        key = (code, str(m["info"]["season"]))
        day = m["info"]["dates"][0]
        start[key] = min(day, start.get(key, day))
    rows = defaultdict(Counter)
    for code, m in matches:
        info = m["info"]
        first = info["dates"][0] if code == "t20s" else start[(code, str(info["season"]))]
        year = int(first[:4])
        if not 2020 <= year <= 2026:
            continue
        comp, tier = COMPS[code]
        reg = info.get("registry", {}).get("people", {})
        pid = lambda n: reg.get(n, n)
        here = {}  # scorecard name -> row, for tracked players in this match
        for team, names in info["players"].items():
            for n in names:
                p = pid(n)
                if p not in found:
                    continue
                name, nat = found[p]
                if code == "t20s" and team not in {COUNTRY[nat]} | EXTRA_TEAMS.get(name, set()):
                    continue
                here[n] = rows[(name, nat, year, comp, tier)]
                here[n]["matches"] += 1
        for inn in m.get("innings", []):
            if inn.get("super_over"):
                continue
            batted = set()
            for over in inn.get("overs", []):
                for d in over["deliveries"]:
                    ex, r = d.get("extras", {}), d["runs"]
                    batted.update((d["batter"], d["non_striker"]))
                    bat = here.get(d["batter"])
                    if bat is not None:
                        bat["runs"] += r["batter"]
                        bat["balls"] += "wides" not in ex
                        if not r.get("non_boundary"):
                            bat["fours"] += r["batter"] == 4
                            bat["sixes"] += r["batter"] == 6
                    bowl = here.get(d["bowler"])
                    if bowl is not None:
                        bowl["balls_bowled"] += "wides" not in ex and "noballs" not in ex
                        bowl["runs_conceded"] += r["total"] - sum(
                            ex.get(k, 0) for k in ("byes", "legbyes", "penalty"))
                    for w in d.get("wickets", []):
                        kind, out = w["kind"], w["player_out"]
                        batted.add(out)
                        if out in here and kind not in ("retired hurt", "retired not out"):
                            here[out]["outs"] += 1
                        if bowl is not None and kind in BOWLER_WICKETS:
                            bowl["wickets"] += 1
                        if bowl is not None and kind == "caught and bowled":
                            bowl["catches"] += 1
                        if kind == "caught":
                            for f in w.get("fielders", []):
                                if not f.get("substitute") and f.get("name") in here:
                                    here[f["name"]]["catches"] += 1
            for n in batted & here.keys():
                here[n]["innings"] += 1
    return rows


def save_excel(rows, report):
    from openpyxl import Workbook
    from openpyxl.styles import Font
    wb = Workbook()
    stats = wb.active
    stats.title = "extra_t20"
    stats.append(["player", "nationality", "season", "competition", "tier"] + STATS)
    for key in sorted(rows):
        stats.append(list(key) + [int(rows[key][s]) for s in STATS])
    check = wb.create_sheet("players_check")
    check.append(["player", "cricsheet_name", "status", "teams_or_candidates"])
    for r in report:
        check.append(list(r))
    for ws in wb:
        ws.freeze_panes = "B2"
        ws.auto_filter.ref = ws.dimensions
        for cell in ws[1]:
            cell.font = Font(bold=True)
            ws.column_dimensions[cell.column_letter].width = max(12, len(cell.value) + 4)
        ws.column_dimensions["A"].width = 24
    wb.save(OUT.replace(".csv", ".xlsx"))


def main():
    try:
        import openpyxl  # noqa: F401
    except ImportError:
        raise SystemExit("Run first: pip install openpyxl")
    assert len(PLAYERS) == 73
    matches = [(code, m) for code in COMPS for m in load(code)]
    if not matches:
        raise SystemExit("No data. Put the Cricsheet zips in ./data and rerun.")
    found, report = resolve(matches)
    rows = tally(matches, found)
    with open(OUT, "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["player", "nationality", "season", "competition", "tier"] + STATS)
        for key in sorted(rows):
            w.writerow(list(key) + [rows[key][s] for s in STATS])
    with open("players_check.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["player", "cricsheet_name", "status", "teams_or_candidates"])
        w.writerows(report)
    save_excel(rows, report)
    bad = [r[0] for r in report if r[2] != "OK"]
    print(f"{len(rows)} rows written to {OUT} and the .xlsx file. Unmatched players: {len(bad)}")
    if bad:
        print("Check players_check.csv for:", ", ".join(bad))


if __name__ == "__main__":
    main()
