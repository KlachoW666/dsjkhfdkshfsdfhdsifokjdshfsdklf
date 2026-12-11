import {createBackend} from '../backend.mjs';
import path from 'node:path';
import {Readable} from 'node:stream';
const key=Symbol.for('betnext.local.database');
export function database(){
  if(!globalThis[key])globalThis[key]=createBackend(process.env.DATA_DIR||path.resolve(process.cwd(),'data'));
  return globalThis[key];
}
export async function dispatch(request){
  const url=new URL(request.url),host=request.headers.get('host')||url.host;
  const publicOrigins=(process.env.PUBLIC_ORIGINS||'').split(',').filter(Boolean),publicOrigin=publicOrigins.find(origin=>new URL(origin).host===host);
  if(!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)&&!publicOrigin)return Response.json({error:'Invalid host'},{status:403});
  const req=request.body?Readable.fromWeb(request.body):Readable.from([]);
  req.url=url.pathname+url.search;req.method=request.method;
  req.headers=Object.fromEntries(request.headers);req.headers.host=host;
  req.socket={remoteAddress:publicOrigin?(request.headers.get('x-forwarded-for')||'tunnel').split(',')[0].trim():'127.0.0.1'};
  let status=200,headers={},body=null;
  const res={writeHead(code,h){status=code;headers={...headers,...h}},end(value){body=value??null}};
  const handled=await database().handle(req,res);
  if(!handled)return Response.json({error:'Not found'},{status:404});
  return new Response(body,{status,headers});
}
