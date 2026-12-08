import http from "node:http";
import { randomBytes } from "node:crypto";
import { readFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { BrowserSession } from "./browser.mjs";
import { Agent } from "./agent.mjs";
import { health } from "./model.mjs";
const port=Number(process.env.AUTOAI_PORT||4780), host="127.0.0.1", origin="http://"+host+":"+port;
const root=path.resolve(".autoai"), publicDir=fileURLToPath(new URL("../public/",import.meta.url));
await mkdir(root,{recursive:true});
const token=randomBytes(32).toString("hex"), browser=new BrowserSession(root), agent=new Agent(browser,root);
const json=(res,status,value)=>{res.writeHead(status,{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"});res.end(JSON.stringify(value));};
async function body(req){
  let s="";for await(const c of req){s+=c;if(s.length>16000)throw Error("Request too large.");}
  return JSON.parse(s||"{}");
}
const staticFiles={"/":"index.html","/app.js":"app.js","/style.css":"style.css"};
const server=http.createServer(async(req,res)=>{
  try{
    if(req.headers.host!==host+":"+port)return json(res,403,{error:"Use "+origin});
    res.setHeader("X-Content-Type-Options","nosniff");
    res.setHeader("Referrer-Policy","no-referrer");
    res.setHeader("Content-Security-Policy","default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
    const url=new URL(req.url,origin), p=url.pathname;
    if(req.method==="GET" && p in staticFiles){
      let data=await readFile(path.join(publicDir,staticFiles[p]),"utf8");
      if(p==="/")data=data.replace("AUTOAI_CSRF_TOKEN",token);
      res.writeHead(200,{"Content-Type":p==="/"?"text/html; charset=utf-8":p.endsWith(".js")?"application/javascript; charset=utf-8":"text/css; charset=utf-8","Cache-Control":"no-store"});return res.end(data);
    }
    if(!p.startsWith("/api/"))return json(res,404,{error:"Not found"});
    if(req.headers["x-autoai-token"]!==token)return json(res,403,{error:"Invalid local session"});
    if(req.method==="POST" && req.headers.origin!==origin)return json(res,403,{error:"Origin rejected"});
    if(req.method==="GET" && p==="/api/health")return json(res,200,{ok:true,ollama:await health()});
    if(req.method==="GET" && p==="/api/state")return json(res,200,{...agent.state,browserUrl:browser.page&&!browser.page.isClosed()?browser.page.url():null,origin:browser.origin});
    if(req.method==="GET" && p==="/api/history"){
      let rows=[];try{rows=(await readFile(path.join(root,"history.jsonl"),"utf8")).trim().split("\n").filter(Boolean).map(JSON.parse).slice(-30).reverse();}catch{}
      return json(res,200,{runs:rows});
    }
    if(req.method!=="POST")return json(res,404,{error:"Not found"});
    const data=await body(req);
    if(p==="/api/open"){const target=new URL(data.url);if(["localhost","127.0.0.1","[::1]"].includes(target.hostname)&&Number(target.port||80)===port)throw Error("The control dashboard cannot be an automation target.");return json(res,200,await browser.open(data.url));}
    if(p==="/api/start")return json(res,202,{id:agent.start(data.goal,Number.isInteger(data.maxSteps)?data.maxSteps:15)});
    if(p==="/api/decision"){agent.decide(data.id,data.allow);return json(res,200,{ok:true});}
    if(p==="/api/stop"){agent.stop();return json(res,200,{ok:true});}
    if(p==="/api/close"){await browser.close();return json(res,200,{ok:true});}
    return json(res,404,{error:"Not found"});
  }catch(e){return json(res,400,{error:String(e.message||e).slice(0,500)});}
});
server.listen(port,host,()=>console.log("AutoAI dashboard: "+origin));
const demo=http.createServer((req,res)=>{
  res.setHeader("Content-Type","text/html; charset=utf-8");
  res.setHeader("Content-Security-Policy","default-src 'none'; style-src 'unsafe-inline'; form-action 'self'");
  if(req.method==="POST"){
    let s="";req.on("data",c=>{s+=c;if(s.length>4000)req.destroy();});req.on("end",()=>{const name=new URLSearchParams(s).get("headline")||"";const clean=name.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));res.end("<h1>Profile saved successfully</h1><p>Headline: "+clean+"</p><a href='/'>Edit profile</a>");});return;
  }
  res.end("<!doctype html><title>AutoAI sandbox</title><h1>Sandbox profile</h1><p>This is a fake profile, not a real account.</p><form method='POST'><label for='headline'>Professional headline</label><input id='headline' name='headline' value='Student'><button type='submit'>Save profile</button></form>");
});
demo.listen(port+1,host,()=>console.log("Sandbox: http://"+host+":"+(port+1)));
for(const sig of ["SIGINT","SIGTERM"])process.on(sig,()=>{agent.stop();process.exit(0);});
