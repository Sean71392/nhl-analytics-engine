import openpyxl, json, sys
from pathlib import Path
w=openpyxl.load_workbook(sys.argv[1],data_only=True)
def rows(sheet,keys,keep):
 return [dict(zip(keys,r)) for r in w[sheet].iter_rows(min_row=2,values_only=True) if keep(r)]
def color(c, fallback):
 if not c:return fallback
 if c.type=='rgb':return '#'+c.rgb[-6:]
 if c.type=='theme':return {0:'#FFFFFF',1:'#000000',2:'#E7E6E6',3:'#44546A'}.get(c.theme,fallback)
 return fallback
teams=[]
for a,b in w['Dropdown Lists'].iter_rows(min_row=2,max_col=2):
 if a.value and b.value: teams.append(dict(code=a.value,name=b.value,bg=color(b.fill.fgColor,'#26364d'),fg=color(b.font.color,'#FFFFFF')))
d=dict(teams=teams,skaters=rows('All Skaters',['team','name','pos','xg5','xgRate','games5','toi','shots','goals','last','xg10','games10','rank','injury'],lambda r:r[0] and r[1]),goalies=rows('Goalie Data',['team','name','games5','last','gsax5','sv5','gaa5','hd5','gsax10','sv10','gaa10','games10','key'],lambda r:r[0] and r[1]),lines=rows('Line Combinations',['team','name','type','games','toi','xgf','xga','share','last'],lambda r:r[0] and r[1]),matchups=rows('Dec 16 Matchups',['team','opponent','venue','start','goalie','status','source','date'],lambda r:r[0] in [t['code'] for t in teams]),date='2026-12-16',through='2026-12-15',source='NHL_xG_Dashboard_Dec16_Updated (2).xlsx')
Path(__file__).parent.joinpath('web','data.js').write_text('window.ICE_DATA='+json.dumps(d,ensure_ascii=False,separators=(',',':'))+';\n')
print({k:len(v) for k,v in d.items() if isinstance(v,list)})
