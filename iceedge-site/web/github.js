'use strict';
const githubUi={status:'loading',connected:false,warning:'',branch:null,checkedAt:null,through:null,busy:false,paused:false};
const csvData=()=>data.sourceType==='moneypuck-csv';
const sourceLabel=()=>csvData()?'CSV':'Workbook';
const githubRepo='https://github.com/Sean71392/nhl-analytics-engine';
function githubPanel(){
 const g=githubUi, state=g.busy?'Working…':({loading:'Checking connection…',ready:'Connected · data available',waiting:'Connected · awaiting processed file',stale:'Connected · showing last valid data',disconnected:'Not connected',blocked:'Connection unavailable'})[g.status]||'Not connected';
 return panel('Private GitHub data source','Sean71392/nhl-analytics-engine',`<div class="panel-body github-panel"><div class="github-status"><strong>${esc(state)}</strong>${g.branch?' · '+esc(g.branch):''}${g.through?' · Stats through '+dateText(g.through):''}</div>${g.warning?'<p class="data-status error">'+esc(g.warning)+'</p>':''}<p>Upload the latest MoneyPuck skater, goalie and line CSV bundles to GitHub. GitHub Actions computes your rolling statistics and retains per-game individual xG with Python and NumPy; IceEdge reads the processed snapshot.</p><div class="github-actions"><a class="primary-button" href="/projects/iceedge-github-setup.zip" download>Download GitHub setup ZIP</a><a class="outline-button" href="${githubRepo}" target="_blank" rel="noopener noreferrer">Open repository ↗</a><button class="outline-button" id="github-refresh" ${g.busy?'disabled':''}>Refresh GitHub data</button></div><ol class="github-steps"><li>Extract the setup ZIP into your repository root, preserving the hidden .github directory. Commit and push.</li><li>Upload all three bundles to <code>iceedge-data/incoming/YYYY-MM-DD/</code> and commit together. Wait for <strong>Build IceEdge from CSVs</strong> in GitHub Actions.</li><li>Create a fine-grained access token restricted to this repository, with Contents: Read-only. Enter it below, not in chat or GitHub files.</li></ol>${g.connected?`<p class="panel-note">Credentials are encrypted server-side. Refresh loads the newest validated snapshot; the last valid dataset remains available if GitHub is temporarily unavailable.</p><button id="github-disconnect" class="outline-button" ${g.busy?'disabled':''}>Disconnect repository</button>`:`<a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener noreferrer">Create a fine-grained token ↗</a><div class="github-token-row"><label for="github-token">Repository access token</label><input id="github-token" type="password" autocomplete="off" spellcheck="false" placeholder="github_pat_…" maxlength="250"><button id="github-connect" class="primary-button" ${g.busy?'disabled':''}>Connect private repository</button></div><p class="panel-note">The site is private. This read-only token is encrypted on the server and never saved in browser storage.</p>`}<p class="panel-note">CSV files do not provide injury reports or projected starters. Matchups and current rosters come separately from the NHL feed.</p></div>`);
}
async function githubRequest(path,body){const opts=body===undefined?{cache:'no-store'}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)};const r=await fetch('/api/github/'+path,opts);const obj=await r.json();if(!r.ok)throw Error(obj.error||'GitHub request failed.');return obj}
function applyGithub(result,force=false){
 const snapshot=result.snapshot;const {snapshot:unused,...status}=result;Object.assign(githubUi,{warning:'',through:snapshot?.through||null},status);if(!snapshot||(!force&&githubUi.paused))return;
 if(snapshot.through<original.through){githubUi.warning='GitHub snapshot is older than the published CSV snapshot. Keeping the newer data.';return}
 if(!force&&data.through>snapshot.through)return;
 data={...snapshot,source:'GitHub · '+snapshot.source,github:true};githubUi.paused=false;if(!data.teams.some(t=>t.code===st.team))st.team=data.teams[0].code;
 if(nhlUi.mode!=='nhl'){nhlUi.mode='nhl';nhlUi.rosterMode='combined';loadNhlSchedule(nhlUi.date)}
}
async function syncGithub(force=false){
 if(githubUi.busy)return;githubUi.busy=true;if(force)render();
 try{applyGithub(await githubRequest('latest'+(force?'?refresh=1':'')),force)}catch(err){githubUi.status='blocked';githubUi.warning=err.message}
 finally{githubUi.busy=false;if(force||data.github||st.view==='data')render()}
}
document.addEventListener('click',async e=>{
 const el=e.target.closest('button');if(!el||githubUi.busy)return;
 if(el.id==='github-refresh'){githubUi.paused=false;syncGithub(true);return}
 if(el.id==='github-connect'){
  let input=$('#github-token'),token=input?.value.trim();if(!token){githubUi.warning='Enter a fine-grained repository access token.';render();return}input.value='';githubUi.busy=true;githubUi.warning='';render();
  try{applyGithub(await githubRequest('connect',{token}),true)}catch(err){githubUi.warning=err.message}finally{token='';githubUi.busy=false;render()}return
 }
 if(el.id==='github-disconnect'&&confirm('Disconnect this private GitHub repository and erase its saved credential?')){
  githubUi.busy=true;render();try{applyGithub(await githubRequest('disconnect',{}));if(data.github)data=original}catch(err){githubUi.warning=err.message}finally{githubUi.busy=false;render()}
 }
});
