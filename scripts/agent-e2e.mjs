import { BrowserSession } from "../src/browser.mjs";
import { Agent } from "../src/agent.mjs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
const root=await mkdtemp(path.join(tmpdir(),"autoai-e2e-"));
const browser=new BrowserSession(root,{headless:true});
let steps=0, approvals=0;
const agent=new Agent(browser,root,async(goal,obs)=>{
  steps++;
  if(steps===1){const t=obs.targets.find(x=>x.label==="Professional headline");assert.ok(t);return JSON.stringify({action:"fill",target:t.id,text:"Full-Stack Developer"});}
  if(steps===2){const t=obs.targets.find(x=>x.label==="Save profile");assert.ok(t);return JSON.stringify({action:"click",target:t.id});}
  assert.match(obs.text,/Profile saved successfully/);assert.match(obs.text,/Full-Stack Developer/);
  return JSON.stringify({action:"done",summary:"Sandbox saved and observed"});
});
try {
  await browser.open("http://127.0.0.1:"+(Number(process.env.AUTOAI_PORT||4780)+1)+"/");
  agent.start("Change sandbox headline",5);
  const deadline=Date.now()+30000;
  while(browser.running&&Date.now()<deadline){
    if(agent.state.status==="approval"&&agent.state.pending){approvals++;agent.decide(agent.state.pending.id,true);}
    await new Promise(r=>setTimeout(r,80));
  }
  assert.equal(agent.state.status,"reported",JSON.stringify(agent.state));
  assert.equal(approvals,2);
  assert.match(await browser.page.locator("body").innerText(),/Full-Stack Developer/);
  console.log("PASS: actual browser agent observed, requested two approvals, edited and verified sandbox using a deterministic test planner.");
} finally {
  if(browser.running){agent.stop();for(let i=0;i<100&&browser.running;i++)await new Promise(r=>setTimeout(r,100));}
  if(!browser.running)await browser.close();
  await rm(root,{recursive:true,force:true});
}
