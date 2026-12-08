const $=id=>document.getElementById(id), token=document.querySelector('meta[name=autoai-token]').content;
let pending=null,busy=false;
async function api(path,body){const response=await fetch("/api/"+path,{method:body===undefined?"GET":"POST",headers:{"X-AutoAI-Token":token,"Content-Type":"application/json"},body:body===undefined?undefined:JSON.stringify(body)});const result=await response.json();if(!response.ok)throw Error(result.error||"Request failed");return result;}
function fail(e){$("error").textContent=e.message||String(e);}
async function run(fn){if(busy)return;busy=true;$("error").textContent="";try{await fn();await refresh();}catch(e){fail(e);}finally{busy=false;}}
async function refresh(){const s=await api("state");$("status").textContent=s.status;$("current").textContent=s.browserUrl||"No active browser";$("events").textContent=s.events.map(e=>new Date(e.time).toLocaleTimeString()+"  "+e.message).join("\n");$("events").scrollTop=$("events").scrollHeight;$("summary").textContent=s.summary?(s.status==="reported"?"AI-reported result (inspect browser to verify): ":"")+s.summary:"";pending=s.pending;$("approval").hidden=!pending;if(pending){$("action").textContent=pending.action+" → "+pending.target;$("filltext").textContent=pending.text||"";}const active=["running","approval"].includes(s.status);$("start").disabled=active;$("open").disabled=active;$("close").disabled=active;$("stop").disabled=!active;}
$("open").onclick=()=>run(()=>api("open",{url:$("url").value}));
$("close").onclick=()=>run(()=>api("close",{}));
$("start").onclick=()=>run(()=>api("start",{goal:$("goal").value,maxSteps:Number($("steps").value)}));
$("stop").onclick=()=>run(()=>api("stop",{}));
$("allow").onclick=()=>pending&&run(()=>api("decision",{id:pending.id,allow:true}));
$("deny").onclick=()=>pending&&run(()=>api("decision",{id:pending.id,allow:false}));
async function check(){try{const h=await api("health"),o=h.ollama;$("health").textContent=o.online?(o.models.includes(o.model)?"AI online · "+o.model:"AI online · model missing"):"Ollama offline";const r=await api("history");$("history").textContent=r.runs.length?r.runs.map(x=>x.time.slice(0,19)+"  "+x.status+"  "+x.steps+" steps").join("\n"):"No completed runs.";}catch(e){fail(e);}}
refresh().catch(fail);check();setInterval(()=>refresh().catch(fail),1200);setInterval(check,10000);