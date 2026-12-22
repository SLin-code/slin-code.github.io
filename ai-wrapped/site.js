"use strict";
const repository="SLin-code/slin-code.github.io";
const zipHash="c3c7184a11a5f9a2511b690a015cd3c7d3a12d991cef29745a20f75f175984d0";
const archive=`https://slin-code.github.io/ai-wrapped/ai-wrapped.zip?v=${zipHash.slice(0,12)}`;
const installText=`请帮我下载并安装 AI Wrapped Skill（${archive}）。先核对 ZIP 的 SHA-256 为 ${zipHash}，不一致就停止。将解压后的 ai-wrapped 文件夹完整安装到当前 Agent 的用户技能目录，已有版本先问我。然后按 SKILL.md 生成我的 2026 年 AI 年报，默认汇总所有支持的本地来源。不要上传日志或报告，上榜须由我本人另行确认。`;
const boardYear=year;
const formatNumber=new Intl.NumberFormat("zh-CN");
const sampleNames=["PixelCat","taro","LemonByte","Mochi","PeachCode","indigo"];
const sampleRows=[
  [342580140,2368,271,56,38429],[284320008,2540,221,23,60620],
  [208156209,1896,287,77,28718],[189420315,1540,238,32,48432],
  [153112448,2510,204,63,45312],[90433260,978,216,51,null]
].map(([tokens,sessions,days,streak,seconds],index)=>({tokens,sessions,days,streak,seconds,login:sampleNames[index],id:index+1}));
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
    if(event.target!==dialog)return;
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
let retryAt=0;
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
function parseScore(issue){
  if(issue.pull_request||issue.user?.type!=="User"||!Number.isSafeInteger(issue.user.id)||
    !Number.isSafeInteger(issue.number)||!["open","closed"].includes(issue.state)||
    !/^[a-zA-Z0-9-]{1,39}$/.test(issue.user.login)||typeof issue.body!=="string"||issue.body.length>600)return null;
  const lines=issue.body.replace(/\r/g,"").trim().split("\n");
  if(lines.length!==7||lines[0]!=="AI Wrapped / v1"||lines[2]!=="```json"||lines[4]!=="```"||
     !["我同意公开以上数据并参加年度榜单。","我同意公开以上数据并参加年度排行榜。"].includes(lines[6]))return null;
  let score;
  try{score=JSON.parse(lines[3])}catch{return null}
  if(!score||Object.keys(score).sort().join(",")!=="days,seconds,sessions,streak,tokens,year")return null;
  const {year,tokens,sessions,days,streak,seconds}=score;
  if(![year,tokens,sessions,days,streak].every(value=>Number.isSafeInteger(value)&&value>0)||
     year!==boardYear||issue.title!==`[AI Wrapped] ${year}`)return null;
  const yearDays=(Date.UTC(year+1,0,1)-Date.UTC(year,0,1))/86400000;
  if(sessions>tokens||days>tokens||days>yearDays||streak>days||
     seconds!==null&&(!Number.isSafeInteger(seconds)||seconds<1||seconds>(yearDays*24+1)*3600))return null;
  return {year,tokens,sessions,days,streak,seconds,id:issue.user.id,login:issue.user.login,number:issue.number,closed:issue.state==="closed"};
}
async function readBoard(){
  const latest=new Map();
  for(let batch=1;batch<=40;batch++){
    const url=`https://api.github.com/repos/${repository}/issues?state=all&sort=created&direction=desc&per_page=100&page=${batch}`;
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),12000);
    let records;
    try{
      const response=await fetch(url,{credentials:"omit",signal:controller.signal,referrerPolicy:"no-referrer"});
      if(response.status===429||(response.status===403&&response.headers.get("x-ratelimit-remaining")==="0")){
        const reset=Number(response.headers.get("x-ratelimit-reset"))*1000;
        const delay=Number(response.headers.get("retry-after"))||60;
        retryAt=reset>Date.now()?reset:Date.now()+delay*1000;
        setTimeout(()=>{if(failed&&!examples)renderBoard()},retryAt-Date.now()+1000);
      }
      if(!response.ok)throw new Error("GitHub");
      records=await response.json();
    }finally{clearTimeout(timer)}
    if(!Array.isArray(records))throw new Error("无法解析记录");
    for(const issue of records){
      const item=parseScore(issue);
      if(!item)continue;
      const key=item.id+"-"+item.year;
      if(!latest.has(key)||latest.get(key).number<item.number)latest.set(key,item);
    }
    if(records.length<100)return [...latest.values()].filter(item=>!item.closed);
  }
  throw new Error("记录超出完整加载范围");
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
  const person=element("span","participant"),username=element(examples?"span":"a","",item.login);
  if(!examples){
    username.href=`https://github.com/${repository}/issues/${item.number}`;
    username.target="_blank";
    username.rel="noopener noreferrer";
  }
  person.append(avatar(item.id),username);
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
  const limited=retryAt>Date.now();
  refresh.disabled=loading||(!examples&&limited);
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
    if(limited){
      const time=new Date(Math.ceil(retryAt/60000)*60000).toLocaleTimeString("zh-CN",{hour:"2-digit",minute:"2-digit",hour12:false});
      label="访问频繁，"+time+" 后可刷新";
    }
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
  if(retryAt>Date.now())return;
  failed=false;
  loading=true;
  renderBoard();
  try{entries=await readBoard()}
  catch{failed=true}
  finally{loading=false;renderBoard()}
}
$("#refresh").onclick=refreshBoard;
if("IntersectionObserver" in window){
  const observer=new IntersectionObserver(changes=>{
    if(!changes.some(change=>change.isIntersecting))return;
    observer.disconnect();
    refreshBoard();
  },{rootMargin:"160px 0px"});
  observer.observe($("#board"));
}else refreshBoard();
