
"use strict";
const $=selector=>document.querySelector(selector);
const round=Math.round, floor=Math.floor;
const limit=(value,low=0,high=1)=>Math.min(high,Math.max(low,value));
function generator(seed){
  return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
}
function mix(first,last,ratio){
  return first.map((value,index)=>round(value+(last[index]-value)*limit(ratio)));
}
const rgb=color=>`rgb(${color.join(",")})`;
function scaleColor(palette,weight){
  const index=Math.min(palette.length-2,Math.max(0,palette.findIndex(stop=>stop[0]>=weight)-1));
  const [start,shade]=palette[index], [end,next]=palette[index+1];
  return mix(shade,next,(weight-start)/(end-start));
}
function sparkle(context,left,top,size,color){
  context.fillStyle=color;
  context.fillRect(left,top-size,1,2*size+1);
  context.fillRect(left-size,top,2*size+1,1);
  if(size>=3)context.fillRect(left-1,top-1,3,3);
}
function sprite(context,rows,palette,left,top,pixel=1){
  rows.forEach((row,vertical)=>Array.from(row).forEach((key,horizontal)=>{
    if(palette[key]){
      context.fillStyle=palette[key];
      context.fillRect(left+horizontal*pixel,top+vertical*pixel,pixel,pixel);
    }
  }));
}
const robot=[
  "         **         ",
  "        *##*        ",
  "         ==         ",
  "         ==         ",
  "    ************    ",
  "   *############*   ",
  "  *##++++++++++##*  ",
  "  *#+==========+##* ",
  " ++#=..........=+#* ",
  " ++#=..o....o..=+#*+",
  " ++#=..o....o..=+#*+",
  " ++#=..........=+#*+",
  "  *#+==========+**  ",
  "   *+++++++++++**   ",
  "    *==========*    ",
  "   +*#########**+   ",
  "  +#*+#+++++#+*#+   ",
  "  +#*+#+++++#+*#+   ",
  "  *=*+++++++++*=*   ",
  "    *=========*     ",
  "    +##+  +##+      ",
  "   *====**====*     "
];
const botColors={"*":"#685799","#":"#fff0d4","+":"#bdafea","=":"#41336c",".":"#151534","o":"#e4d9ff"};
const cat=[
  "    hh               mm",
  "    hdm             mpx",
  "    hddm           mppx",
  "    hdpdm         mppdx",
  "    hdmpdm       mpdxdx",
  "    hdmmpdmmmmmmmpdxxdx",
  "    hdmppddddddddxxxxdx",
  "    hdpddxxxxxxxxxxxxxx",
  "   hmddxxxxxxxxxxxxxxxx",
  "   hdxxxxxxxxxxxxxxxxxxx",
  "  hmdxxxxxxxxxxxxxxxxxxx",
  "  hdxxxhhxxxxxxxxxxxxxxx",
  "  mdxxxhhxxxxxxxxxxxxxxx",
  " hmdxxxhhxxxxxxxxxxxxxxx",
  "  mddxxxxxxxxxxxxxxxxxxx",
  "hhhhhxxxxxxxxxxxxxxxxxx",
  "   lddxxxxxxxxxxxxxxxxxx",
  "  llldddxxxxxxxxxxxxxxx",
  " l   lddddxxxxxxxxxxx",
  "      lddddddxxxxxxx",
  "     hhhmmmmmmmmmmmmmm",
  "     hhoooooooooooooorr     mm",
  "     mooooooorrrrrrrrrmmmmmooom",
  "      lrrrrrrrrrrxxxrrooooooorrm",
  "      lppddddxxxxxxxxrrrrrr   rr",
  "     llpdddxxxxxxxxxx rr",
  "     lppddxxxxxxxxxxx  rr",
  "     lpdddxxxxxxxxxxxx  rr",
  "    llpddxxxxxxxxxxxxxx  r",
  "    lpdddxxxxxxxxxxxxxxx",
  "    lpddxxxxxxxxxxxxxxxxx",
  "    lpddxxxxxxxxxxxxxxxxxx",
  "    lpddxxxxxxxxxxxxxxxxxx",
  "    lpddxxxxxxxxxxxxxxxxxxx",
  "    lpdddxxxxxxxxxxxxxxxxxx",
  "    lppddxxxxxxxxxxxxxxxxxx",
  "    lppddxxxxxxxxxxxxxxxxxx",
  "    lppddxxxxxxxxxxxxxxxxx",
  "   lllpddxxxxxxxxxxxxxxxx",
  "  lpppdddxxxxxxxxxxxxxxx",
  "  xxxxxxxxxxxxxxxxxxxxx"
];
const fur={x:"#100e2c",d:"#251d50",p:"#51407d",l:"#ada1fa",m:"#ffac78",h:"#ffebac",o:"#ff765f",r:"#ac4059"};
const tail=[
  "         mm",
  "        mddm",
  "       mxxxx",
  "       dxxxx",
  "       dxxxx",
  "        pxxxx",
  "        pxxxx",
  "         pxxxx",
  "         dxxxx",
  "         dxxxx",
  "        pxxxx",
  "       pxxxxx",
  "      pxxxxx",
  "ppppppxxxxx",
  "xxxxxxxxxx",
  "xxxxxxxxx",
  "xxxxxxx"
];
const botOffset=40;
function companions(context,left,base,pixel){
  function block(horizontal,vertical,width,height,color){
    context.fillStyle=color;
    context.fillRect(left+horizontal*pixel,base+vertical*pixel,width*pixel,height*pixel);
  }
  block(-15,0,52,2,"#110f2a");
  block(botOffset+1,0,18,2,"#110f2a");
  sprite(context,cat,fur,left,base-cat.length*pixel,pixel);
  sprite(context,tail,fur,left+22*pixel,base-tail.length*pixel,pixel);
  for(let row=0;row<15;row++){
    const offset=floor(row/3);
    block(-20+offset,-17+row,19,1,"#302b56");
    block(-20+offset,-17+row,1,1,"#ffc5a4");
    block(-19+offset,-17+row,16,1,row===0?"#d1c6ff":"#62599b");
    if(row>1)block(-18+offset,-17+row,14,1,"#514885");
    block(-2+offset,-17+row,1,1,"#e2ddff");
  }
  block(-16,-2,26,1,"#d4d0ff");block(-15,-1,24,1,"#645eab");
  sparkle(context,left-9*pixel,base-10*pixel,2*pixel,"#e9e5ff");
  sprite(context,robot,botColors,left+botOffset*pixel,base-robot.length*pixel,pixel);
}
function landscape(canvas,night=false,poster=false,landing=false){
  const context=canvas.getContext("2d",{alpha:false});
  const width=canvas.width,height=canvas.height,ratio=width/height;
  const phone=landing?innerWidth<=740:ratio<.87||poster||innerWidth<600;
  const random=generator(65037);
  const unit=Math.min(width/(phone?260:540),height/330);
  const horizon=round(height*(landing?(phone?.849:.694):phone?.812:night?.78:.681));
  const sunX=round(width*(landing?(phone?.54:.719):phone?.61:.722));
  const sunY=round(height*(landing?(phone?.74:.435):phone?.676:night?.58:.466));
  const radius=round(Math.min(height*(landing?(phone?.068:.126):phone?.061:.103),width*.113));
  const stars=[],reflections=[];
  const shades=night?[
    [0,[8,10,32]],[.36,[20,23,61]],[.66,[48,44,105]],[.84,[101,80,166]],[1,[247,152,171]]
  ]:[
    [0,[9,10,40]],[.2,[22,23,70]],[.43,[58,53,135]],[.61,[108,78,173]],
    [.765,[196,105,173]],[.89,[255,151,132]],[1,[255,205,139]]
  ];
  const field=context.createImageData(width,height);
  for(let vertical=0;vertical<horizon;vertical++){
    const altitude=(vertical/(horizon-1))**(phone?1.76:1.15);
    const band=scaleColor(shades,round(altitude*95)/95);
    for(let horizontal=0;horizontal<width;horizontal++){
      const radiusX=(horizontal-sunX)/radius,radiusY=(vertical-sunY)/radius;
      const halo=Math.exp(-radiusX*radiusX*.081-radiusY*radiusY*.29);
      const dusk=Math.exp(-radiusX*radiusX*.022-radiusY*radiusY*.098);
      const light=night?0:halo*.67+dusk*.28;
      const shine=night?0:Math.exp(-(radiusX*radiusX+radiusY*radiusY)*.7);
      const fade=limit(1-Math.abs((horizontal-sunX)/width)*(phone?.21:.82),.3,1);
      const offset=(vertical*width+horizontal)*4;
      const grain=(random()-.5)*3;
      field.data[offset]=(band[0]+(255-band[0])*light+45*shine)*fade+grain;
      field.data[offset+1]=(band[1]+(142-band[1])*light+59*shine)*fade+grain;
      field.data[offset+2]=(band[2]+(155-band[2])*light+12*shine)*(.26+.74*fade)+grain;
      field.data[offset+3]=255;
    }
  }
  context.putImageData(field,0,0);
  function box(left,top,wide,tall,color){
    context.fillStyle=color;context.fillRect(round(left),round(top),round(wide),round(tall));
  }
  const nearText=(left,top)=>phone?top<height*.5:left<width*.51&&top<height*.76;
  for(let index=0;index<width*height/285;index++){
    const left=floor(random()*width),top=floor(random()*sunY*1.08);
    const alpha=.12+random()**3*.73;
    if(Math.hypot(left-sunX,top-sunY)<radius*1.42)continue;
    box(left,top,1,1,`rgba(197,202,255,${alpha})`);
    if(random()<.055&&!nearText(left,top))stars.push([left,top,random()<.8?1:2,random()*7]);
  }
  for(const [horizontal,vertical,size] of [[.064,.245,2],[.42,.14,1],[.52,.295,2],[.91,.2,2],[.82,.127,1],[.64,.374,1],[.255,.066,1],[.163,.837,2]]){
    const left=round(width*horizontal),top=round(height*vertical);
    if(nearText(left,top))continue;
    sparkle(context,left,top,size,"#dce5ff");
    stars.push([left,top,size,random()*6]);
  }
  function comet(horizontal,vertical,length){
    const left=round(horizontal*width),top=round(vertical*height);
    for(let step=0;step<length;step++){
      box(left+step,top-floor(step*.43),1,1,`rgba(223,223,255,${(1-step/length)**1.9})`);
      if(step<length*.61&&step%3===0)box(left+step,top-floor(step*.43)+1,1,1,"#aca2fc69");
    }
    sparkle(context,left,top,1,"#fffcee");
  }
  comet(phone?.69:.594,phone?.51:.235,round(unit*61));
  if(!phone)comet(.877,.294,round(unit*26));
  if(!night)for(let vertical=-radius;vertical<=radius;vertical++){
    const half=round(Math.sqrt(radius*radius-vertical*vertical));
    const heightRatio=(vertical+radius)/radius/2;
    const color=night?[178,184,245]:mix([255,253,208],[255,190,133],heightRatio**2);
    box(sunX-half,sunY+vertical,half*2+1,1,rgb(color));
  }
  function wisp(horizontal,vertical,length,thick,color){
    const left=round(width*horizontal),top=round(height*vertical);
    for(let layer=0;layer<thick;layer++){
      const start=random()*.46;
      box(left+length*start,top+layer,length*(1-start-random()*.32),1,color);
      box(left+length*(random()-.24),top+layer+1,length*random()*.25,1,color);
    }
  }
  for(let index=0;index<54;index++){
    const horizontal=random();
    const altitude=.81+random()*.178;
    wisp(horizontal,altitude*horizon/height,unit*(10+random()*87),1+floor(random()*2),night?"#d9baff36":"#ffe3a580");
  }
  function cloud(anchorX,anchorY,span,depth,palette){
    const count=round(span*width);
    const ridge=Array(count).fill(0);
    const base=round(anchorY*height);
    const start=round((anchorX-span/2)*width);
    for(let step=0;step<70;step++){
      const center=round(random()*count);
      const bump=(.15+.86*random())*depth*unit*Math.sin(Math.PI*center/count)**.8;
      const wide=bump*(.85+random()*1.25);
      for(let point=Math.max(0,floor(center-wide));point<Math.min(count,center+wide);point++){
        ridge[point]=Math.max(ridge[point],bump*Math.sqrt(Math.max(0,1-((point-center)/wide)**2)));
      }
    }
    for(let point=0;point<count;point++){
      const left=point+start;
      const tall=round(Math.min(ridge[point],point*.68,(count-point)*.66)+Math.sin(point*.43)*.75+random()*.9);
      if(tall<1)continue;
      const top=base-tall;
      const shade=limit((tall/(depth*unit))*.67+.28);
      const edge=Math.max(1,round(1.5*shade*unit+Math.sin(point*.38)*.8));
      box(left,top,1,tall,palette[2]);
      box(left,top,1,Math.min(tall,edge+round(tall*.2+Math.sin(point*.17)+random())),palette[1]);
      box(left,top,1,Math.min(tall,edge),palette[0]);
    }
    for(let index=0;index<count*.35;index++){
      const point=floor(random()*count);
      const tall=floor(ridge[point]);
      if(tall>1)box(start+point,base-floor(random()*tall*.62),random()*tall*1.25,1,random()<.19?palette[0]:palette[1]);
    }
    for(let index=0;index<9;index++)wisp((start+count*random()*.8)/width,(base+random()*4)/height,count*(.12+random()*.3),1,palette[2]);
  }
  const highClouds=night?["#5b5496","#473d80","#34366c"]:["#ffb18d","#e67ba1","#ac5da2"];
  const middleClouds=night?["#7165a9","#4b4089","#37326c"]:["#ffac8d","#c868a6","#8051a1"];
  const lowClouds=night?["#494783","#37366f","#262454"]:["#bc69ab","#804fa6","#533f91"];
  const level=(distance)=>((horizon-distance*unit)/height);
  cloud(.946,level(57),.32,42,middleClouds);
  cloud(.995,level(39),.25,53,lowClouds);
  cloud(.48,level(47),.286,22,middleClouds);
  cloud(.428,level(32),.39,27,lowClouds);
  cloud(.60,level(31),.192,12,highClouds);
  cloud(.832,level(29),.18,14,highClouds);
  cloud(.106,level(48),.39,36,lowClouds);
  cloud(.19,level(25),.31,23,lowClouds);
  if(!night){
    wisp(sunX/width-.047,(sunY+radius*.55)/height,radius*1.6,2,"#ffa684bb");
    wisp(sunX/width-.125,(sunY+radius*.75)/height,radius*2,1,"#ffb590");
    wisp(sunX/width+.01,(sunY+radius*.84)/height,radius*1.4,2,"#ff9b87");
  }
  const noise=Array.from({length:2048},()=>random()-.5);
  function wave(point){
    const start=floor(point);
    return noise[start%2048]+(noise[(start+1)%2048]-noise[start%2048])*(point-start);
  }
  function hills(layer,baseHeight,slope,tint,bright){
    for(let left=0;left<width;left++){
      const position=left/width,dist=Math.abs(position-sunX/width);
      const positionX=left/unit+layer*342;
      const shape=wave(positionX/49)*18+wave(positionX/18)*9+wave(positionX/6)*4+wave(positionX/2)*2+random()*1.3;
      const top=horizon-round((baseHeight+slope*Math.pow(dist,1.28)+shape)*unit);
      const shine=Math.exp(-dist*dist*42);
      box(left,top,1,horizon-top+1,rgb(mix(tint,bright,shine)));
    }
  }
  hills(1,22,140,[101,67,151],[234,121,150]);
  hills(2,14,117,[64,52,127],[177,90,155]);
  hills(3,7,105,[41,38,95],[119,76,144]);
  const waterEnd=height;
  for(let vertical=horizon;vertical<waterEnd;vertical++){
    const depth=(vertical-horizon)/(waterEnd-horizon);
    const base=mix([124,85,166],[22,24,65],depth**.6);
    box(0,vertical,width,1,rgb(base));
    const beam=width*(.092+depth*.09);
    for(let step=-16;step<16;step++){
      const amount=Math.exp(-step*step/64)*(.86-depth*.69);
      box(sunX+beam*step/16,vertical,Math.ceil(beam/16)+1,1,rgb(mix(base,[255,150,145],amount)));
    }
    for(let index=0;index<width*.09;index++){
      const left=floor(random()*width);
      const length=1+floor(random()*(5+depth*14));
      const sunPath=Math.abs((left-sunX)/beam);
      const light=sunPath<random()*(.52+depth*.48);
      const shade=light?(random()<.55?"#ffcb92":"#ffebae"):random()<.42?"#b28bdf64":"#352a765e";
      context.globalAlpha=(1-depth*.78)*(.2+random()*.79);
      box(left,vertical,length,1,shade);
      if(light&&random()<.12)reflections.push([left,vertical,length,random()*7]);
    }
    context.globalAlpha=1;
  }
  function city(start,end,baseline,size,shade){
    for(let position=start;position<end;){
      const wide=2+floor(random()*5*unit);
      const tall=1+floor((2+random()**3*size)*unit);
      const top=baseline-tall;
      const color=rgb(mix(shade,[195,99,163],limit(1-Math.abs(position-sunX)/width*6)*.52+random()*.26));
      box(position,top,wide,tall,color);
      if(tall>size*.64)box(position+1,top-2,wide-2,2,color);
      if(tall>size*.71&&random()<.55){
        box(position+1,top-6,1,6,color);box(position+1,top-6,1,1,"#ffaf9c");
      }
      for(let horizontal=position;horizontal<position+wide-1;horizontal+=2){
        for(let vertical=top+1;vertical<baseline;vertical+=2){
          if(random()<.36)box(horizontal,vertical,1,1,random()<.75?"#ffb07c":"#ffe3a5");
        }
      }
      position+=wide;
    }
  }
  city(0,width,horizon,12,[77,55,139]);
  function bank(origin,direction,span,offset,shade,tall){
    for(let distance=0;distance<span;distance++){
      const horizontal=origin+distance*direction;
      const scale=(1-distance/span);
      const top=round(horizon+offset-unit*((tall+wave(distance/30)*21+wave(distance/12)*9+wave(distance/4)*5+random()*3)*scale));
      box(horizontal,top,1,horizon+offset-top+1,shade);
      if(random()<.43&&scale>.07){
        const spot=round(top+(horizon+offset-top)*Math.sqrt(random()));
        const color=random()>.52?"#ffba81":"#ef839d";
        box(horizontal,spot,1+floor(random()*2),1,color);
        if(random()<.25)box(horizontal,horizon+offset+random()*7,1,random()*3,color+"99");
      }
    }
  }
  bank(0,1,round(sunX*.95),round(12*unit),"#49347f",64);
  bank(width-1,-1,round((width-sunX)*.83),round(8*unit),"#573777",48);
  city(0,sunX*.758,horizon+round(7*unit),22,[41,36,91]);
  bank(0,1,round(sunX*.77),round(26*unit),"#26205c",73);
  bank(width-1,-1,round((width-sunX)*.73),round(23*unit),"#32215e",49);
  function pine(left,ground,size,shade){
    const tip=ground-size;
    box(left,tip,1,size,shade);
    for(let step=3;step<size*.93;step++){
      const spread=(step/size)**.8*size*.18;
      const half=spread*(.48+random()*.36+((step%6)/6)*.29);
      box(left-half,tip+step,half*2,1,shade);
      if(step>6)box(left-half*1.2,tip+step+1,half*2.4,1,shade);
    }
  }
  for(let layer=0;layer<2;layer++){
    const shade=layer?"#0d0e29":"#191840";
    const span=width*(phone?.38:layer?.445:.62);
    for(let left=0;left<span;left++){
      const position=left/span;
      const edge=round(horizon+unit*(12+layer*33+position**1.75*82+wave(left/45)*18));
      box(left,edge,1,Math.max(0,height-edge),shade);
      if(random()<.38)pine(left,edge+2,round((6+random()**2*(layer?55:27))*(1-position*.63)*unit),shade);
    }
  }
  const pixel=Math.max(1,round(unit));
  const seat=round((landing?(phone?.866:.784):phone?.802:.733)*height);
  const anchor=night?width+30:Math.min(round(width*(phone?.65:.75)),width-65*pixel);
  const rim=anchor-17*pixel;
  const ground=[];
  for(let left=rim;left<width;left++){
    const distance=(left-rim)/pixel;
    const top=seat+round((distance<80?wave(left/8):1-(distance-80)*.22+wave(left/17)*5)*unit);
    ground[left]=top;
    const slant=round((random()*.5+1.1)*unit);
    box(left,top,1,height-top,"#0a0a22");
    box(left,top,1,slant+round(4*random()),"#251943");
    box(left,top,1,slant,random()<.35?"#855180":"#4f3370");
    if(distance>79&&random()<.7){
      const tall=round((2+random()**2*9)*unit);
      box(left,top-tall,1,tall,"#231742");
      box(left-1,top-tall-1,1,2,"#634080");
      if(random()<.24)box(left-1,top-tall-2,2,2,random()<.55?"#a780ff":"#ffa993");
    }
  }
  for(let vertical=seat;vertical<height;vertical++){
    const wall=rim-round(((vertical-seat)*.18+wave(vertical/5)*6+wave(vertical/16)*9)/2)*2;
    box(wall,vertical,round(width*.115),1,"#0a0a22");
    box(wall,vertical,1+round(random()*2),1,vertical-seat<15?"#53305a":"#261a3d");
    if(random()<.64)box(wall+2,vertical,random()*11,1,"#191432");
  }
  if(width-rim>113*pixel){
    pine(width-3,seat-2,round(unit*90),"#141033");
    pine(width-19,seat+1,round(unit*54),"#171034");
    pine(width-35,seat+3,round(unit*28),"#1b1438");
  }
  for(let index=0;index<width*.1;index++){
    const left=rim+round(random()*(width-rim));
    if(!ground[left]||left<rim+80*pixel)continue;
    const tall=round((random()*13+2)*unit);
    box(left,ground[left]-tall,1,tall+1,"#100e2a");
    box(left+1,ground[left]-tall-1,1,2,"#413068");
    if(random()<.29)box(left,ground[left]-tall-2,2,2,"#d189dc");
  }
  if(!night)companions(context,anchor,seat,pixel);
  if(!poster&&!phone){
    const gradient=context.createLinearGradient(0,0,width*.67,0);
    gradient.addColorStop(0,"rgba(9,9,35,.49)");gradient.addColorStop(.61,"rgba(12,10,41,.49)");gradient.addColorStop(1,"rgba(12,10,43,0)");
    box(0,0,width,height,gradient);
  }
  const shadow=context.createLinearGradient(0,height*.75,0,height);
  shadow.addColorStop(0,"rgba(7,7,28,0)");shadow.addColorStop(1,"rgba(7,7,26,.87)");
  box(0,round(height*.75),width,Math.ceil(height*.25),shadow);
  const ripples=reflections.filter(([left,top,length])=>left+length+3<rim-Math.max(0,top-seat)*.21-9&&top>horizon+unit*12&&top<height*.93);
  return {stars,reflections:ripples,botLeft:anchor+botOffset*pixel,seat,pixel};
}
const sky=$("#sky"),lights=$("#lights"),fx=lights.getContext("2d");
const reduceMotion=matchMedia("(prefers-reduced-motion: reduce)");
let stage,scene=0,lastFrame=0;
function paint(){
  const hero=sky.closest(".hero");
  const width=hero?.clientWidth||innerWidth,height=hero?.clientHeight||innerHeight;
  const vertical=hero?width<=740:width/height<.87||width<600;
  const scale=hero?(vertical?height/423:height/235):
    vertical?Math.max(width/270,height/630):Math.max(width/860,height/390);
  sky.width=lights.width=round(width/scale);
  sky.height=lights.height=round(height/scale);
  stage=landscape(sky,scene>0,false,Boolean(hero));
  animate(0);
}
function animate(time){
  if(!stage||document.hidden||time&&time-lastFrame<75)return;
  lastFrame=time;
  const {stars,reflections,botLeft,seat,pixel}=stage;
  fx.clearRect(0,0,lights.width,lights.height);
  for(const [left,top,size,phase] of stars){
    fx.globalAlpha=limit(.38+.44*Math.sin(phase+time*.0017));
    sparkle(fx,left,top,size,"#fff5de");
  }
  for(const [left,top,length,phase] of reflections){
    fx.globalAlpha=limit(.4+.4*Math.sin(phase+time*.003));
    fx.fillStyle="#ffead1";
    fx.fillRect(left+round(Math.sin(phase+time*.002)*2),top,length,1);
  }
  fx.globalAlpha=.68+Math.sin(time*.003)*.32;
  sparkle(fx,botLeft+9*pixel,seat-21*pixel,2,"#fff8aa");
  fx.globalAlpha=1;
  if(time%4600>4350){
    fx.fillStyle=botColors["."];
    fx.fillRect(botLeft+7*pixel,seat-13*pixel,6*pixel,2*pixel);
  }
}
function tick(time){
  if(!reduceMotion.matches)animate(time);
  requestAnimationFrame(tick);
}
let resizeTimer;
addEventListener("resize",()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(paint,80)});
paint();requestAnimationFrame(tick);
const numbers={
  1:["000111000","001111000","011111000","110111000",...Array(5).fill("000111000"),"111111111","111111111"],
  2:["011111110","111111111","110000111","000000111","000001110","000111100","001111000","011100000","111000000","111111111","111111111"],
  3:["111111110","111111111","000000111","000000111","001111110","001111110","000000111","000000111","000000111","111111111","111111110"],
  4:["000011110","000111110","001110110","011100110","111000110","110000110","111111111","111111111","000000110","000000110","000000110"],
  5:["111111111","111111111","111000000","111000000","111111110","111111111","000000111","000000111","000000111","111111111","111111110"],
  7:["111111111","111111111","000000111","000001110","000011100","000111000","001110000","001110000","011100000","011100000","011100000"],
  8:["011111110","111111111","111000111","111000111","011111110","011111110","111000111","111000111","111000111","111111111","011111110"],
  9:["011111110","111111111","111000111","111000111","111111111","011111111","000000111","000000111","000000111","011111111","011111110"],
  0:["011111110","111111111","111000111","111000111","111000111","111000111","111000111","111000111","111000111","111111111","011111110"],
  6:["001111110","011111110","111000000","111000000","111111110","111111111","111000111","111000111","111000111","111111111","011111110"]
};
function yearLogo(){
  let path="";
  [...String(year)].forEach((digit,position)=>numbers[digit].forEach((row,vertical)=>{
    for(const match of row.matchAll(/1+/g))path+=`M${position*10.6+match.index} ${vertical}h${match[0].length}v1H${position*10.6+match.index}Z`;
  }));
  return `<svg viewBox="0 0 40.8 11" role="img" aria-label="${year}"><defs><linearGradient id="yearTint" x2="0" y2="1"><stop stop-color="#e0d5ff"/><stop offset="1" stop-color="#ac94ff"/></linearGradient></defs><path fill="url(#yearTint)" d="${path}"/></svg>`;
}
const year=Number($("#year-art").textContent);$("#year-art").innerHTML=yearLogo();