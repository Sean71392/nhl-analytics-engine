/* Private GitHub source for IceEdge. Only the site's authenticated owner can connect/read it. */
const GH_REPO='Sean71392/nhl-analytics-engine',GH_FILE='iceedge-data/published/latest.json';
const GH_CONFIG='github/connection-v1.json',GH_CACHE='github/latest-v1.json',GH_TTL=120000;
const VENUE_ORIGIN='https://iceedge-hockey-analytics.engagingcactus10.chatgpt.site';
const bytesToHex=bytes=>Array.from(bytes,v=>v.toString(16).padStart(2,'0')).join('');
const hexToBytes=h=>Uint8Array.from(h.match(/.{2}/g)||[],x=>parseInt(x,16));
const owner=(req,env)=>!!env.ICEEDGE_GITHUB_ADMIN_EMAIL&&req.headers.get('oai-authenticated-user-email')?.toLowerCase()===env.ICEEDGE_GITHUB_ADMIN_EMAIL.toLowerCase();
const configured=env=>!!env.BUCKET&&/^[0-9a-f]{64}$/i.test(env.ICEEDGE_GITHUB_ENCRYPTION_KEY||'');
const validOrigin=req=>{const origin=req.headers.get('Origin');return origin===new URL(req.url).origin||origin===VENUE_ORIGIN};
async function encryptionKey(env){return crypto.subtle.importKey('raw',hexToBytes(env.ICEEDGE_GITHUB_ENCRYPTION_KEY),{name:'AES-GCM'},false,['encrypt','decrypt'])}
async function encryptToken(env,token){const iv=crypto.getRandomValues(new Uint8Array(12));const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:new TextEncoder().encode(GH_REPO)},await encryptionKey(env),new TextEncoder().encode(token));return {iv:bytesToHex(iv),cipher:bytesToHex(new Uint8Array(encrypted))}}
async function decryptToken(env,obj){const val=await crypto.subtle.decrypt({name:'AES-GCM',iv:hexToBytes(obj.iv),additionalData:new TextEncoder().encode(GH_REPO)},await encryptionKey(env),hexToBytes(obj.cipher));return new TextDecoder().decode(val)}
async function readObject(env,key){const file=await env.BUCKET.get(key);return file?await file.json():null}
async function putObject(env,key,data){await env.BUCKET.put(key,JSON.stringify(data),{httpMetadata:{contentType:'application/json'}})}
function ghError(status){if(status===401||status===403)return 'GitHub denied access. Check the token expiration and repository Contents: Read-only permission.';if(status===404)return 'The repository or published snapshot is not accessible yet. Check repository permissions and the GitHub Actions run.';return 'GitHub is temporarily unavailable. Try again later.'}
async function ghFetch(path,token,raw=false){const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);try{let res=await fetch('https://api.github.com/repos/'+GH_REPO+path,{headers:{Authorization:'Bearer '+token,'User-Agent':'IceEdgeAnalytics','Accept':raw?'application/vnd.github.raw+json':'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'},signal:controller.signal,redirect:'error'});if(!res.ok){let error=new Error(ghError(res.status));error.httpStatus=res.status;throw error}if(Number(res.headers.get('Content-Length'))>5_000_000)throw Error('The processed file is too large.');const body=await res.text();if(body.length>5_000_000)throw Error('The processed file is too large.');return JSON.parse(body)}finally{clearTimeout(timer)}}
function gameXgValid(history){
 if(history===undefined)return true; // Backward compatible with older snapshots.
 if(!history||typeof history!=='object'||Array.isArray(history))return false;
 const entries=Object.entries(history);if(entries.length>2000)return false;let count=0;
 for(const [id,rows] of entries){if(!/^\d{7,9}$/.test(id)||!Array.isArray(rows)||rows.length>250)return false;const seen=new Set();
  for(const row of rows){if(!Array.isArray(row)||row.length!==3||!Number.isSafeInteger(row[0])||!/^20\d{2}02\d{4}$/.test(String(row[0]))||!teamCodes.has(row[1])||typeof row[2]!=='number'||!Number.isFinite(row[2])||row[2]<0||seen.has(row[0]))return false;seen.add(row[0]);if(++count>100000)return false}
 }return true;
}
function snapshotValid(d){if(!d||d.schemaVersion!==1||d.sourceType!=='moneypuck-csv'||!cleanDate(d.date)||!cleanDate(d.through)||d.through>d.date||!Array.isArray(d.teams)||!Array.isArray(d.skaters)||!Array.isArray(d.goalies)||!Array.isArray(d.lines)||!Array.isArray(d.matchups))return false;
 const codes=new Set(d.teams.map(t=>t.code));if(codes.size!==teamCodes.size||d.teams.length!==teamCodes.size||[...teamCodes].some(c=>!codes.has(c)))return false;
 if(d.teams.some(t=>typeof t.name!=='string'||t.name.length>100))return false;
 const num=x=>typeof x==='number'&&Number.isFinite(x),validRow=r=>r&&teamCodes.has(r.team)&&typeof r.name==='string'&&r.name.length<=160;
 if(d.skaters.length<32||d.skaters.length>2000||d.skaters.some(p=>!validRow(p)||!num(p.xg5)||!num(p.xgRate)||!num(p.xg10)||!Number.isInteger(p.games5)||p.games5<1||p.games5>5||!Number.isInteger(p.games10)||p.games10<p.games5||p.games10>10||!num(p.goals)||!num(p.shots)||!num(p.toi)||!cleanDate(p.last)))return false;
 if(d.goalies.length<32||d.goalies.length>250||d.goalies.some(p=>!validRow(p)||!num(p.gsax5)||!num(p.gsax10)||!num(p.games5)||!num(p.games10)||!cleanDate(p.last)))return false;
 if(d.lines.length<32||d.lines.length>2000||d.lines.some(p=>!validRow(p)||!num(p.xgf)||!num(p.xga)||!num(p.toi)||!num(p.games)||!cleanDate(p.last)))return false;
 if(!gameXgValid(d.gameXg)||d.matchups.length!==0||d.coverage?.skaters!==d.through||d.coverage?.goalies!==d.through||d.coverage?.lines!==d.through)return false;
 let research=d.research;if(!research||typeof research.numpy_version!=='string'||!Array.isArray(research.form)||research.form.length>2000||research.form.some(p=>!validRow(p)||!num(p.recent)||!num(p.prior)||!num(p.delta)))return false;
 let diag=research.diagnostics;if(!diag||!Number.isInteger(diag.n)||!Array.isArray(diag.bins)||diag.bins.length>20||diag.bins.some(b=>!num(b.expected)||!num(b.actual)||!num(b.n)||typeof b.label!=='string'))return false;
 return true;
}
async function refreshGithub(env,config,force=false){let stored=await readObject(env,GH_CACHE);if(!force&&stored?.checkedAt&&Date.now()-Date.parse(stored.checkedAt)<GH_TTL&&snapshotValid(stored.snapshot))return {connected:true,repo:GH_REPO,branch:config.branch,...stored,status:'ready'};
 try{let token=await decryptToken(env,config.token),data=await ghFetch('/contents/'+GH_FILE+'?ref='+encodeURIComponent(config.branch),token,true);if(!snapshotValid(data))throw Error('The processed GitHub file failed IceEdge validation. Confirm the workflow succeeded.');if(stored?.snapshot?.through>data.through)throw Error('The GitHub file is older than the last valid snapshot.');const record={snapshot:data,checkedAt:new Date().toISOString()};await putObject(env,GH_CACHE,record);return {connected:true,repo:GH_REPO,branch:config.branch,...record,status:'ready'}}catch(err){const warning=err.httpStatus?ghError(err.httpStatus):'Could not refresh the GitHub data. Check the Actions run or connection.';if(stored?.snapshot&&snapshotValid(stored.snapshot))return {connected:true,repo:GH_REPO,branch:config.branch,...stored,status:'stale',warning};return {connected:true,repo:GH_REPO,branch:config.branch,status:'waiting',warning}}
}
async function githubRoute(request,env,path){if(!owner(request,env))return json({error:'Sign in as the IceEdge site owner to manage private GitHub data.'},403);if(!configured(env))return json({error:'GitHub connection storage is not available.'},503);
 const method=request.method;try{
  if(path==='/api/github/status'&&method==='GET'){const cfg=await readObject(env,GH_CONFIG),cached=await readObject(env,GH_CACHE);return json({repo:GH_REPO,connected:!!cfg,branch:cfg?.branch??null,lastDate:cached?.snapshot?.date??null,through:cached?.snapshot?.through??null,checkedAt:cached?.checkedAt??null})}
  if(path==='/api/github/latest'&&method==='GET'){const cfg=await readObject(env,GH_CONFIG);if(!cfg)return json({repo:GH_REPO,connected:false,status:'disconnected'});return json(await refreshGithub(env,cfg,new URL(request.url).searchParams.get('refresh')==='1'))}
  if(path==='/api/github/connect'&&method==='POST'){if(!validOrigin(request))return json({error:'Invalid request origin.'},403);const body=await request.text();if(body.length>1024)return json({error:'Input too large.'},400);let token;try{token=JSON.parse(body).token?.trim()}catch{return json({error:'Invalid request.'},400)}if(typeof token!=='string'||!/^github_pat_[A-Za-z0-9_]{30,230}$/.test(token))return json({error:'Enter a fine-grained GitHub access token (github_pat_…).'},400);const repo=await ghFetch('',token);if(repo.full_name?.toLowerCase()!==GH_REPO.toLowerCase()||repo.private!==true||typeof repo.default_branch!=='string')return json({error:'This token must access the specified private repository.'},400);const cfg={repo:GH_REPO,branch:repo.default_branch,token:await encryptToken(env,token),connectedAt:new Date().toISOString()};await putObject(env,GH_CONFIG,cfg);return json(await refreshGithub(env,cfg,true))}
  if(path==='/api/github/disconnect'&&method==='POST'){if(!validOrigin(request))return json({error:'Invalid request origin.'},403);await env.BUCKET.delete(GH_CONFIG);await env.BUCKET.delete(GH_CACHE);return json({repo:GH_REPO,connected:false,status:'disconnected'})}
  return json({error:'Unknown GitHub route or method.'},404);
 }catch(err){return json({error:err.httpStatus?ghError(err.httpStatus):'Unable to complete the GitHub connection request. Check your settings and try again.'},err.httpStatus===401||err.httpStatus===403||err.httpStatus===404?400:502)}
}
