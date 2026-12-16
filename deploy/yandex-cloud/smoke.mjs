import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { WebSocket } from 'ws';
const child = spawn(process.execPath, ['dist-node/server/index.mjs'], {env:{...process.env,PORT:'3101'},stdio:['ignore','pipe','pipe']});
try {
 await new Promise((resolve,reject)=>{child.stdout.on('data', d=>{if(d.toString().includes('listening'))resolve()});child.once('exit',c=>reject(new Error('startup '+c)));});
 const page=await fetch('http://127.0.0.1:3101/'); if(page.status!==200)throw new Error('page');
 const rejected = new WebSocket('ws://127.0.0.1:3101/api/live',{origin:'https://other.test'});
 const status=await new Promise(resolve=>{rejected.on('unexpected-response',(_,r)=>{resolve(r.statusCode);r.resume();rejected.terminate()});rejected.on('error',()=>{});});
 if(status!==403)throw new Error('foreign origin not rejected');
 const ws=new WebSocket('ws://127.0.0.1:3101/api/live',{origin:'http://127.0.0.1:3101'}); ws.on('error',()=>{}); await once(ws,'open');
 let exited=false;child.once('exit',()=>exited=true);
 child.kill('SIGTERM');
 await new Promise(resolve=>setTimeout(resolve,600));
 if(exited)throw new Error('active websocket was killed');
 ws.close(); await once(child,'exit');
 console.log('OK: production HTTP 200, foreign Origin 403, active WebSocket survives SIGTERM, process exits after close. No provider call.');
}finally {child.kill('SIGKILL')}
