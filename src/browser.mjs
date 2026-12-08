import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { webUrl, sameOrigin, assertPageOrigin, sensitive } from "./policy.mjs";
export class BrowserSession {
  constructor(root, {headless=false}={}) { this.headless=headless; this.root=root; this.context=null; this.page=null; this.origin=null; this.running=false; this.targets=new Map(); }
  async open(url) {
    const u=webUrl(url);
    if(this.running) throw Error("Stop the task before opening a site.");
    if(!this.context){
      await mkdir(this.root,{recursive:true});
      this.context=await chromium.launchPersistentContext(path.join(this.root,"browser-profile"),{headless:this.headless,acceptDownloads:false,serviceWorkers:"block",viewport:null});
      this.context.on("close",()=>{this.context=null;this.page=null;});
      await this.context.route("**/*",async route=>{
        const req=route.request();
        if(this.running && req.isNavigationRequest() && !sameOrigin(req.url(),this.origin)) return route.abort();
        return route.continue();
      });
      this.context.on("page",p=>{if(this.running && p!==this.page) p.close().catch(()=>{});});
    }
    if(!this.page || this.page.isClosed()) this.page=this.context.pages()[0] || await this.context.newPage();
    this.origin=u.origin;
    await this.page.goto(u.href,{waitUntil:"domcontentloaded",timeout:30000});
    return {url:this.page.url(),origin:this.origin};
  }
  async observe(){
    if(!this.page || this.page.isClosed()) throw Error("Open a browser first.");
    assertPageOrigin(this.page.url(),this.origin);
    this.targets.clear();
    const prefix=randomUUID();
    const result=await this.page.evaluate(prefix=>{
      const list=[...document.querySelectorAll("button,a[href],input:not([type=hidden]),textarea,select,[role=button],[role=link],[role=textbox],[contenteditable=true]")];
      const targets=[];
      for(const e of list){
        if(targets.length>=90) break;
        if(!e.getClientRects().length || getComputedStyle(e).visibility==="hidden" || e.disabled || e.getAttribute("aria-disabled")==="true") continue;
        const label=(e.getAttribute("aria-label") || e.labels?.[0]?.innerText || e.getAttribute("placeholder") || e.innerText || e.getAttribute("title") || e.getAttribute("name") || "").trim().slice(0,180);
        const id=targets.length+1, key=prefix+"-"+id;
        e.setAttribute("data-autoai-target",key);
        targets.push({id,key,label,tag:e.tagName.toLowerCase(),type:e.getAttribute("type")||"",name:e.getAttribute("name")||"",autocomplete:e.getAttribute("autocomplete")||"",href:e.tagName==="A"?e.href:"",editable:e.matches("input:not([type=button]):not([type=submit]):not([type=checkbox]):not([type=radio]):not([type=file]),textarea,[contenteditable=true]")});
      }
      const text=(document.body?.innerText||"").slice(0,6000);
      return {title:document.title,url:location.href,text,targets};
    },prefix);
    for(const t of result.targets) if(!sensitive(t) && (!t.href || sameOrigin(t.href,this.origin))) this.targets.set(t.id,t);
    return {...result,targets:[...this.targets.values()].map(({key,...t})=>t)};
  }
  async act(a){
    assertPageOrigin(this.page.url(),this.origin);
    if(a.action==="scroll") { await this.page.mouse.wheel(0,a.direction==="up"?-600:600); return; }
    if(a.action==="wait"){ await this.page.waitForTimeout(800); return; }
    const t=this.targets.get(a.target);
    if(!t || sensitive(t)) throw Error("Target no longer authorized.");
    const locator=this.page.locator('[data-autoai-target="'+t.key+'"]');
    if(await locator.count()!==1) throw Error("Target changed. Restart task.");
    const current=await locator.evaluate(e=>({label:(e.getAttribute("aria-label")||e.labels?.[0]?.innerText||e.getAttribute("placeholder")||e.innerText||e.getAttribute("title")||e.getAttribute("name")||"").trim().slice(0,180),type:e.getAttribute("type")||"",name:e.getAttribute("name")||"",autocomplete:e.getAttribute("autocomplete")||"",href:e.tagName==="A"?e.href:""}));
    if(sensitive(current) || current.label!==t.label || current.type!==t.type || current.name!==t.name || current.href!==t.href || (current.href&&!sameOrigin(current.href,this.origin))) throw Error("Target changed or became sensitive.");
    if(a.action==="click") await locator.click({timeout:8000});
    if(a.action==="fill") await locator.fill(a.text,{timeout:8000});
    await this.page.waitForTimeout(350);
  }
  async close(){if(this.running) throw Error("Stop the task first."); if(this.context) await this.context.close();}
}
