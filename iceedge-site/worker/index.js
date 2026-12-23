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
function player(row,group,stats){let id=number(row.id),s=stats.get(id)||{};return {id,name:[localized(row.firstName),localized(row.lastName)].filter(Boolean).join(' '),number:number(row.sweaterNumber),position:localized(row.positionCode),shoots:localized(row.shootsCatches),group,games:number(s.gamesPlayed),goals:number(s.goals),assists:number(s.assists),points:number(s.points),shots:number(s.shots??s.shotsOnGoal),plusMinus:number(s.plusMinus)}}
async function roster(code){
 if(!teamCodes.has(code))return json({error:'Unknown NHL team.'},400);
 const [rosterResult,statsResult]=await Promise.allSettled([getNhl('/roster/'+code+'/current',300000),getNhl('/club-stats/'+code+'/now',300000)]);
 if(rosterResult.status!=='fulfilled')return json({error:'The current NHL roster is unavailable. Refresh or use workbook xG.'},502);
 const r=rosterResult.value;if(!Array.isArray(r.forwards)||!Array.isArray(r.defensemen)||!Array.isArray(r.goalies))return json({error:'The NHL roster format was not recognized.'},502);
 const s=statsResult.status==='fulfilled'?statsResult.value:null;const statsReady=Array.isArray(s?.skaters);const stats=new Map((statsReady?s.skaters:[]).map(x=>[number(x.playerId??x.id),x]));const skaters=[...r.forwards.map(x=>player(x,'Forward',stats)),...r.defensemen.map(x=>player(x,'Defense',stats))].filter(x=>x.id!==null&&x.name);const goalies=r.goalies.map(x=>player(x,'Goalie',new Map())).filter(x=>x.name);return json({source:'NHL Web API',team:code,fetchedAt:new Date(cache.get('/roster/'+code+'/current')?.time||Date.now()).toISOString(),statsAvailable:statsReady,season:s?.season??null,gameType:number(s?.gameType),skaters,goalies});
}
export default {async fetch(request,env={}){
 const url=new URL(request.url),path=url.pathname;if(path.startsWith('/api/github/'))return githubRoute(request,env,path);if(!['GET','HEAD'].includes(request.method))return json({error:'Method not allowed'},405);
 if(path.startsWith('/api/nhl/')){
  const m=path.match(/^\/api\/nhl\/(score|team)\/([A-Za-z0-9-]+)$/);if(!m)return json({error:'Unknown NHL endpoint.'},404);
  if(m[1]==='score')return score(m[2]);return roster(m[2].toUpperCase());
 }
 const asset=ASSETS[path==='/'?'/index.html':path];if(!asset)return new Response('Not found',{status:404});
 return new Response(request.method==='HEAD'?null:Uint8Array.from(atob(asset.b64),v=>v.charCodeAt(0)),{headers:{'Content-Type':asset.type,'Cache-Control':'private, no-cache','X-Content-Type-Options':'nosniff'}});
}};
