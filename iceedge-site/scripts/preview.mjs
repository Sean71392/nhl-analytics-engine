// Node adapter for the Worker during local managed preview. No external secrets.
import {createServer} from 'node:http';
import {execFileSync} from 'node:child_process';
execFileSync(process.execPath,['scripts/build.mjs'],{stdio:'inherit'});
const {default:worker}=await import('../dist/server/index.js');
const server=createServer(async(req,res)=>{try{let response=await worker.fetch(new Request('http://localhost'+req.url,{method:req.method}));res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()))}catch{res.writeHead(500);res.end('Preview request failed')}});
const flag=name=>{const i=process.argv.indexOf(name);return i>=0?process.argv[i+1]:undefined};const port=Number(flag('--port')||process.env.PORT||4173),host=flag('--host')||'127.0.0.1';server.listen(port,host,()=>console.log('IceEdge preview on '+port));
