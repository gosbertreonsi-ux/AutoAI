import { randomUUID } from "node:crypto";
import { appendFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { parseAction, approvalNeeded } from "./policy.mjs";
import { plan } from "./model.mjs";
export class Agent {
  constructor(browser,root,planner=plan){this.browser=browser;this.root=root;this.planner=planner;this.state={status:"idle",events:[],pending:null};this.controller=null;this.resolve=null;}
  emit(message){this.state.events.push({time:new Date().toISOString(),message}); if(this.state.events.length>100)this.state.events.shift();}
  start(goal,maxSteps=15){
    if(this.browser.running) throw Error("A task is already running.");
    if(!this.browser.page) throw Error("Open a browser first.");
    if(typeof goal!=="string" || !goal.trim() || goal.length>3000) throw Error("Enter a goal (1–3000 characters).");
    this.state={id:randomUUID(),status:"running",goal,events:[],pending:null,summary:null,step:0};
    this.controller=new AbortController();
    this.browser.running=true;
    this.run(goal,Math.min(40,Math.max(1,maxSteps))).catch(()=>{});
    return this.state.id;
  }
  async approve(action,target,signal){
    const id=randomUUID();
    this.state.pending={id,action:action.action,target:target.label||target.tag,text:action.action==="fill"?action.text:undefined};
    this.state.status="approval";
    this.emit("Awaiting approval: "+action.action+" "+(target.label||target.tag));
    const allowed=await new Promise(resolve=>{
      let timer;
      const finish=v=>{clearTimeout(timer);signal.removeEventListener("abort",abort);this.resolve=null;resolve(v);};
      const abort=()=>finish(false);
      this.resolve=finish; timer=setTimeout(()=>finish(false),180000);
      signal.addEventListener("abort",abort,{once:true}); if(signal.aborted)abort();
    });
    this.state.pending=null;this.state.status="running";
    return allowed;
  }
  decide(id,allow){if(!this.resolve || this.state.pending?.id!==id)throw Error("No matching approval.");this.resolve(allow===true);}
  stop(){if(this.browser.running){this.controller?.abort();this.resolve?.(false);}}
  async run(goal,maxSteps){
    const signal=this.controller.signal;
    let status="limit",summary="Step limit reached without verification.";
    try{
      for(let i=1;i<=maxSteps;i++){
        if(signal.aborted)throw Error("Stopped by user.");
        this.state.step=i;
        this.emit("Step "+i+": observing page");
        const o=await this.browser.observe();
        const a=parseAction(await this.planner(goal,o,this.state.events.map(e=>e.message),signal),this.browser.targets);
        if(signal.aborted)throw Error("Stopped by user.");
        if(a.action==="done"){status="reported";summary=a.summary;break;}
        if(approvalNeeded(a)){
          if(!await this.approve(a,this.browser.targets.get(a.target),signal)){status="stopped";summary="Action denied, timed out or stopped.";break;}
        }
        if(signal.aborted)throw Error("Stopped by user.");
        await this.browser.act(a);
        this.emit("Executed "+a.action+"; next observation will check outcome.");
      }
    }catch(e){status=signal.aborted?"stopped":"error";summary=String(e.message||e).slice(0,500);}
    finally{
      this.state.status=status;this.state.summary=summary;this.state.pending=null;this.browser.running=false;this.emit(summary);
      const record={id:this.state.id,status,time:new Date().toISOString(),steps:this.state.step};
      try{await mkdir(this.root,{recursive:true});await appendFile(path.join(this.root,"history.jsonl"),JSON.stringify(record)+"\n");}catch{if(this.state.id===record.id)this.emit("Could not persist run metadata.");}
    }
  }
}
