# Builds public/stats.js and public/ipl_2020_2026.csv from Cricsheet IPL JSON files.
# Usage: python3 tools/build_stats.py ipl_json.zip [other_t20_json.zip ...]
# Extra zips (domestic / other T20) are used only for pool players with no IPL record.
#    (download: https://cricsheet.org/downloads/ipl_json.zip)
import sys, json, zipfile, re, csv, collections
C = 'matches runs balls outs hs fours sixes fifties hundreds wickets bowl_balls runs_conceded catches stumpings runouts dots maidens best_w best_r points'.split()
BOWL = {'bowled','lbw','caught','caught and bowled','stumped','hit wicket'}
def load(path):
    S = collections.defaultdict(lambda: collections.defaultdict(lambda: dict.fromkeys(C, 0)))
    z = zipfile.ZipFile(path)
    for n in z.namelist():
        if not n.endswith('.json'): continue
        d = json.loads(z.read(n)); info = d['info']; yr = int(info['dates'][0][:4])
        if yr < 2020: continue
        g = collections.defaultdict(collections.Counter)
        for xs in info['players'].values():
            for x in xs: g[x]['played'] = 1
        for inn in d.get('innings', []):
            if inn.get('super_over'): continue
            for ov in inn['overs']:
                conceded = legal = 0; bowlers = set()
                for b in ov['deliveries']:
                    bat, bw, r, ex = b['batter'], b['bowler'], b['runs'], b.get('extras', {})
                    bowlers.add(bw); g[bat]['batted'] = 1
                    g[bat]['runs'] += r['batter']
                    if 'wides' not in ex: g[bat]['balls'] += 1
                    if not r.get('non_boundary'):
                        if r['batter'] == 4: g[bat]['fours'] += 1
                        if r['batter'] == 6: g[bat]['sixes'] += 1
                    c = r['batter'] + ex.get('wides', 0) + ex.get('noballs', 0)
                    g[bw]['runs_conceded'] += c; conceded += c
                    if 'wides' not in ex and 'noballs' not in ex:
                        g[bw]['bowl_balls'] += 1; legal += 1
                        if c == 0: g[bw]['dots'] += 1
                    for w in b.get('wickets', []):
                        k = w['kind']; f = [x.get('name') for x in w.get('fielders', []) if x.get('name')]
                        if not k.startswith('retired'): g[w['player_out']]['outs'] += 1; g[w['player_out']]['batted'] = 1
                        if k in BOWL: g[bw]['wickets'] += 1
                        if k in ('bowled','lbw'): g[bw]['bl'] += 1
                        if k == 'caught' and f: g[f[0]]['catches'] += 1
                        if k == 'caught and bowled': g[bw]['catches'] += 1
                        if k == 'stumped' and f: g[f[0]]['stumpings'] += 1
                        if k == 'run out':
                            for x in f: g[x]['runouts'] += 1; g[x]['ro_pts'] += 12 if len(f) == 1 else 6
                if legal >= 6 and conceded == 0 and len(bowlers) == 1: g[bowlers.pop()]['maidens'] += 1
        for name, m in g.items():
            if not m['played']: continue
            r, bf, w, bb = m['runs'], m['balls'], m['wickets'], m['bowl_balls']
            pts = 4 + r + 6*m['fours'] + 8*m['sixes'] + (16 if r>=100 else 12 if r>=75 else 8 if r>=50 else 4 if r>=25 else 0)
            if m['outs'] and r == 0: pts -= 2
            if bf >= 10:
                sr = r*100/bf
                pts += 6 if sr>170 else 4 if sr>150 else 2 if sr>=130 else 0 if sr>70 else -2 if sr>=60 else -4 if sr>=50 else -6
            pts += 30*w + 8*m['bl'] + (12 if w>=5 else 8 if w==4 else 4 if w==3 else 0) + 12*m['maidens'] + m['dots']
            if bb >= 12:
                e = m['runs_conceded']*6/bb
                pts += 6 if e<5 else 4 if e<6 else 2 if e<=7 else 0 if e<10 else -2 if e<=11 else -4 if e<=12 else -6
            pts += 8*m['catches'] + (4 if m['catches']>=3 else 0) + 12*m['stumpings'] + m['ro_pts']
            t = S[name][yr]; t['matches'] += 1; t['points'] += pts; t['hs'] = max(t['hs'], r)
            for k in ('runs','balls','outs','fours','sixes','wickets','bowl_balls','runs_conceded','catches','stumpings','runouts','dots','maidens'): t[k] += m[k]
            t['fifties'] += 50 <= r < 100; t['hundreds'] += r >= 100
            if w and (w > t['best_w'] or (w == t['best_w'] and m['runs_conceded'] < t['best_r'])): t['best_w'], t['best_r'] = w, m['runs_conceded']
    return S

S = load(sys.argv[1])

# Match pool names to Cricsheet names ("Virat Kohli" -> "V Kohli")
FIX = json.load(open('tools/name_fixes.json'))
pool = re.findall(r"""\bp\(\s*(['"])(.*?)\1""", open('public/players.js').read())
norm = lambda s: re.sub(r'[^a-z ]', '', s.lower().replace('-', ' '))
out, report = {}, []
for _, full in pool:
    pid = re.sub(r'[^a-z0-9]+', '_', full.lower())
    a = norm(full).split()
    if full in FIX: hit = [FIX[full]] if FIX[full] in S else []
    else:
        hit = [n for n in S if norm(n) == ' '.join(a)] or [n for n in S if len(norm(n).split())>1 and norm(n).split()[-1]==a[-1] and norm(n)[0]==a[0][0]]
    if len(hit) == 1: out[pid] = S[hit[0]]
    report.append(f'{full} -> {hit}')
other = {}
for path in sys.argv[2:]:
    X = load(path)
    for _, full in pool:
        pid = re.sub(r'[^a-z0-9]+', '_', full.lower())
        if pid in out or pid in other: continue
        a = norm(full).split(); name = FIX.get(full)
        hit = [name] if name in X else [n for n in X if norm(n) == ' '.join(a)] or [n for n in X if len(norm(n).split())>1 and norm(n).split()[-1]==a[-1] and norm(n)[0]==a[0][0]]
        if len(hit) == 1: other[pid] = X[hit[0]]; report.append(f'OTHER {path}: {full} -> {hit[0]}')
pack = lambda d: json.dumps({k:{y:[v[c] for c in C] for y,v in s.items()} for k,s in d.items()}, separators=(',',':'))
FULL = {}
for _, full in pool:
    pid = re.sub(r'[^a-z0-9]+', '_', full.lower())
    for name in S:
        if pid in out and S[name] is out[pid]: FULL[name] = full
open('/tmp/report.txt','w').write('\n'.join(report))
open('public/stats.js','w').write('// Season stats from Cricsheet ball-by-ball data\nconst STAT_COLS='+json.dumps(C)+';\nconst STATS='+pack(out)+';\nconst OTHER_STATS='+pack(other)+';\n')
with open('public/ipl_2020_2026.csv','w',newline='') as f:
    w = csv.writer(f); w.writerow(['player','season']+C+['bat_avg','strike_rate','economy'])
    for name in sorted(S):
        for y, v in sorted(S[name].items()):
            w.writerow([FULL.get(name, name),y]+[v[c] for c in C]+[round(v['runs']/v['outs'],2) if v['outs'] else '', round(v['runs']*100/v['balls'],2) if v['balls'] else '', round(v['runs_conceded']*6/v['bowl_balls'],2) if v['bowl_balls'] else ''])
print(len(out), 'of', len(pool), 'pool players matched;', len(S), 'players in CSV')
