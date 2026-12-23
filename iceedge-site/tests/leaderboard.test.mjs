import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

test('leaderboard filters by the snapshot date, retains exact 10-day boundary, preserves team data and recalculates after refresh',async()=>{
 const els={},events={},ctx={console,document:{activeElement:null,querySelector:s=>els[s]??={innerHTML:'',textContent:'',hidden:false},querySelectorAll:()=>[],addEventListener:(n,f)=>(events[n]??=[]).push(f)},localStorage:{getItem:()=>null},history:{replaceState(){}},location:{hash:'#skaters'},setTimeout,Blob,URL,Math,fetch:async p=>Response.json(p.includes('/api/github/')?{connected:false,status:'disconnected'}:{date:'2026-12-23',games:[]})};
 ctx.window=ctx;ctx.addEventListener=()=>{};ctx.scrollTo=()=>{};vm.createContext(ctx);
 for(const f of ['data.js','import.js','research.js','lab.js','nhl.js','github.js','analytics.js','app.js'])vm.runInContext(fs.readFileSync('web/'+f,'utf8'),ctx,{filename:f});
 await new Promise(r=>setTimeout(r,0));
 const result=vm.runInContext(`{
 data={...data,through:'2026-12-22',skaters:[
 {team:'NYR',name:'Recent',pos:'C',last:'2026-12-22',xgRate:0.4},
 {team:'NYR',name:'Boundary',pos:'D',last:'2026-12-12',xgRate:0.5},
 {team:'NYR',name:'Stale',pos:'C',last:'2026-12-11',xgRate:0.9},
 {team:'NYR',name:'Missing',pos:'C',last:null,xgRate:0.8},
 {team:'NYR',name:'Future',pos:'C',last:'2026-12-23',xgRate:0.7},
 {team:'NJD',name:'Other team',pos:'C',last:20261218,xgRate:0.6}
 ]};
 st.view='skaters';st.sort='rate';st.dir=-1;st.page=99;render();
 JSON.stringify({names:skFiltered().map(x=>x.name),page:st.page,teamRoster:roster('NYR').length,
 invalid:recentlyPlayed({last:'2026-12-32'}),
 sameDay:recentlyPlayed({last:'2026-12-22'}),
 excelDate:recentlyPlayed({last:(Date.UTC(2026,11,15)-Date.UTC(1899,11,30))/dayMs}),
 nextSnapshot:recentlyPlayed({last:'2026-12-12'},'2026-12-23')})
 }`,ctx);
 assert.deepEqual(JSON.parse(result),{names:['Other team','Boundary','Recent'],page:1,teamRoster:5,invalid:false,sameDay:true,excelDate:true,nextSnapshot:false});
 assert.match(els['#content'].innerHTML,/Only skaters who played within 10 days/);
 assert.doesNotMatch(els['#content'].innerHTML,/>Stale<|>Missing<|>Future</);
 assert.match(els['#content'].innerHTML,/3 skaters/);
 assert.equal(vm.runInContext("st.filterTeam='NYR'; skFiltered().length",ctx),2);
 assert.equal(vm.runInContext("st.search='Stale'; skFiltered().length",ctx),0);
});
