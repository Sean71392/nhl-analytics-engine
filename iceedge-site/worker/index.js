/* Build embeds only the known website assets; API paths are allowlisted. */
const NHL_BASE='https://api-web.nhle.com/v1';
const cache=new Map();
const teamCodes=new Set(['ANA','BOS','BUF','CGY','CAR','CHI','COL','CBJ','DAL','DET','EDM','FLA','LAK','MIN','MTL','NSH','NJD','NYI','NYR','OTT','PHI','PIT','SJS','SEA','STL','TBL','TOR','UTA','VAN','VGK','WSH','WPG']);
const localized=x=>typeof x==='string'?x:typeof x?.default==='string'?x.default:'';
const number=x=>typeof x==='number'&&Number.isFinite(x)?x:null;
const cleanDate=x=> /^\d{4}-\d{2}-\d{2}$/.test(x||'')&&!Number.isNaN(Date.parse(x+'T00:00:00Z'))&&new Date(x+'T00:00:00Z').toISOString().slice(0,10)===x;
const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
async function getNhl(path,ttl){
 const prior=cache.get(path);if(prior&&Date.now()-prior.time<ttl)return prior.value;
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000);
 try{const res=await fetch(NHL_BASE+path,{headers:{Accept:'application/json'},signal:controller.signal});if(!res.ok)throw new Error('NHL API '+res.status);const value=await res.json();if(cache.size>=100)cache.delete(cache.keys().next().value);cache.set(path,{value,time:Date.now()});return value;}finally{clearTimeout(timer)}
}
function scoreTeam(t){return {code:localized(t?.abbrev),name:[localized(t?.placeName),localized(t?.commonName)].filter(Boolean).join(' '),score:number(t?.score)}}
async function score(date){
 if(date!=='now'&&!cleanDate(date))return json({error:'Choose a valid date in YYYY-MM-DD format.'},400);
 try{const src=await getNhl('/score/'+date,45000);if(!Array.isArray(src.games))throw new Error('Unexpected score response');const games=src.games.map(g=>({id:number(g.id),date:cleanDate(g.gameDate)?g.gameDate:null,startTimeUTC:typeof g.startTimeUTC==='string'?g.startTimeUTC:null,state:typeof g.gameState==='string'?g.gameState:'UNKNOWN',scheduleState:g.gameScheduleState||null,period:number(g.periodDescriptor?.number),periodType:g.periodDescriptor?.periodType||null,clock:g.clock?.timeRemaining||null,away:scoreTeam(g.awayTeam),home:scoreTeam(g.homeTeam)})).filter(g=>g.away.code&&g.home.code);return json({source:'NHL Web API',fetchedAt:new Date(cache.get('/score/'+date)?.time||Date.now()).toISOString(),date:cleanDate(src.currentDate)?src.currentDate:date,previous:cleanDate(src.prevDate)?src.prevDate:null,next:cleanDate(src.nextDate)?src.nextDate:null,games});}catch{return json({error:'NHL schedule is temporarily unavailable. Try refreshing, or use the workbook board.'},502)}
}
function player(row,group,stats){let id=number(row.id),s=stats.get(id)||{};return {id,name:[localized(row.firstName),localized(row.lastName)].filter(Boolean).join(' '),number:number(row.sweaterNumber),position:localized(row.positionCode),shoots:localized(row.shootsCatches),group,headshot:nhlPhoto(row.headshot),games:number(s.gamesPlayed),goals:number(s.goals),assists:number(s.assists),points:number(s.points),shots:number(s.shots??s.shotsOnGoal),plusMinus:number(s.plusMinus)}}
async function roster(code){
 if(!teamCodes.has(code))return json({error:'Unknown NHL team.'},400);
 const [rosterResult,statsResult]=await Promise.allSettled([getNhl('/roster/'+code+'/current',300000),getNhl('/club-stats/'+code+'/now',300000)]);
 if(rosterResult.status!=='fulfilled')return json({error:'The current NHL roster is unavailable. Refresh or use workbook xG.'},502);
 const r=rosterResult.value;if(!Array.isArray(r.forwards)||!Array.isArray(r.defensemen)||!Array.isArray(r.goalies))return json({error:'The NHL roster format was not recognized.'},502);
 const s=statsResult.status==='fulfilled'?statsResult.value:null;const statsReady=Array.isArray(s?.skaters);const stats=new Map((statsReady?s.skaters:[]).map(x=>[number(x.playerId??x.id),x]));const skaters=[...r.forwards.map(x=>player(x,'Forward',stats)),...r.defensemen.map(x=>player(x,'Defense',stats))].filter(x=>x.id!==null&&x.name);const goalies=r.goalies.map(x=>player(x,'Goalie',new Map())).filter(x=>x.name);return json({source:'NHL Web API',team:code,fetchedAt:new Date(cache.get('/roster/'+code+'/current')?.time||Date.now()).toISOString(),statsAvailable:statsReady,season:s?.season??null,gameType:number(s?.gameType),skaters,goalies});
}

function nhlPhoto(v){try{const u=new URL(v);return u.protocol==='https:'&&u.hostname==='assets.nhle.com'?u.href:null}catch{return null}}
const seasonValid=v=>/^20\d{2}20\d{2}$/.test(v)&&Number(v.slice(4))===Number(v.slice(0,4))+1;
const timeSeconds=v=>{if(typeof v==='number'&&Number.isFinite(v)&&v>=0)return v;if(typeof v!=='string'||!/^\d{1,3}:[0-5]\d$/.test(v))return null;let [m,s]=v.split(':').map(Number);return m*60+s};
function normalizeGameLog(row){
 const code=localized(row.teamAbbrev),opponent=localized(row.opponentAbbrev);
 return {id:number(row.gameId),date:cleanDate(row.gameDate)?row.gameDate:null,team:teamCodes.has(code)?code:null,opponent:teamCodes.has(opponent)?opponent:null,venue:row.homeRoadFlag==='H'?'Home':row.homeRoadFlag==='R'?'Away':null,goals:number(row.goals),assists:number(row.assists),points:number(row.points),shots:number(row.shots??row.shotsOnGoal),plusMinus:number(row.plusMinus),toi:timeSeconds(row.toi),ppGoals:number(row.powerPlayGoals),ppPoints:number(row.powerPlayPoints)};
}
async function nhlPlayerProfile(id,season){
 if(!/^\d{7,9}$/.test(id)||!seasonValid(season))return json({error:'Invalid NHL player or season.'},400);
 const landingPath='/player/'+id+'/landing',logPath='/player/'+id+'/game-log/'+season+'/2';
 const [landing,logs]=await Promise.allSettled([getNhl(landingPath,300000),getNhl(logPath,180000)]);
 const l=landing.status==='fulfilled'&&landing.value&&typeof landing.value==='object'?landing.value:null;
 const raw=logs.status==='fulfilled'&&Array.isArray(logs.value?.gameLog)?logs.value.gameLog:null;
 if(!l&&!raw)return json({error:'NHL player data is temporarily unavailable.'},502);
 const playerId=number(l?.playerId);
 if(playerId!==null&&playerId!==Number(id))return json({error:'Unexpected NHL player response.'},502);
 const games=raw?[...new Map(raw.map(normalizeGameLog).filter(g=>g.id!==null&&g.date).map(g=>[g.id,g])).values()].sort((a,b)=>b.date.localeCompare(a.date)||b.id-a.id):null;
 const featured=l?.featuredStats,stat=String(featured?.season)===season?featured?.regularSeason?.subSeason:null;
 return json({source:'NHL Web API',season,gameType:2,fetchedAt:new Date().toISOString(),player:{id:Number(id),name:[localized(l?.firstName),localized(l?.lastName)].filter(Boolean).join(' ')||null,team:localized(l?.currentTeamAbbrev)||null,position:localized(l?.position)||null,number:number(l?.sweaterNumber),shoots:localized(l?.shootsCatches)||null,headshot:nhlPhoto(l?.headshot)},seasonStats:stat?{games:number(stat.gamesPlayed),goals:number(stat.goals),assists:number(stat.assists),points:number(stat.points),shots:number(stat.shots??stat.shotsOnGoal)}:null,games,profileAvailable:!!l,logAvailable:raw!==null});
}
function normalizeClubGame(g,code){
 if(number(g.gameType)!==2||!['OFF','FINAL'].includes(g.gameState)||!cleanDate(g.gameDate))return null;
 const a=scoreTeam(g.awayTeam),h=scoreTeam(g.homeTeam);
 if(a.score===null||h.score===null||a.score===h.score||!teamCodes.has(a.code)||!teamCodes.has(h.code)||![a.code,h.code].includes(code))return null;
 const home=h.code===code,own=home?h:a,opp=home?a:h,period=g.gameOutcome?.lastPeriodType??g.periodDescriptor?.periodType;
 return {id:number(g.id),date:g.gameDate,opponent:opp.code,venue:home?'Home':'Away',gf:own.score,ga:opp.score,result:own.score>opp.score?'W':period==='REG'?'L':['OT','SO'].includes(period)?'OTL':null};
}
async function nhlClubGames(code,season){
 if(!teamCodes.has(code)||!seasonValid(season))return json({error:'Invalid NHL team or season.'},400);
 const path='/club-schedule-season/'+code+'/'+season;
 try{const src=await getNhl(path,120000);if(!Array.isArray(src.games))throw Error('Unexpected NHL schedule response');
 const games=[...new Map(src.games.map(g=>normalizeClubGame(g,code)).filter(g=>g&&g.id!==null).map(g=>[g.id,g])).values()].sort((a,b)=>b.date.localeCompare(a.date)||b.id-a.id);
 return json({source:'NHL Web API',team:code,season,gameType:2,fetchedAt:new Date(cache.get(path)?.time||Date.now()).toISOString(),games});
 }catch{return json({error:'NHL team game history is temporarily unavailable.'},502)}
}

export default {async fetch(request,env={}){
 const url=new URL(request.url),path=url.pathname;if(path.startsWith('/api/github/'))return githubRoute(request,env,path);if(!['GET','HEAD'].includes(request.method))return json({error:'Method not allowed'},405);
 if(path.startsWith('/api/nhl/')){
  const playerMatch=path.match(/^\/api\/nhl\/player\/(\d+)\/(\d+)$/);if(playerMatch)return nhlPlayerProfile(playerMatch[1],playerMatch[2]);
  const clubMatch=path.match(/^\/api\/nhl\/club\/([A-Za-z]{3})\/(\d+)$/);if(clubMatch)return nhlClubGames(clubMatch[1].toUpperCase(),clubMatch[2]);
  const m=path.match(/^\/api\/nhl\/(score|team)\/([A-Za-z0-9-]+)$/);if(!m)return json({error:'Unknown NHL endpoint.'},404);
  if(m[1]==='score')return score(m[2]);return roster(m[2].toUpperCase());
 }
 const asset=ASSETS[path==='/'?'/index.html':path];if(!asset)return new Response('Not found',{status:404});
 return new Response(request.method==='HEAD'?null:Uint8Array.from(atob(asset.b64),v=>v.charCodeAt(0)),{headers:{'Content-Type':asset.type,'Cache-Control':'private, no-cache','X-Content-Type-Options':'nosniff'}});
}};
