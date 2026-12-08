import test from "node:test";
import assert from "node:assert/strict";
import {mkdtemp,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import path from "node:path";
import {Agent} from "../src/agent.mjs";
const wait=async f=>{for(let i=0;i<100;i++){if(f())return;await new Promise(r=>setTimeout(r,10));}throw Error("timeout");};
test("agent waits for approval and reports result",async()=>{const root=await mkdtemp(path.join(tmpdir(),"autoai-"));let count=0,plans=0;const browser={page:{},running:false,targets:new Map([[1,{label:"Save",editable:false}]]),observe:async()=>({}),act:async()=>{count++;}};const agent=new Agent(browser,root,async()=>++plans===1?'{"action":"click","target":1}':'{"action":"done","summary":"Saved"}');try{agent.start("Save");await wait(()=>agent.state.status==="approval");assert.equal(count,0);assert.throws(()=>agent.decide("wrong",true));agent.decide(agent.state.pending.id,true);await wait(()=>agent.state.status==="reported");assert.equal(count,1);assert.equal(agent.state.summary,"Saved");}finally{await new Promise(r=>setTimeout(r,50));await rm(root,{recursive:true,force:true});}});
test("denied action never executes",async()=>{const root=await mkdtemp(path.join(tmpdir(),"autoai-"));let count=0;const browser={page:{},running:false,targets:new Map([[1,{label:"Save"}]]),observe:async()=>({}),act:async()=>{count++;}};const agent=new Agent(browser,root,async()=>'{"action":"click","target":1}');try{agent.start("Save");await wait(()=>agent.state.status==="approval");agent.decide(agent.state.pending.id,false);await wait(()=>agent.state.status==="stopped");assert.equal(count,0);}finally{await new Promise(r=>setTimeout(r,50));await rm(root,{recursive:true,force:true});}});
