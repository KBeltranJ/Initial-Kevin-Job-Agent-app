/* Kevin BA Search Chat — guided natural-language preferences, not an AI API.
   Local history is never published to the GitHub repository. Signed-in changes
   sync to the owner's RLS-protected Supabase row for the daily search automation. */
(function(){
  "use strict";
  const KEY="kja_search_chat_messages_v1";
  const UPDATED="kja_search_chat_updated_v1";
  const LIMIT=14;
  const box=document.getElementById("searchChatMessages");
  const form=document.getElementById("searchChatForm");
  const field=document.getElementById("searchChatInput");
  const status=document.getElementById("searchChatStatus");
  const feedback=document.getElementById("searchChatFeedback");
  if(!box||!form||!field)return;
  let messages=[];
  try{
    const saved=JSON.parse(localStorage.getItem(KEY)||"[]");
    if(Array.isArray(saved))messages=saved.filter(x=>x&&typeof x.text==="string"&&typeof x.at==="string").slice(-LIMIT);
  }catch(err){console.warn("Search chat history unavailable",err);}
  let busy=false;
  function userSignedIn(){return typeof cloudSession!=="undefined" && !!cloudSession && !!cloudSession.user;}
  function saveLocal(){
    localStorage.setItem(KEY,JSON.stringify(messages.slice(-LIMIT)));
    localStorage.setItem(UPDATED,new Date().toISOString());
  }
  function serialize(){
    return messages.slice(-LIMIT).map(x=>x.at+" | "+x.text.replace(/[\r\n]+/g," ").slice(0,260)).join("\n").slice(-5000);
  }
  function parseCloud(raw){
    return String(raw||"").split("\n").filter(Boolean).map(line=>{
      const pos=line.indexOf(" | ");
      return pos<0?{at:new Date().toISOString(),text:line.slice(0,260)}:{at:line.slice(0,pos),text:line.slice(pos+3).slice(0,260)};
    }).slice(-LIMIT);
  }
  function bubble(text,side){
    const item=document.createElement("div");
    item.className="search-chat-bubble "+side;
    item.textContent=text;
    box.appendChild(item);
  }
  function render(){
    box.replaceChildren();
    bubble("Tell me what to change about your BA job search. I can save instructions for the next search, and adjust simple filters such as salary or location.","agent");
    messages.forEach(m=>bubble(m.text,"user"));
    box.scrollTop=box.scrollHeight;
    status.textContent=userSignedIn()?"Cloud connected when saved":"Local only — sign in under Criteria → Cloud Sync to connect your search changes";
  }
  function setFeedback(text,isError){
    feedback.textContent=text;
    feedback.classList.toggle("search-chat-error",!!isError);
  }
  async function pushCloud(){
    if(!userSignedIn())return false;
    const row={user_id:cloudSession.user.id,instructions:serialize(),updated_at:new Date().toISOString()};
    const result=await cloud.from("user_search_instructions").upsert(row,{onConflict:"user_id"});
    if(result.error)throw result.error;
    return true;
  }
  async function reconcileCloud(){
    render();
    if(!userSignedIn())return;
    try{
      const result=await cloud.from("user_search_instructions").select("instructions,updated_at").eq("user_id",cloudSession.user.id).maybeSingle();
      if(result.error)throw result.error;
      const remote=result.data;
      const localDate=new Date(localStorage.getItem(UPDATED)||0).getTime()||0;
      const remoteDate=new Date(remote&&remote.updated_at||0).getTime()||0;
      if(remote && remoteDate>localDate){
        messages=parseCloud(remote.instructions);
        localStorage.setItem(KEY,JSON.stringify(messages));
        localStorage.setItem(UPDATED,remote.updated_at);
        render();
        setFeedback("Your search instructions were loaded from your private cloud account.",false);
      } else if(messages.length && (!remote || localDate>remoteDate)){
        await pushCloud();
        setFeedback("Search instructions synced to your BA agent.",false);
      } else {
        setFeedback("Search Chat is connected to your BA agent.",false);
      }
    }catch(err){
      console.warn("Search chat sync:",err);
      setFeedback("Cloud sync unavailable: "+(err.message||"connection error")+". Your instructions remain on this device.",true);
    }
  }
  function applySimpleChanges(input){
    const changes=[];
    const t=input.toLowerCase();
    const sal=t.match(/\$\s*(\d{2,3})\s*k\b/)||t.match(/\b(\d{2,3})\s*k\b/)||t.match(/\$\s*(\d{2,3}),?000\b/);
    if(sal && /\b(salary|pay|minimum|at least|above|over|starting|target|from|under|include|look for|jobs)\b/.test(t)){
      const n=Number(sal[1])*1000;
      if([80000,90000,100000,110000,120000,130000].includes(n)){
        criteria.minSalary=String(n);
        changes.push("Minimum visible salary: $"+sal[1]+"K");
      }
    }
    if(/\b(remote only|only remote|fully remote|100% remote)\b/.test(t)){
      criteria.location="Remote only";changes.push("Location: Remote only");
    }else if(/\b(nyc only|only nyc|new york city only)\b/.test(t)){
      criteria.location="NYC only";changes.push("Location: NYC only");
    }else if(/\b(nyc and long island|nyc \+ long island|new york city and long island)\b/.test(t)){
      criteria.location="NYC + Long Island";changes.push("Location: NYC and Long Island");
    }else if(/\b(nyc|new york|long island)\b/.test(t)&&/\b(remote|hybrid)\b/.test(t)&&/\b(include|allow|search|look|open)\b/.test(t)){
      criteria.location="NYC / Long Island / Remote";changes.push("Location: NYC / Long Island / Remote");
    }
    if(changes.length){
      saveJSON("kja_criteria",criteria);
      applyCriteriaToUI();
      renderAll();
      if(userSignedIn())pushPreferences().catch(err=>console.warn("Criteria cloud sync",err));
    }
    return changes;
  }
  form.addEventListener("submit",async event=>{
    event.preventDefault();
    if(busy)return;
    const input=field.value.replace(/\s+/g," ").trim().slice(0,260);
    if(!input){setFeedback("Type the change you want to make.",true);return;}
    busy=true;
    const submit=form.querySelector('button[type="submit"]');
    if(submit)submit.disabled=true;
    const changes=applySimpleChanges(input);
    messages.push({text:input,at:new Date().toISOString()});
    messages=messages.slice(-LIMIT);
    saveLocal();
    field.value="";
    render();
    try{
      const synced=await pushCloud();
      if(synced)setFeedback("Saved to your BA agent for the next scheduled search."+(changes.length?" Also updated: "+changes.join("; ")+".":""),false);
      else setFeedback("Saved on this device only. Sign in under Criteria → Cloud Sync to send changes to your daily BA search."+(changes.length?" Your current filters were also updated.":""),true);
    }catch(err){
      setFeedback("Saved locally, but cloud sync failed: "+(err.message||"connection error")+". Try again after signing in.",true);
    }finally{
      busy=false;
      if(submit)submit.disabled=false;
    }
  });
  document.querySelectorAll("[data-search-chat-example]").forEach(btn=>btn.addEventListener("click",()=>{
    field.value=btn.getAttribute("data-search-chat-example")||"";
    field.focus();
  }));
  const discuss=document.getElementById("searchChatOpenChatGPT");
  if(discuss)discuss.addEventListener("click",async()=>{
    const prompt="I am updating my Kevin Job Agent BA search. My latest BA resume is the primary reference. Please help me refine these preferences for future job searches:\n\n"+(messages.length?messages.map(m=>"- "+m.text).join("\n"):"Business Analyst roles in NYC, Long Island, and remote. Salary target $100K+.");
    try{
      await navigator.clipboard.writeText(prompt);
      setFeedback("Copied your search preferences. Paste them into ChatGPT after it opens.",false);
    }catch(err){
      setFeedback("Open ChatGPT and paste your search request there. Clipboard access was unavailable.",true);
    }
    window.open("https://chatgpt.com/","_blank","noopener,noreferrer");
  });
  if(typeof cloud!=="undefined" && cloud.auth && typeof cloud.auth.onAuthStateChange==="function"){
    cloud.auth.onAuthStateChange((_event,session)=>{
      if(session)setTimeout(reconcileCloud,200);
      else render();
    });
  }
  render();
  // initCloud runs asynchronously; this catches an already authenticated user.
  setTimeout(reconcileCloud,300);
})();