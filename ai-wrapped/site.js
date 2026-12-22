function validNickname(text){
  return typeof text==="string"&&text===text.trim()&&[...text].length<=20&&
    /[^\s\p{C}\p{M}]/u.test(text)&&!/[\p{Cc}\p{Cs}\p{Zl}\p{Zp}\u202a-\u202e\u2066-\u2069]/u.test(text);
}
function validStats(stats){
  if(!Array.isArray(stats)||stats.length!==6||!stats.every(Number.isSafeInteger))return false;
  const [year,tokens,sessions,days,streak,seconds]=stats;
  return year===2026&&tokens>0&&sessions>0&&sessions<=tokens&&days>0&&days<=365&&days<=tokens&&
    streak>0&&streak<=days&&seconds>=0&&seconds<=31539600;
}
function validReceipt(ids){
  return Array.isArray(ids)&&ids.length===4&&ids.every(id=>Number.isSafeInteger(id)&&id>=0&&id<=4294967295);
}

"use strict";
const boardAPI="https://ai-wrapped-board-2026.miracle-ll.chatgpt.site/v2/board";
const zipHash="3450e9de5d26672602539b3b84f2f76ccae70b4002b678fbfa324e6ab76b7134";
const archive=`https://slin-code.github.io/ai-wrapped/ai-wrapped.zip?v=${zipHash.slice(0,12)}`;
const installText=`请帮我下载并安装 AI Wrapped Skill（${archive}）。先核对 ZIP 的 SHA-256 为 ${zipHash}，不一致就停止。将解压后的 ai-wrapped 文件夹完整安装到当前 Agent 的用户技能目录，已有版本先问我。然后按 SKILL.md 生成我的 2026 年 AI 年报，默认汇总所有支持的本地来源。不要上传日志或年报。最后用澄清器先问我是否参与年度榜单。同意后再用澄清器展示随机昵称，允许换一个或自填。等我选定昵称后，优先用浏览器工具按 Skill 指引自动提交已确认的昵称和统计。无法直传且没有浏览器工具时，给我预填链接即可，不要反复诊断或重试。`;
const formatNumber=new Intl.NumberFormat("zh-CN");
const sampleNames=["PixelCat","taro","LemonByte","Mochi","PeachCode","indigo"];
const sampleRows=[
  [342580140,2368,271,56,38429],[284320008,2540,221,23,60620],
  [208156209,1896,287,77,28718],[189420315,1540,238,32,48432],
  [153112448,2510,204,63,45312],[90433260,978,216,51,null]
].map(([tokens,sessions,days,streak,seconds],index)=>({tokens,sessions,days,streak,seconds,alias:sampleNames[index],id:index+1}));
async function copyPrompt(button){
  try{
    await navigator.clipboard.writeText(installText);
    const label=button.querySelector("span"),icon=button.querySelector("use");
    icon.setAttribute("href","#check");
    label.textContent="口令已复制";
    clearTimeout(button.resetTimer);
    button.resetTimer=setTimeout(()=>{
      label.textContent="复制安装口令";
      icon.setAttribute("href","#copy");
    },3200);
  }catch{
    const field=$("#manual textarea");
    field.value=installText;
    $("#manual").showModal();
    field.select();
  }
}
const demo=$("#demo");
function openDemo(){
  const frame=document.createElement("iframe");
  frame.title="六页交互年报示例";
  frame.src=$("#inline-report").src.split("#")[0];
  frame.setAttribute("sandbox","allow-scripts allow-downloads");
  demo.append(frame);
  demo.showModal();
  frame.focus();
}
demo.addEventListener("close",()=>demo.querySelector("iframe")?.remove());
document.querySelectorAll("dialog").forEach(dialog=>{
  dialog.addEventListener("click",event=>{
    if(event.target!==dialog||posting)return;
    const rect=dialog.getBoundingClientRect();
    if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)dialog.close();
  });
});
document.querySelectorAll("[data-copy]").forEach(button=>button.onclick=()=>copyPrompt(button));
document.querySelectorAll("[data-preview]").forEach(button=>button.onclick=openDemo);
document.querySelectorAll("[data-close]").forEach(button=>button.onclick=()=>button.closest("dialog").close());
document.querySelectorAll("[data-rules]").forEach(button=>button.onclick=()=>$("#rules").showModal());

const results=$("#results");
const pageSize=10;
let selected="tokens",page=0,examples=false,loading=false,failed=false,entries=[];
let observer;
for(const button of document.querySelectorAll("[data-key]")){
  button.onclick=()=>{
    selected=button.dataset.key;
    page=0;
    document.querySelectorAll("[data-key]").forEach(item=>item.setAttribute("aria-pressed",item===button));
    $("#column").textContent=selected==="seconds"?"跨度（时:分:秒）":button.textContent;
    renderBoard();
  };
}
function element(tag,className,text){
  const node=document.createElement(tag);
  if(className)node.className=className;
  if(text!==undefined)node.textContent=text;
  return node;
}
const receiptKey="ai-wrapped.2026.receipt";
const recordKey="ai-wrapped.2026.row";
function receipt(){
  try{
    const value=JSON.parse(localStorage.getItem(receiptKey));
    return validReceipt(value)?value:null;
  }catch{return null}
}
function myId(){
  try{return receipt()?Number(localStorage.getItem(recordKey)):0}catch{return 0}
}
async function callBoard(query="",payload=null){
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),12000);
  try{
    const options={credentials:"omit",cache:"no-store",referrerPolicy:"no-referrer",redirect:"error",signal:controller.signal};
    if(payload!==null){
      options.method="POST";
      options.headers={"Content-Type":"text/plain;charset=UTF-8"};
      options.body=JSON.stringify(payload);
    }
    const response=await fetch(boardAPI+query,options);
    if(!response.ok)throw new Error("board");
    const rows=await response.json();
    if(!Array.isArray(rows))throw new Error("format");
    return rows;
  }finally{clearTimeout(timer)}
}
async function readBoard(){
  let cursor=0;
  const records=[];
  for(let pageNo=0;pageNo<40;pageNo++){
    const rows=await callBoard(cursor?"?after="+cursor:"");
    for(const row of rows){
      if(!Array.isArray(row)||row.length!==3)throw new Error("row");
      const [id,alias,stats]=row;
      if(!Number.isSafeInteger(id)||id<=cursor||!validNickname(alias)||!validStats(stats))throw new Error("row");
      const [,tokens,sessions,days,streak,duration]=stats;
      cursor=id;
      records.push({id,alias,tokens,sessions,days,streak,seconds:duration||null});
    }
    if(rows.length<500)return records;
  }
  throw new Error("page limit");
}
function avatar(seed){
  const shapes=[
    "M3 0h1v1h1v1h3V1h1V0h1v1H9v1h1v1h1v1h1v1h1v3h-1V6h-1v2H9v1h2v1H8V8H5v2H2V9h2V8H2V6H1v2H0V5h1V4h1V3h1V2h1V1H3zM3 4v2h2V4zm5 0v2h2V4z",
    "M1 0h2v1h1v1h5V1h1V0h2v3h1v5h-2v1H9v1H4V9H2V8H0V3h1zM3 4v2h2V4zm5 0v2h2V4zM6 7v1h1V7z",
    "M4 0h5v1h2v1h1v2h1v6h-2V9H9v1H7V9H5v1H3V9H2v1H0V4h1V2h1V1h2zM3 3v3h2V3zm5 0v3h2V3z",
    "M5 0h3v1H7v1h4v1h1v2h1v3h-2v1h-1v1H8V9H5v1H3V9H2V8H0V5h1V3h1V2h4V1H5zM2 4v3h9V4zm2 1h1v1H4zm4 0h1v1H8z"
  ];
  const palette=["#ffab87","#c1a5ff","#8cded4","#f5cd7a","#ed9dc6","#91b9ff"];
  const symbol=document.createElementNS("http://www.w3.org/2000/svg","svg");
  symbol.setAttribute("viewBox","0 0 13 10");
  symbol.setAttribute("aria-hidden","true");
  symbol.classList.add("avatar");
  symbol.innerHTML=`<path fill="${palette[seed%palette.length]}" fill-rule="evenodd" d="${shapes[seed%shapes.length]}"/>`;
  return symbol;
}
function displayScore(value){
  if(selected==="seconds"){
    const hours=floor(value/3600),minutes=floor(value%3600/60);
    return [`${String(hours).padStart(2,"0")}:${String(minutes).padStart(2,"0")}:${String(value%60).padStart(2,"0")}`,""];
  }
  return [formatNumber.format(value),{days:"天",streak:"天",sessions:"次",tokens:""}[selected]];
}
function addRow(item,place){
  const row=element("div","entry");
  const rank=element("span","rank");
  if(place<=3){
    const color=["#ffd06f","#cdd4ef","#eb996a"][place-1];
    rank.innerHTML=`<svg viewBox="0 0 16 18" aria-label="第 ${place} 名"><path fill="#9369df" d="M2 0h5v5H4V3H2zm7 0h5v3h-2v2H9z"/><path fill="${color}" d="M5 4h6v1h2v2h2v7h-2v2h-2v1H5v-1H3v-2H1V7h2V5h2z"/><text x="8" y="14" font-size="9" text-anchor="middle" font-family="monospace" font-weight="800" fill="#2c2143">${place}</text></svg>`;
  }else rank.textContent=place;
  const person=element("span","participant");
  if(!examples&&item.id===myId())row.classList.add("mine");
  const label=element("span","",item.alias);
  label.dir="auto";
  person.append(avatar(item.id),label);
  const [number,unit]=displayScore(item[selected]);
  const score=element("span","score",number);
  if(unit)score.append(element("small","",unit));
  row.append(rank,person,score);
  results.append(row);
}
function action(label,callback){
  const button=element("button","",label);
  button.onclick=callback;
  return button;
}
function renderBoard(){
  const head=$(".sheet-head");
  head.hidden=true;
  const refresh=$("#refresh");
  $("#board-title span").textContent=examples?"示例榜单":"年度榜单";
  refresh.title=examples?"返回年度榜单":"刷新榜单";
  refresh.setAttribute("aria-label",refresh.title);
  refresh.querySelector("svg").toggleAttribute("hidden",examples);
  refresh.querySelector("span").hidden=!examples;
  refresh.disabled=loading;
  results.replaceChildren();
  if(loading){
    results.append(element("p","status","加载中…"));
    return;
  }
  const pool=examples?sampleRows:entries;
  const list=pool.filter(item=>item[selected]!==null).sort((first,second)=>second[selected]-first[selected]||first.id-second.id);
  const unavailable=failed&&!examples;
  if(!list.length||unavailable){
    const box=element("div","empty"),group=element("div","companions");
    group.append(avatar(6),avatar(7),avatar(8));
    let label=pool.length?"暂无可比较的会话跨度":"等你第一个上榜";
    if(unavailable)label="暂时无法加载榜单";
    box.append(group,element("strong","",label));
    box.append(action("查看示例榜单",()=>{examples=true;page=0;renderBoard()}));
    results.append(box);
    return;
  }
  head.hidden=false;
  let place=0;
  list.forEach((item,index)=>{
    if(index===0||list[index-1][selected]!==item[selected])place=index+1;
    if(floor(index/pageSize)===page)addRow(item,place);
  });
  if(list.length>pageSize){
    const pages=element("div","pages");
    const previous=action("上一页",()=>{page--;renderBoard()}),next=action("下一页",()=>{page++;renderBoard()});
    previous.disabled=page===0;next.disabled=(page+1)*pageSize>=list.length;
    pages.append(previous,element("span","",`${page+1} / ${Math.ceil(list.length/pageSize)}`),next);
    results.append(pages);
  }
}
async function refreshBoard(){
  if(loading)return;
  page=0;
  if(examples){examples=false;renderBoard();return}
  failed=false;
  loading=true;
  renderBoard();
  try{entries=await readBoard()}
  catch{failed=true}
  finally{loading=false;renderBoard();results.dispatchEvent(new Event("loaded"))}
}
const join=$("#join"),aliasInput=$("#nickname"),consent=$("#consent"),submit=$("#submit-score");
const removeDialog=$("#remove-entry"),removeButton=$("#remove-score");
let pending=null,approvedAlias="",posting=false;
function resetConsent(){
  approvedAlias="";
  consent.checked=false;
  submit.disabled=true;
  $("#join .feedback").textContent="";
}
function randomAlias(){
  const pick=pool=>pool[crypto.getRandomValues(new Uint32Array(1))[0]%pool.length];
  aliasInput.value=pick(["薄荷","落日","熬夜","摸鱼","像素","奶茶","月光","云朵","海盐","闪电","星空","元气"])+
    pick(["橘猫","水獭","海豹","柯基","团子","兔子","松鼠","企鹅","小熊","河豚","小鹿","树懒"])+
    String(crypto.getRandomValues(new Uint8Array(1))[0]%100).padStart(2,"0");
  resetConsent();
}
function showJoin(){
  if(!location.hash.startsWith("#join="))return;
  const [source,field,...extra]=location.hash.slice(6).split("&");
  history.replaceState(null,"",location.pathname+"#board");
  if(posting||join.open||removeDialog.open)return;
  $("#board").scrollIntoView({behavior:"instant"});
  $("#board-status").textContent="";
  const stats=source.split(",").map(Number);
  if(!validStats(stats)||stats.join(",")!==source){
    $("#board-status").textContent="汇总数字无效，请从本机年报重新打开。";
    return;
  }
  let alias=null;
  if(field!==undefined){
    try{alias=decodeURIComponent(field.slice(5))}catch{alias=""}
    if(extra.length||!field.startsWith("nick=")||!validNickname(alias)){
      $("#board-status").textContent="昵称链接无效，请使用完整的上榜链接。";
      return;
    }
  }
  pending=Object.freeze(stats);
  const labels=["年份","Token 用量","会话次数","活跃天数","最长连续活跃","最长会话跨度"];
  const [year,tokens,sessions,days,streak,seconds]=stats;
  const values=[year,formatNumber.format(tokens),formatNumber.format(sessions),days+" 天",streak+" 天",
    seconds?[floor(seconds/3600),floor(seconds/60)%60,seconds%60].map(v=>String(v).padStart(2,"0")).join(":"):"无记录"];
  const box=$("#summary-values");
  box.replaceChildren();
  labels.forEach((label,i)=>box.append(element("dt","",label),element("dd","",values[i])));
  if(alias===null)randomAlias();
  else{
    aliasInput.value=alias;
    resetConsent();
  }
  submit.textContent=myId()?"确认更新":"确认上榜";
  join.showModal();
}
$("#shuffle").onclick=randomAlias;
aliasInput.oninput=resetConsent;
consent.onchange=()=>{
  const alias=aliasInput.value.trim();
  if(!validNickname(alias)){
    resetConsent();
    $("#join .feedback").textContent="昵称请填写 1 至 20 个可见字符。";
    return;
  }
  approvedAlias=consent.checked?alias:"";
  submit.disabled=!consent.checked;
};
function busy(dialog,value){
  posting=value;
  dialog.querySelectorAll("input,button").forEach(control=>control.disabled=value);
  if(!value)submit.disabled=!consent.checked;
}
for(const dialog of [join,removeDialog]){
  dialog.addEventListener("cancel",event=>{if(posting)event.preventDefault()});
}
join.onclose=()=>{
  // The close event can arrive after the next link has reopened the dialog.
  if(join.open)return;
  pending=null;
  aliasInput.value="";
  resetConsent();
};
async function changed(message){
  $("#withdraw").hidden=!receipt();
  $("#board-status").textContent=message;
  observer?.disconnect();
  examples=false;
  if(loading)await new Promise(resolve=>results.addEventListener("loaded",resolve,{once:true}));
  await refreshBoard();
}
submit.onclick=async event=>{
  const alias=aliasInput.value.trim();
  if(!event.isTrusted||posting||!join.open||!consent.checked||alias!==approvedAlias||
     !validNickname(alias)||!validStats(pending))return;
  const proof=receipt()??Array.from(crypto.getRandomValues(new Uint32Array(4)));
  try{
    localStorage.setItem(receiptKey,JSON.stringify(proof));
    if(!receipt())throw new Error();
  }catch{
    $("#join .feedback").textContent="无法保存撤榜凭据，请允许浏览器存储后重试。";
    return;
  }
  busy(join,true);
  $("#join .feedback").textContent="提交中…";
  try{
    const [id]=await callBoard("",[1,proof,alias,pending,1]);
    if(!Number.isSafeInteger(id)||id<1)throw new Error("response");
    try{localStorage.setItem(recordKey,String(id))}catch{}
    join.close();
    await changed("已上榜。请保留此浏览器的网站数据，以便更新或撤榜。");
  }catch{
    resetConsent();
    $("#withdraw").hidden=false;
    $("#join .feedback").textContent="未确认上榜结果，请先关闭窗口并刷新榜单，避免重复提交。";
  }finally{busy(join,false)}
};
$("#withdraw").hidden=!receipt();
$("#withdraw").onclick=()=>{
  $("#remove-entry .feedback").textContent="";
  removeDialog.showModal();
};
removeButton.onclick=async event=>{
  const proof=receipt();
  if(!event.isTrusted||!proof||posting||!removeDialog.open)return;
  busy(removeDialog,true);
  try{
    const [status]=await callBoard("",[0,proof]);
    if(status!==0)throw new Error("withdraw");
    localStorage.removeItem(receiptKey);
    localStorage.removeItem(recordKey);
    removeDialog.close();
    await changed("已撤榜。");
  }catch{
    $("#remove-entry .feedback").textContent="暂时无法确认撤榜结果，请稍后重试。";
  }finally{busy(removeDialog,false)}
};
showJoin();
window.addEventListener("hashchange",showJoin);
$("#refresh").onclick=refreshBoard;
if("IntersectionObserver" in window){
  observer=new IntersectionObserver(changes=>{
    if(!changes.some(change=>change.isIntersecting))return;
    observer.disconnect();
    refreshBoard();
  },{rootMargin:"160px 0px"});
  observer.observe($("#board"));
}else refreshBoard();
