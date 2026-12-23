'use strict';
/* NHL identities, season totals and official results remain distinct from MoneyPuck samples. */
const playerIdValid=id=>/^\d{7,9}$/.test(String(id??''));
const seasonForDate=date=>{const d=new Date(date+'T12:00:00Z');let y=d.getUTCFullYear();if(d.getUTCMonth()<6)y--;return String(y)+String(y+1)};
const seasonTitle=s=>String(s).slice(0,4)+'–'+String(s).slice(6);
const playerLink=(p,code)=>{const id=p.playerId??p.id;return playerIdValid(id)?'<button class="player-link" data-profile-id="'+esc(id)+'" data-profile-team="'+esc(code||p.team||'')+'" data-profile-name="'+esc(p.name)+'" title="Open NHL player profile">'+esc(p.name)+'</button>':esc(p.name)};
const samplePlayer=(id,code)=>playerIdValid(id)?data.skaters.find(p=>p.team===code&&String(p.playerId)===String(id)):undefined;
function combinedRows(r,code){return r.skaters.map(p=>{const x=samplePlayer(p.id,code);return {...p,csv:x||null,xgTotal:x?mx(x):null,xgRate:x?rate(x):null,xgGames:x?gp(x):null}})}
const combinedSorting={key:'xgRate',dir:-1};
const combinedFields={name:p=>p.name,position:p=>p.position||null,xgTotal:p=>p.xgTotal,xgRate:p=>p.xgRate,xgGames:p=>p.xgGames,games:p=>p.games,goals:p=>p.goals,assists:p=>p.assists,points:p=>p.points,shots:p=>p.shots,plusMinus:p=>p.plusMinus};
function combinedPanel(){const entry=nhlUi.rosters.get(st.team);if(!entry||entry.status!=='ready')return rosterPanel();
 const r=entry.data,rows=combinedRows(r,st.team),ordered=sorted(rows,combinedFields[combinedSorting.key]||combinedFields.xgRate,combinedSorting.dir),matched=rows.filter(p=>p.csv).length;
 const columns=[['name','Skater',false],['position','Pos',false],['xgRate','xG / game',true],['xgTotal','xG ('+st.window+')',true],['xgGames','xG GP',true],['games','NHL GP',true],['goals','NHL G',true],['assists','NHL A',true],['points','NHL PTS',true],['shots','NHL SOG',true],['plusMinus','+/−',true]];
 return '<div class="roster-meta"><div><strong>'+esc(team(st.team).name)+' · '+rows.length+' listed skaters</strong><small>'+matched+' matched by NHL player ID · '+(rows.length-matched)+' without team-specific xG</small></div><button class="outline-button" data-roster-refresh="1">Refresh roster</button></div><div class="blend-sources"><span><i class="source-dot csv-dot"></i>MoneyPuck · last '+st.window+' appearances · through '+esc(dateText(data.through))+'</span><span><i class="source-dot nhl-dot"></i>NHL · '+esc(r.season?seasonTitle(r.season):'current')+' '+(r.gameType===3?'playoffs':r.gameType===2?'regular season':'club statistics')+' · '+(r.statsAvailable?'retrieved '+esc(new Date(r.fetchedAt).toLocaleTimeString('en-US',{timeZone:'America/New_York',hour:'numeric',minute:'2-digit'}))+' ET':'stats unavailable')+'</span></div><div class="table-scroll combined-table"><table><thead><tr>'+columns.map(([k,l,n])=>independentHeader('combined',combinedSorting,k,l,n)).join('')+'</tr></thead><tbody>'+ordered.map(p=>'<tr>'+td(playerLink(p,st.team),'name-cell')+td(esc(p.position||'—'))+td(num(p.xgRate,3),'numeric accent')+td(num(p.xgTotal,3),'numeric')+td(num(p.xgGames,0),'numeric')+td(num(p.games,0),'numeric nhl-stat')+td(num(p.goals,0),'numeric nhl-stat')+td(num(p.assists,0),'numeric nhl-stat')+td(num(p.points,0),'numeric nhl-stat')+td(num(p.shots,0),'numeric nhl-stat')+td(p.plusMinus==null?'—':(p.plusMinus>0?'+':'')+num(p.plusMinus,0),'numeric nhl-stat')+'</tr>').join('')+'</tbody></table>'+(!rows.length?'<div class="empty">No current roster available.</div>':'')+'</div><div class="roster-note">Current NHL listed roster, not a dated or confirmed lineup. Click a player for game logs. Unmatched xG is left blank; the CSV tab retains all historical team participants.</div>';
}

const profileUi={id:null,code:null,name:'',season:null,entry:null,window:10,split:'all',metric:'goals',comparison:'gte',thresholds:{goals:1,assists:1,points:1,shots:3,xg:.5},opponent:null,back:'overview',ticket:0};
async function loadProfile(){
 const ticket=++profileUi.ticket;profileUi.entry={status:'loading'};render();
 try{const r=await apiJson('/api/nhl/player/'+profileUi.id+'/'+profileUi.season);if(ticket!==profileUi.ticket)return;if(r.player?.id!==Number(profileUi.id)||(!r.profileAvailable&&!r.logAvailable))throw Error('The NHL response was incomplete.');profileUi.entry={status:'ready',data:r};for(const code of new Set((r.games||[]).map(g=>g.team).filter(c=>data.teams.some(t=>t.code===c))))ensureClub(code,profileUi.season);}
 catch(e){if(ticket!==profileUi.ticket)return;profileUi.entry={status:'error',error:e.message};}
 if(st.view==='player')render();
}
function openProfile(el){const id=el.dataset.profileId;if(!playerIdValid(id))return;profileUi.id=id;profileUi.code=el.dataset.profileTeam;profileUi.name=el.dataset.profileName;profileUi.season=seasonForDate(activeSlateDate());profileUi.opponent=activeMatch(profileUi.code)?.opponent||null;profileUi.back=st.view==='player'?'overview':st.view;profileUi.window=10;profileUi.split='all';profileUi.metric='goals';profileUi.comparison='gte';profileUi.thresholds=Object.fromEntries(Object.entries(gameMetrics).map(([k,v])=>[k,v.default]));profileUi.entry={status:'loading'};navigate('player');loadProfile()}
function profileMetric(label,value,subtitle=''){return '<div class="profile-metric"><span>'+esc(label)+'</span><strong>'+esc(value)+'</strong>'+(subtitle?'<small>'+esc(subtitle)+'</small>':'')+'</div>'}
const totalKnown=(rows,k)=>rows.length&&rows.every(g=>typeof g[k]==='number'&&Number.isFinite(g[k]))?rows.reduce((s,g)=>s+g[k],0):rows.length===0?0:null;
const avgKnown=(rows,k)=>rows.length&&totalKnown(rows,k)!=null?totalKnown(rows,k)/rows.length:null;
const clockText=v=>v==null?'—':Math.floor(v/60)+':'+String(Math.round(v%60)).padStart(2,'0');
function filterProfileGames(games,split,opp,n){return (games||[]).filter(g=>split==='all'||(split==='opponent'?g.opponent===opp:g.venue===split)).slice(0,n)}
/* Exact player + game + team join; no rolling-average substitution for missing games. */
const gameMetrics={
 goals:{label:'Goals',abbr:'G',digits:0,step:1,default:1,max:15},
 assists:{label:'Assists',abbr:'A',digits:0,step:1,default:1,max:15},
 points:{label:'Points',abbr:'PTS',digits:0,step:1,default:1,max:20},
 shots:{label:'Shots on goal',abbr:'SOG',digits:0,step:1,default:3,max:30},
 xg:{label:'Expected goals',abbr:'xG',digits:3,step:.1,default:.5,max:10}
};
function gameXgSource(){
 if(data.sourceType==='moneypuck-csv'&&data.gameXg&&typeof data.gameXg==='object')return {through:data.through,players:data.gameXg};
 const fallback=window.ICE_GAME_XG;
 return data.sourceType==='moneypuck-csv'&&fallback?.players&&fallback.through<=data.through?fallback:null
}
function addGameXg(games,pid,source=gameXgSource()){
 const values=new Map((source?.players?.[String(pid)]||[]).map(r=>[r[0],r]));
 return games.map(g=>{const row=values.get(g.id),valid=row&&row[1]===g.team&&g.date<=source.through&&typeof row[2]==='number'&&Number.isFinite(row[2])&&row[2]>=0;return {...g,xg:valid?row[2]:null}})
}
const metricKnown=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
function metricHit(value,target,comparison){return metricKnown(value)?(comparison==='lte'?value<=target:value>=target):null}
function observedRate(rows,key,target,comparison){const known=rows.filter(g=>metricKnown(g[key])),hits=known.filter(g=>metricHit(g[key],target,comparison)).length;return {hits,known:known.length,total:rows.length,rate:known.length?hits/known.length:null}}
function sampleMetricAverage(rows,key){const known=rows.filter(g=>metricKnown(g[key]));return known.length?known.reduce((n,g)=>n+g[key],0)/known.length:null}
function profileRateCard(label,rows,key,target,comparison,hint=''){const r=observedRate(rows,key,target,comparison);return '<div class="profile-rate-card"><div class="profile-rate-title">'+esc(label)+'</div><strong>'+ (r.rate===null?'—':pct(r.rate)) +'</strong><div class="profile-rate-sub">'+(r.known?r.hits+' / '+r.known+' games met threshold':'No verified games')+'</div>'+(r.known!==r.total?'<small>'+r.known+' of '+r.total+' appearances have data</small>':'')+(hint?'<small>'+esc(hint)+'</small>':'')+'<div class="profile-rate-track"><div style="width:'+(r.rate===null?0:r.rate*100)+'%"></div></div></div>'}
function profileChart(rows,key='shots',target=3,comparison='gte'){
 const metric=gameMetrics[key]||gameMetrics.shots,series=[...rows].reverse(),max=Math.max(1,target,...series.map(g=>metricKnown(g[key])?g[key]:0)),top=(1-target/max)*100;
 return '<div class="profile-chart" aria-label="'+esc(metric.label)+' by game">'+series.map(g=>{const val=g[key],hit=metricHit(val,target,comparison);return '<div class="profile-chart-col" title="'+esc(dateText(g.date)+' vs '+(g.opponent||'—')+': '+num(val,metric.digits)+' '+metric.abbr)+'"><strong class="'+(hit===null?'muted':hit?'positive':'negative')+'">'+num(val,metric.digits)+'</strong><div class="profile-chart-track threshold-track"><span class="threshold-rule" style="top:'+top+'%"></span><div class="profile-chart-bar '+(hit===null?'missing':hit?'hit':'miss')+'" style="height:'+(metricKnown(val)?Math.max(0,val)/max*100:0)+'%"></div></div><small>'+esc(shortDate(g.date))+'</small><small>'+esc(g.opponent||'—')+'</small></div>'}).join('')+'</div>'
}
function gameResultCell(g,season){const entry=clubUi.get(clubKey(g.team,season));const r=entry?.status==='ready'?entry.data.games.find(x=>x.id===g.id&&x.date===g.date&&x.opponent===g.opponent):null;return r?'<span class="'+(r.result==='W'?'positive':r.result==='L'||r.result==='OTL'?'negative':'muted')+'">'+esc(r.result||'—')+' '+num(r.gf,0)+'–'+num(r.ga,0)+'</span>':'—'}
function profileGameAnalysis(games,p){
 const src=gameXgSource(),joined=addGameXg(games,p.id,src);
 const scope=filterProfileGames(joined,p.split,p.opponent,joined.length),rows=scope.slice(0,p.window);
 const vs=p.opponent?joined.filter(g=>g.opponent===p.opponent&&(p.split==='Home'||p.split==='Away'?g.venue===p.split:true)):[];
 const key=Object.hasOwn(gameMetrics,p.metric)?p.metric:'goals',metric=gameMetrics[key],target=p.thresholds[key],comparison=p.comparison;
 const label=(comparison==='lte'?'At most ':'At least ')+num(target,key==='xg'?1:0)+' '+metric.abbr;
 const splitLabel=p.split==='opponent'?'vs '+team(p.opponent).name:p.split==='all'?'All venues':p.split+' games';
 const controls='<div class="profile-analysis-controls"><div class="metric-choices" aria-label="Select statistic">'+Object.entries(gameMetrics).map(([k,m])=>'<button data-profile-metric="'+k+'" aria-pressed="'+(key===k)+'" class="metric-choice '+(key===k?'active':'')+'">'+esc(m.label)+'</button>').join('')+'</div><div class="profile-threshold-controls"><div class="control"><label for="profile-comparison">Threshold</label><select id="profile-comparison">'+opt('gte','At least',comparison)+opt('lte','At most',comparison)+'</select></div><div class="control threshold-value"><label for="profile-threshold">'+esc(metric.abbr)+' per game</label><input type="number" id="profile-threshold" min="0" max="'+metric.max+'" step="'+metric.step+'" value="'+esc(target)+'"></div><div class="control profile-opponent-control"><label for="profile-opponent">Head-to-head opponent</label><select id="profile-opponent">'+opt('','Choose opponent',p.opponent||'')+data.teams.filter(t=>t.code!==p.code).map(t=>opt(t.code,t.name,p.opponent)).join('')+'</select></div></div></div>';
 const rates='<div class="profile-rate-heading"><strong>'+esc(label)+'</strong><span>Historical frequency · '+esc(splitLabel)+'</span></div><div class="profile-rates">'+profileRateCard('Last 5',scope.slice(0,5),key,target,comparison)+profileRateCard('Last 10',scope.slice(0,10),key,target,comparison)+profileRateCard('Season',scope,key,target,comparison)+profileRateCard('Head-to-head',vs,key,target,comparison,p.opponent?'vs '+team(p.opponent).name+' · this season':'Select opponent')+'</div>';
 const viewControls='<div class="profile-controls"><div class="segmented" aria-label="Game log window">'+[5,10,20].map(n=>'<button data-profile-window="'+n+'" aria-pressed="'+(p.window===n)+'" class="'+(p.window===n?'active':'')+'">Last '+n+'</button>').join('')+'</div><div class="control"><label for="profile-split">Filter games</label><select id="profile-split">'+opt('all','All games',p.split)+opt('Home','Home',p.split)+opt('Away','Away',p.split)+(p.opponent?opt('opponent','vs '+team(p.opponent).name,p.split):'')+'</select></div></div>';
 const shown=observedRate(rows,key,target,comparison),xgKnown=rows.filter(g=>metricKnown(g.xg)).length;
 const summary='<div class="profile-log-summary"><div><span>Average · displayed games</span><strong>'+num(sampleMetricAverage(rows,key),key==='xg'?3:2)+' '+metric.abbr+'</strong></div><div><span>Games meeting threshold</span><strong>'+(shown.known?shown.hits+' / '+shown.known:'—')+'</strong></div><div><span>Avg xG · '+xgKnown+' / '+rows.length+' games</span><strong>'+num(sampleMetricAverage(rows,'xg'),3)+'</strong></div></div>';
 const columns=[['goals','G'],['assists','A'],['points','PTS'],['shots','SOG'],['xg','xG']];
 const average='<tr class="profile-average-row">'+td('AVG L'+rows.length,'name-cell')+td('—')+td('—')+td(avgKnown(rows,'toi')==null?'—':clockText(Math.round(avgKnown(rows,'toi'))),'numeric')+columns.map(([k])=>td(num(sampleMetricAverage(rows,k),k==='xg'?3:2),'numeric '+(key===k?'metric-selected':''))).join('')+td(num(avgKnown(rows,'plusMinus'),2),'numeric')+td(num(avgKnown(rows,'ppPoints'),2),'numeric')+'</tr>';
 const metricCell=(g,k)=>{const hit=k===key?metricHit(g[k],target,comparison):null;return td(num(g[k],gameMetrics[k].digits),'numeric '+(k===key?'metric-selected '+(hit===null?'muted':hit?'positive':'negative'):'')+(k==='xg'?' profile-xg-cell':''))};
 const grid=rows.length?'<div class="profile-chart-wrap"><div class="profile-chart-heading"><h3>'+esc(metric.label)+' by game</h3><span class="profile-threshold-legend">Dashed line: '+esc(label)+'</span></div>'+profileChart(rows,key,target,comparison)+'</div><div class="table-scroll profile-log-table"><table><thead><tr><th>Date</th><th>Opponent</th><th>Result</th><th class="numeric">TOI</th>'+columns.map(([k,l])=>'<th class="numeric '+(key===k?'metric-selected':'')+(k==='xg'?' profile-xg-cell':'')+'">'+l+'</th>').join('')+'<th class="numeric">+/−</th><th class="numeric">PP PTS</th></tr></thead><tbody>'+average+rows.map(g=>'<tr>'+td('<div class="profile-date-cell">'+esc(dateText(g.date))+'<small>'+esc(g.team||'')+'</small></div>')+td('<div class="profile-opponent-cell">'+(g.opponent?badge(g.opponent):'—')+'<span>'+esc(g.venue==='Home'?'vs':g.venue==='Away'?'@':'')+'</span></div>')+td(gameResultCell(g,p.season),'result-cell')+td(clockText(g.toi),'numeric')+columns.map(([k])=>metricCell(g,k)).join('')+td(num(g.plusMinus,0),'numeric')+td(num(g.ppPoints,0),'numeric')+'</tr>').join('')+'</tbody></table></div>':'<div class="panel-body empty">No completed game-log entries match these filters.</div>';
 const notes='<div class="roster-note">NHL game logs and game scores · MoneyPuck individual xG'+(src?' through '+esc(dateText(src.through)):' unavailable for this snapshot')+'. Missing xG is shown as a dash and excluded from rates and averages. All percentages are historical frequencies, not forecasts. Head-to-head includes this regular season only.</div>';
 return panel('NHL game log','Latest '+p.window+' matching regular-season appearances · '+rows.length+' returned',controls+rates+viewControls+summary+grid+notes,'','lower profile-game-analysis');
}

function playerPage(){const p=profileUi,entry=p.entry,stats=entry?.data,meta=stats?.player,who=meta?.name||p.name||'Player profile',saved=samplePlayer(p.id,p.code);if(!p.id)return heading('Player profile','Select a player from a roster or the skater leaderboard.')+'<button class="outline-button" data-profile-back="1">Return to dashboard</button>';
 const actions='<button class="outline-button" data-profile-back="1">Back to '+(p.back==='skaters'?'leaderboard':'matchup')+'</button><button class="outline-button" data-profile-refresh="1" '+(entry?.status==='loading'?'disabled':'')+'>Refresh NHL</button>';
 const photo=meta?.headshot&&/^https:\/\/assets\.nhle\.com\//.test(meta.headshot)?'<img class="profile-photo" src="'+esc(meta.headshot)+'" alt="'+esc(who)+'" onerror="this.hidden=true">':'';
 let html=heading('Player profile','Official NHL player history and team-specific MoneyPuck xG.',actions)+'<section class="panel profile-hero">'+(photo||badge(p.code,true))+'<div><h1>'+esc(who)+'</h1><div class="profile-identity">'+esc(team(meta?.team||p.code).name)+(meta?.position?' · '+esc(meta.position):'')+(meta?.number!=null?' · #'+esc(meta.number):'')+(meta?.shoots?' · Shoots '+esc(meta.shoots):'')+'</div><small>NHL ID '+esc(p.id)+' · '+seasonTitle(p.season)+' regular season</small></div></section>';
 html+=panel('Expected goals · MoneyPuck',esc(team(p.code).name)+' sample · through '+esc(dateText(data.through)),saved?'<div class="profile-metrics">'+profileMetric('xG (last 5)',num(saved.xg5,3),num(saved.games5,0)+' appearances')+profileMetric('xG / game (5)',num(saved.xgRate??(saved.games5?saved.xg5/saved.games5:null),3))+profileMetric('xG (last 10)',num(saved.xg10,3),num(saved.games10,0)+' appearances')+profileMetric('xG / game (10)',num(saved.games10?saved.xg10/saved.games10:null,3))+profileMetric('Goals − xG (5)',saved.goals==null||saved.xg5==null?'—':signed(saved.goals-saved.xg5),'Actual goals vs expected')+'</div>':'<div class="panel-body empty">No team-specific MoneyPuck skater record matches this NHL player ID.</div>','','lower');
 if(!entry||entry.status==='loading')return html+panel('NHL season and game logs','Official statistics','<div class="panel-body empty" role="status">Loading NHL player data…</div>','','lower');
 if(entry.status==='error')return html+panel('NHL season and game logs','Official statistics','<div class="panel-body empty" role="status">'+esc(entry.error)+' <button class="outline-button" data-profile-refresh="1">Retry</button></div>','','lower');
 const games=stats.games,season=stats.seasonStats||(games?{games:games.length,goals:totalKnown(games,'goals'),assists:totalKnown(games,'assists'),points:totalKnown(games,'points'),shots:totalKnown(games,'shots')}:null);
 html+=panel('Official NHL season production',seasonTitle(p.season)+' regular season · all listed teams · season-to-date, not a historical slate snapshot',season?'<div class="profile-metrics">'+profileMetric('Games',num(season.games,0))+profileMetric('Goals',num(season.goals,0))+profileMetric('Assists',num(season.assists,0))+profileMetric('Points',num(season.points,0))+profileMetric('Shots',num(season.shots,0))+'</div>':'<div class="panel-body empty">Season stats unavailable.</div>','','lower');
 if(!games)return html+panel('NHL game log','Game-by-game statistics','<div class="panel-body empty">NHL game logs unavailable. Season and MoneyPuck stats remain visible.</div>','','lower');
 return html+profileGameAnalysis(games,p);
}

const clubUi=new Map();
const clubKey=(code,season)=>code+'|'+season;
async function ensureClub(code,season,force=false){const k=clubKey(code,season),entry=clubUi.get(k);if(entry?.status==='loading'||(!force&&entry&&(entry.status==='error'||Date.now()-entry.time<120000)))return;
 clubUi.set(k,{status:'loading'});try{const r=await apiJson('/api/nhl/club/'+code+'/'+season);if(r.team!==code||r.season!==season||!Array.isArray(r.games))throw Error('NHL history response incomplete.');clubUi.set(k,{status:'ready',data:r,time:Date.now()});}catch(e){clubUi.set(k,{status:'error',error:e.message,time:Date.now()});}
 if(['overview','teams'].includes(st.view)||(st.view==='player'&&profileUi.season===season&&profileUi.entry?.data?.games?.some(g=>g.team===code)))render();
}
function compareContext(){const date=activeSlateDate(),m=activeMatch(st.team),opp=st.view==='teams'?st.opponent:m?.opponent;return {a:st.team,b:opp,date,season:seasonForDate(date)}}
function ensureComparison(){const {a,b,season}=compareContext();if(!b||a===b)return;ensureClub(a,season);ensureClub(b,season)}
function record(rows){const w=rows.filter(g=>g.result==='W').length,l=rows.filter(g=>g.result==='L').length,otl=rows.filter(g=>g.result==='OTL').length,u=rows.length-w-l-otl;return w+'–'+l+'–'+otl+(u?' · '+u+' unclassified':'')}
function pregameGames(rows,date){return [...rows].filter(g=>g.date<date).sort((a,b)=>b.date.localeCompare(a.date)||b.id-a.id)}
function teamForm(rows,date,opp){const g=pregameGames(rows,date),home=g.filter(x=>x.venue==='Home'),away=g.filter(x=>x.venue==='Away'),last=g.slice(0,10),h2h=g.filter(x=>x.opponent===opp);return {games:g,record:record(g),home:record(home),away:record(away),last10:record(last),last5:record(g.slice(0,5)),gf:avgKnown(g,'gf'),ga:avgKnown(g,'ga'),days:g.length?Math.round((Date.parse(date)-Date.parse(g[0].date))/86400000):null,h2h:record(h2h),h2hGames:h2h.length}}
function officialComparison(compact=false){const {a,b,date,season}=compareContext();if(!b||a===b)return compact?'':panel('NHL matchup analysis','Choose two different teams.','<div class="panel-body empty">Select another opponent to compare.</div>');
 const ae=clubUi.get(clubKey(a,season)),be=clubUi.get(clubKey(b,season)),A=ae?.status==='ready'?teamForm(ae.data.games,date,b):null,B=be?.status==='ready'?teamForm(be.data.games,date,a):null;
 const errors=[ae,be].some(e=>e?.status==='error');
 const title='NHL matchup analysis',sub='Completed regular-season games before '+esc(dateText(date))+' · '+seasonTitle(season);
 const action=compact?'<button class="outline-button" data-open-compare="1">Full comparison</button>':'<button class="outline-button" data-club-refresh="1">Refresh NHL</button>';
 const rows=[['Season record',A?.record,B?.record],['Last 10',A?.last10,B?.last10],['Goals / game',num(A?.gf,2),num(B?.gf,2)],['Goals against / game',num(A?.ga,2),num(B?.ga,2)]];
 if(!compact)rows.push(['Last 5',A?.last5,B?.last5],['Home record',A?.home,B?.home],['Away record',A?.away,B?.away],['Days since last game',num(A?.days,0),num(B?.days,0)],['Head-to-head record',A?.h2h,B?.h2h],['Head-to-head games',num(A?.h2hGames,0),num(B?.h2hGames,0)]);
 let body='<div class="nhl-comparison"><div class="nhl-compare-header"><div>'+badge(a)+'<strong>'+esc(team(a).name)+'</strong></div><span>VS</span><div>'+badge(b)+'<strong>'+esc(team(b).name)+'</strong></div></div><div class="nhl-compare-rows">'+rows.map(([label,x,y])=>'<div class="nhl-compare-row"><strong>'+esc(x??'—')+'</strong><span>'+esc(label)+'</span><strong>'+esc(y??'—')+'</strong></div>').join('')+'</div>'+((!A||!B)?'<p class="panel-note" role="status">'+(errors?'NHL game history unavailable for one or both teams. <button class="outline-button" data-club-refresh="1">Retry NHL</button>':'Loading official NHL game history…')+'</p>':'')+'<p class="panel-note">Record = W–L–OTL. '+(compact?'See full comparison for venue splits and head-to-head history.':'Days since last completed game are calendar days; historical games on the selected date are excluded. Team goal totals use official game scores, including shootout score adjustments.')+'</p></div>';
 if(!compact&&A&&B){body+='<div class="club-results"><h3>Recent completed games</h3><div class="club-results-grid">'+[A,B].map((v,i)=>'<div><strong>'+esc(team(i?b:a).name)+'</strong>'+v.games.slice(0,5).map(g=>'<div class="club-result"><span>'+esc(shortDate(g.date))+'</span><span>'+badge(g.opponent)+' '+(g.venue==='Home'?'vs':'@')+'</span><strong class="'+(g.result==='W'?'positive':g.result===null?'':'negative')+'">'+esc(g.result||'—')+' '+g.gf+'–'+g.ga+'</strong></div>').join('')+(v.games.length?'':'<p class="panel-note">No completed games before this date.</p>')+'</div>').join('')+'</div></div>'}
 return '<div class="lower">'+panel(title,sub,body,action,'nhl-comparison-panel')+'</div>';
}

document.addEventListener('click',e=>{const el=e.target.closest('button');if(!el)return;
 if(el.dataset.combinedSort&&Object.hasOwn(combinedFields,el.dataset.combinedSort)){changeIndependentSort(combinedSorting,el.dataset.combinedSort,new Set(['name','position']));render();focusSort('combined',el.dataset.combinedSort);return}
 if(el.dataset.profileId){openProfile(el);return}
 if(el.dataset.profileBack){profileUi.ticket++;navigate(profileUi.back||'overview');return}
 if(el.dataset.profileRefresh&&profileUi.id){loadProfile();return}
 if(el.dataset.profileMetric&&Object.hasOwn(gameMetrics,el.dataset.profileMetric)){profileUi.metric=el.dataset.profileMetric;render();return}
 if(el.dataset.profileWindow){profileUi.window=Number(el.dataset.profileWindow);render();return}
 if(el.dataset.openCompare){const {b}=compareContext();if(b)st.opponent=b;navigate('teams');return}
 if(el.dataset.clubRefresh){const {a,b,season}=compareContext();if(b){ensureClub(a,season,true);ensureClub(b,season,true);render()}return}
});
document.addEventListener('change',e=>{const t=e.target;
 if(t.id==='profile-split'){profileUi.split=t.value;render()}
 if(t.id==='profile-opponent'){profileUi.opponent=data.teams.some(x=>x.code===t.value)?t.value:null;if(!profileUi.opponent&&profileUi.split==='opponent')profileUi.split='all';render()}
 if(t.id==='profile-comparison'){profileUi.comparison=t.value==='lte'?'lte':'gte';render()}
 if(t.id==='profile-threshold'){const m=gameMetrics[profileUi.metric],n=Number(t.value);if(t.value!==''&&Number.isFinite(n)&&n>=0&&n<=m.max)profileUi.thresholds[profileUi.metric]=m.step===1?Math.round(n):Math.round(n*10)/10;render()}
});
