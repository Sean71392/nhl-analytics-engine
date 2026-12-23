"""Build IceEdge's private portable dashboard JSON from daily MoneyPuck CSVs."""
from __future__ import annotations
import argparse, collections, csv, datetime as dt, io, json, math, re, zipfile
from pathlib import Path, PurePosixPath
import numpy as np
from analytics import recent_form, xg_diagnostics

ROOT = Path(__file__).resolve().parent
TEAMS = json.loads((ROOT/'teams.json').read_text(encoding='utf-8'))
CODES = {x['code'] for x in TEAMS}
KINDS = {'skaters': ('playerId','I_F_xGoals','I_F_shotsOnGoal','I_F_goals'),
         'goalies': ('playerId','xGoals','goals','ongoal','highDangerShots','highDangerGoals'),
         'lines': ('lineId','xGoalsFor','xGoalsAgainst')}
COMMON = ('name','gameId','gameDate','playerTeam','position','situation','icetime')

def numeric(row,key):
    try: v = float(row[key]); return v if math.isfinite(v) and v>=0 else None
    except (KeyError, ValueError, TypeError): return None

def iso_day(value):
    try: return dt.datetime.strptime(str(value),'%Y%m%d').date().isoformat()
    except ValueError: raise ValueError(f'Invalid game date: {value}')

def is_team_csv(name):
    p = PurePosixPath(name)
    return not any(part.startswith('.') or part=='__MACOSX' for part in p.parts) and p.suffix.lower()=='.csv' and p.stem.upper() in CODES

def input_files(folder,kind):
    zips=[p for p in folder.iterdir() if p.is_file() and p.suffix.lower()=='.zip' and re.match(rf'^{kind}(?:[_. -]|$)',p.stem,re.I)]
    dirs=[p for p in folder.iterdir() if p.is_dir() and p.name.lower()==kind]
    if len(zips)+len(dirs)!=1: raise ValueError(f'{folder.name}: provide exactly one {kind} ZIP or {kind}/ directory')
    found=set()
    if zips:
        with zipfile.ZipFile(zips[0]) as z:
            for name in z.namelist():
                if not is_team_csv(name):continue
                code=PurePosixPath(name).stem.upper()
                if code in found:raise ValueError(f'Duplicate {kind} team {code}')
                found.add(code)
                with z.open(name) as binary, io.TextIOWrapper(binary,encoding='utf-8-sig',newline='') as text:
                    yield code,csv.DictReader(text)
    else:
        for file in sorted(dirs[0].glob('*.csv')):
            if not is_team_csv(file.name):continue
            code=file.stem.upper()
            if code in found:raise ValueError(f'Duplicate {kind} team {code}')
            found.add(code)
            with file.open(encoding='utf-8-sig',newline='') as text:yield code,csv.DictReader(text)
    if found!=CODES:raise ValueError(f'{kind}: missing teams {sorted(CODES-found)}')

def load_rows(folder,kind,date):
    rows={};dates=[];situation='5on5' if kind=='lines' else 'all';idkey=KINDS[kind][0]; count=0
    for code,reader in input_files(folder,kind):
        missing=set(COMMON+KINDS[kind])-set(reader.fieldnames or [])
        if missing:raise ValueError(f'{kind}/{code}.csv missing columns: {sorted(missing)}')
        seen=0
        for row in reader:
            if row['playerTeam']!=code:raise ValueError(f'{kind}/{code}: team mismatch')
            # The NHL game ID embeds game type 02 (regular season).
            gid=row['gameId'];if_regular=len(gid)==10 and gid.isdigit() and gid[4:6]=='02'
            if row['situation']!=situation or not if_regular:continue
            ice=numeric(row,'icetime')
            if ice is None:raise ValueError(f'{kind}/{code}: missing ice time for game {gid}')
            if ice<=0:continue
            day=iso_day(row['gameDate'])
            if day>date:raise ValueError(f'{kind}/{code}: future game {day} after snapshot date {date}')
            if not row[idkey] or not row['name']:raise ValueError(f'{kind}/{code}: missing identity')
            vals={k:numeric(row,k) for k in KINDS[kind][1:]}
            if any(v is None for v in vals.values()):raise ValueError(f'{kind}/{code}: missing numeric stats for {gid}')
            key=(code,row[idkey],gid)
            if key in rows:raise ValueError(f'Duplicate {kind} team/player/game: {key}')
            rows[key]={'team':code,'id':row[idkey],'name':row['name'],'position':row['position'],'date':day,'gameId':gid,'icetime':ice,**vals}
            dates.append(day);seen+=1;count+=1
        if seen==0:raise ValueError(f'{kind}/{code}: no eligible regular-season games')
    return list(rows.values()),max(dates),count

def grouped(rows):
    result=collections.defaultdict(list)
    for row in rows:result[(row['team'],row['id'])].append(row)
    for group in result.values():group.sort(key=lambda r:(r['date'],r['gameId']),reverse=True)
    return result

def total(rows,key):return sum(r[key] for r in rows)
def rounded(v,n=3):return round(v,n) if v is not None else None
def divide(a,b):return a/b if b>0 else None

def skater_summary(rows):
    result=[]
    for (team,pid),games in grouped(rows).items():
        five,ten=games[:5],games[:10];x5=total(five,'I_F_xGoals');x10=total(ten,'I_F_xGoals');top=games[0]
        result.append({'team':team,'name':top['name'],'playerId':pid,'pos':top['position'],'xg5':rounded(x5),'xgRate':rounded(x5/len(five)),'games5':len(five),'toi':rounded(total(five,'icetime')/60/len(five),1),'shots':int(total(five,'I_F_shotsOnGoal')),'goals':int(total(five,'I_F_goals')),'last':top['date'],'xg10':rounded(x10),'games10':len(ten),'rank':team+'|'+pid,'injury':'Not provided'})
    return sorted(result,key=lambda p:(p['team'],-p['xgRate'],p['name']))

def skater_game_xg(rows):
    # Exact NHL player/game IDs. Store compact [game ID, team, xG] tuples.
    # A zero xG value is a real observation; missing appearances stay absent.
    by_player=collections.defaultdict(list)
    seen=set()
    for row in rows:
        pid=str(row['id']); gid=str(row['gameId'])
        if not re.fullmatch(r'[0-9]{7,9}',pid):
            raise ValueError(f'Invalid NHL skater ID: {pid}')
        key=(pid,gid)
        if key in seen:
            raise ValueError(f'Duplicate skater/game across teams: {key}')
        seen.add(key)
        by_player[pid].append([int(gid),row['team'],row['I_F_xGoals']])
    return {pid:sorted(games,key=lambda g:g[0],reverse=True) for pid,games in sorted(by_player.items())}

def goalie_window(rows):
    goals=total(rows,'goals');on=total(rows,'ongoal');hd=total(rows,'highDangerShots');hdg=total(rows,'highDangerGoals');seconds=total(rows,'icetime')
    return (rounded(total(rows,'xGoals')-goals),rounded(divide(on-goals,on),4),rounded(divide(goals*3600,seconds),2),rounded(divide(hd-hdg,hd),4))

def goalie_summary(rows):
    result=[]
    for (team,pid),games in grouped(rows).items():
        five,ten=games[:5],games[:10];gx,sv,gaa,hd=goalie_window(five);gx10,sv10,gaa10,_=goalie_window(ten);top=games[0]
        result.append({'team':team,'name':top['name'],'playerId':pid,'games5':len(five),'last':top['date'],'gsax5':gx,'sv5':sv,'gaa5':gaa,'hd5':hd,'gsax10':gx10,'sv10':sv10,'gaa10':gaa10,'games10':len(ten),'key':team+'|'+pid})
    return sorted(result,key=lambda p:(p['team'],-p['games5'],p['name']))

def line_summary(rows):
    # Compare combinations across the same five most recent team games, not their five most recent uses.
    games=collections.defaultdict(set)
    for r in rows: games[r['team']].add((r['date'],r['gameId']))
    recent={c:{gid for _,gid in sorted(g,reverse=True)[:5]} for c,g in games.items()}
    filtered=[r for r in rows if r['gameId'] in recent[r['team']]];result=[]
    for (team,lid),group in grouped(filtered).items():
        xgf,xga=total(group,'xGoalsFor'),total(group,'xGoalsAgainst');p=group[0]
        result.append({'team':team,'name':p['name'],'type':p['position'],'games':len(group),'toi':rounded(total(group,'icetime')/60,1),'xgf':rounded(xgf),'xga':rounded(xga),'share':rounded(divide(xgf,xgf+xga),4),'last':p['date']})
    out=[]
    for team in sorted(CODES):out.extend(sorted((r for r in result if r['team']==team),key=lambda r:(-r['toi'],r['name']))[:15])
    return out

def build(folder:Path,date:str):
    dt.date.fromisoformat(date)
    loaded={k:load_rows(folder,k,date) for k in KINDS}
    coverage={k:v[1] for k,v in loaded.items()}
    if len(set(coverage.values()))!=1:raise ValueError(f'CSV bundles have different latest game dates: {coverage}')
    skaters=skater_summary(loaded['skaters'][0]);goalies=goalie_summary(loaded['goalies'][0]);lines=line_summary(loaded['lines'][0]);through=max(coverage.values())
    research={'numpy_version':np.__version__,'form':recent_form(skaters),'diagnostics':xg_diagnostics(skaters)}
    return {'schemaVersion':1,'sourceType':'moneypuck-csv','date':date,'through':through,'source':f'MoneyPuck CSVs · {date}','teams':TEAMS,'skaters':skaters,'gameXg':skater_game_xg(loaded['skaters'][0]),'goalies':goalies,'lines':lines,'matchups':[],'research':research,'coverage':coverage,'rowCounts':{k:v[2] for k,v in loaded.items()},'injuriesAvailable':False,'methodology':{'gameXg':'all situations, exact NHL player/game/team IDs, regular-season appearances; [gameId, team, individual xG] tuples','skaters':'all situations, last 5/10 appearances for each team/player, regular season','goalies':'all situations, last 5/10 appearances, regular season','lines':'5-on-5, latest 5 team games, top 15 combinations by ice time per team'}}

def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--incoming',type=Path,default=Path('iceedge-data/incoming'));parser.add_argument('--folder',type=Path);parser.add_argument('--date');parser.add_argument('--out',type=Path,default=Path('iceedge-data/published/latest.json'));args=parser.parse_args()
    if args.folder:
        if not args.date:parser.error('--folder requires --date YYYY-MM-DD')
        folder=args.folder;date=args.date
    else:
        candidates=sorted((p for p in args.incoming.iterdir() if p.is_dir() and re.fullmatch(r'\d{4}-\d{2}-\d{2}',p.name)),reverse=True)
        if not candidates:parser.error('No YYYY-MM-DD upload folders found');
        folder=candidates[0];date=folder.name
    result=build(folder,date)
    # Guard against accidental downgrade and replace the published file atomically only on success.
    if args.out.exists():
        old=json.loads(args.out.read_text());
        if old.get('through','')>result['through']:raise ValueError('Refusing older game-data coverage than the existing published file')
    args.out.parent.mkdir(parents=True,exist_ok=True);tmp=args.out.with_suffix('.tmp');tmp.write_text(json.dumps(result,ensure_ascii=False,separators=(',',':'),allow_nan=False)+'\n',encoding='utf-8');tmp.replace(args.out)
    print(f"Built {result['date']} / through {result['through']}: {len(result['skaters'])} skaters, {len(result['goalies'])} goalies, {len(result['lines'])} line combinations")

if __name__=='__main__':main()
