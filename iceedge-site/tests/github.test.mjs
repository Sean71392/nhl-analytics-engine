import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import worker from '../dist/server/index.js';
class MemoryBucket {m=new Map();async put(k,v){this.m.set(k,v)}async get(k){return this.m.has(k)?{json:async()=>JSON.parse(this.m.get(k))}:null}async delete(k){this.m.delete(k)}}
const snapshot=JSON.parse(fs.readFileSync('web/data.js','utf8').replace(/^window\.ICE_DATA\s*=\s*/,'').trim().replace(/;$/,''));
test('owner-only GitHub connection, encrypted credentials and last-good fallback',async()=>{
 const bucket=new MemoryBucket(),email='owner@example.test',base='https://iceedge.example',env={BUCKET:bucket,ICEEDGE_GITHUB_ADMIN_EMAIL:email,ICEEDGE_GITHUB_ENCRYPTION_KEY:'ab'.repeat(32)},token='github_pat_'+'a'.repeat(40);
 let upstream=snapshot,fail=false;
 const save=globalThis.fetch;globalThis.fetch=async(u,o)=>{assert.match(String(u),/^https:\/\/api\.github\.com\/repos\/Sean71392\/nhl-analytics-engine/);assert.equal(o.headers.Authorization,'Bearer '+token);return fail?new Response('',{status:503}):Response.json(String(u).includes('/contents/')?upstream:{full_name:'Sean71392/nhl-analytics-engine',private:true,default_branch:'main'})};
 const req=(path,body,authorized=true,origin=base)=>worker.fetch(new Request(base+'/api/github/'+path,{method:body?'POST':'GET',headers:{...(authorized?{'oai-authenticated-user-email':email}:{}),Origin:origin,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})}),env);
 try{
  assert.equal((await req('latest',null,false)).status,403);
  assert.equal((await req('connect',{token},true,'https://evil.test')).status,403);
  let res=await req('connect',{token});assert.equal(res.status,200);let d=await res.json();assert.equal(d.status,'ready',JSON.stringify(d).slice(0,300));assert.equal(d.snapshot.skaters.length,snapshot.skaters.length);
  assert.ok([...bucket.m.values()].every(x=>!x.includes(token)));
  const actual=JSON.parse(fs.readFileSync('web/game-xg.js','utf8').replace(/^window\.ICE_GAME_XG\s*=\s*/,'').trim().replace(/;$/,''));
  upstream={...snapshot,gameXg:actual.players};d=await(await req('latest?refresh=1')).json();assert.equal(d.status,'ready');assert.ok(d.snapshot.gameXg['8476453'].length>10);assert.equal(d.snapshot.gameXg['8476453'][0][2],.828);
  upstream={...snapshot,gameXg:{'8476453':[[2026020590,'TBL',.828],[2026020590,'FLA',0]]}};d=await(await req('latest?refresh=1')).json();assert.equal(d.status,'stale');assert.equal(d.snapshot.gameXg['8476453'][0][2],.828);
  upstream={...snapshot,teams:[]};d=await(await req('latest?refresh=1')).json();assert.equal(d.status,'stale');assert.equal(d.snapshot.through,snapshot.through);
  fail=true;d=await(await req('latest?refresh=1')).json();assert.equal(d.status,'stale');assert.equal(d.snapshot.through,snapshot.through);
  res=await req('disconnect',{});assert.equal(res.status,200);assert.equal(bucket.m.size,0);
  assert.equal((await(await req('latest')).json()).status,'disconnected')
 }finally{globalThis.fetch=save}
});
