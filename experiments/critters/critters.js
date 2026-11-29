// Critters: a seeded character generator. Flat geometric shapes, no outlines, dot faces.
// critter(seed) -> SVG string in a 200 x 200 box, feet on y = 184.
(function(root){
const PAL={
  body:['#F6DE5C','#E8343A','#4F4497','#EE7BAA','#6A9E45','#F39421','#57A6DC','#F5A06B','#E6687A','#2E2E2E','#9C9C9C','#3FB3A4','#F2C62C','#B57BE0'],
  dark:new Set(['#4F4497','#2E2E2E','#E8343A','#6A9E45']),
  accent:['#F6DE5C','#E8343A','#57A6DC','#EE7BAA','#6A9E45','#FFFFFF','#141414','#F39421'],
  leg:['#A0704F','#141414'], ink:'#141414', blush:'rgba(255,120,140,.35)', face:'#F7DCE4', bg:'#FBF1E4'};
function rng(seed){let a=seed>>>0;return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const r1=n=>Math.round(n*10)/10;
// smooth closed path through points (Catmull-Rom -> Bezier)
function smooth(pts){const n=pts.length;let d=`M${r1(pts[0][0])} ${r1(pts[0][1])}`;
  for(let i=0;i<n;i++){const p0=pts[(i-1+n)%n],p1=pts[i],p2=pts[(i+1)%n],p3=pts[(i+2)%n];
    d+=`C${r1(p1[0]+(p2[0]-p0[0])/6)} ${r1(p1[1]+(p2[1]-p0[1])/6)} ${r1(p2[0]-(p3[0]-p1[0])/6)} ${r1(p2[1]-(p3[1]-p1[1])/6)} ${r1(p2[0])} ${r1(p2[1])}`}
  return d+'Z'}
// ---------- bodies: each returns {svg, top, bottom, half(y), faceY, flatBottom}
const BODIES={
  blob(R,c,cx,b,W,H){const n=2.2+R()*1.4,ph=R()*6,a=.04+R()*.05,pts=[];const cy=b-H/2;
    for(let i=0;i<40;i++){const t=i/40*Math.PI*2,ct=Math.cos(t),st=Math.sin(t),w=1+a*Math.sin(2*t+ph)+a*.6*Math.sin(3*t+ph*2);
      pts.push([cx+W/2*Math.sign(ct)*Math.pow(Math.abs(ct),2/n)*w,cy+H/2*Math.sign(st)*Math.pow(Math.abs(st),2/n)*w])}
    return{svg:`<path d="${smooth(pts)}" fill="${c}"/>`,top:b-H,faceY:cy-H*.12}},
  cloud(R,c,cx,b,W,H){const k=3+Math.floor(R()*2);let s=`<rect x="${r1(cx-W*.42)}" y="${r1(b-H*.62)}" width="${r1(W*.84)}" height="${r1(H*.5)}" rx="${r1(H*.2)}" fill="${c}"/>`;
    for(let i=0;i<k;i++){const u=k===1?.5:i/(k-1),x=cx-W*.32+u*W*.64,rr=H*(.28+.1*Math.sin(u*Math.PI))*(1+R()*.12);s+=`<circle cx="${r1(x)}" cy="${r1(b-H*.62+rr*.2-Math.sin(u*Math.PI)*H*.12)}" r="${r1(rr)}" fill="${c}"/>`}
    s+=`<circle cx="${r1(cx-W*.42)}" cy="${r1(b-H*.4)}" r="${r1(H*.26)}" fill="${c}"/><circle cx="${r1(cx+W*.42)}" cy="${r1(b-H*.4)}" r="${r1(H*.26)}" fill="${c}"/>`;
    return{svg:s,top:b-H,faceY:b-H*.55}},
  drop(R,c,cx,b,W,H){const lean=(R()-.5)*W*.35,tip=[cx+lean,b-H];
    return{tip:true,topX:tip[0],svg:`<path d="M${r1(tip[0])} ${r1(tip[1])}C${r1(cx+W*.15)} ${r1(b-H*.72)} ${r1(cx+W*.5)} ${r1(b-H*.5)} ${r1(cx+W*.5)} ${r1(b-H*.28)}A${r1(W*.5)} ${r1(H*.28)} 0 0 1 ${r1(cx-W*.5)} ${r1(b-H*.28)}C${r1(cx-W*.5)} ${r1(b-H*.5)} ${r1(cx-W*.15)} ${r1(b-H*.72)} ${r1(tip[0])} ${r1(tip[1])}Z" fill="${c}"/>`,top:b-H,faceY:b-H*.38}},
  arch(R,c,cx,b,W,H){const rr=W/2;let s=`<path d="M${r1(cx-W/2)} ${r1(b)}V${r1(b-H+rr)}A${r1(rr)} ${r1(rr)} 0 0 1 ${r1(cx+W/2)} ${r1(b-H+rr)}V${r1(b)}Z" fill="${c}"/>`;
    if(R()<.5){for(let i=0;i<3;i++){const y=b-H*(.25+i*.22);[-1,1].forEach(k=>s+=`<circle cx="${r1(cx+k*W*.47)}" cy="${r1(y)}" r="${r1(W*(.07+R()*.04))}" fill="${c}"/>`)}}
    return{svg:s,top:b-H,faceY:b-H+rr*.95,flat:true}},
  ghost(R,c,cx,b,W,H){const rr=W/2,n=3+Math.floor(R()*2),zig=H*.09;let d=`M${r1(cx-W/2)} ${r1(b-H+rr)}A${r1(rr)} ${r1(rr)} 0 0 1 ${r1(cx+W/2)} ${r1(b-H+rr)}V${r1(b)}`;
    for(let i=n*2-1;i>=0;i--){const x=cx-W/2+W*i/(n*2);d+=`L${r1(x)} ${r1(i%2?b-zig:b)}`}
    return{svg:`<path d="${d}Z" fill="${c}"/>`,top:b-H,faceY:b-H+rr*.95,flat:true,noLegs:true}},
  pear(R,c,cx,b,W,H){const r2=W/2,r1_=W*(.28+R()*.08);
    return{svg:`<circle cx="${r1(cx)}" cy="${r1(b-r2)}" r="${r1(r2)}" fill="${c}"/><circle cx="${r1(cx)}" cy="${r1(b-H+r1_)}" r="${r1(r1_)}" fill="${c}"/><path d="M${r1(cx-r1_)} ${r1(b-H+r1_)}L${r1(cx-r2*.92)} ${r1(b-r2)}H${r1(cx+r2*.92)}L${r1(cx+r1_)} ${r1(b-H+r1_)}Z" fill="${c}"/>`,top:b-H,faceY:b-H+r1_*1.1}},
  pill(R,c,cx,b,W,H){const tilt=(R()-.5)*14;return{svg:`<rect x="${r1(cx-W/2)}" y="${r1(b-H)}" width="${r1(W)}" height="${r1(H)}" rx="${r1(W/2)}" fill="${c}" transform="rotate(${r1(tilt)} ${cx} ${b})"/>`,top:b-H,faceY:b-H+W*.55,rot:tilt}},
  tile(R,c,cx,b,W,H){const crust=R()<.5,tilt=(R()-.5)*16,s=Math.min(W,H)*1.0,rx=s*.16;let g='';
    if(crust)g+=`<rect x="${r1(cx-s/2-6)}" y="${r1(b-s-6)}" width="${r1(s+12)}" height="${r1(s+12)}" rx="${r1(rx+5)}" fill="${shade(c,-.28)}"/>`;
    g+=`<rect x="${r1(cx-s/2)}" y="${r1(b-s)}" width="${r1(s)}" height="${r1(s)}" rx="${r1(rx)}" fill="${c}"/>`;
    return{svg:`<g transform="rotate(${r1(tilt)} ${cx} ${b-s/2})">${g}</g>`,top:b-s,faceY:b-s*.5,rot:tilt,rotC:[cx,b-s/2],flat:true}},
  leaf(R,c,cx,b,W,H){const side=R()<.5?-1:1;
    return{svg:`<path d="M${r1(cx+side*W*.3)} ${r1(b-H)}C${r1(cx+side*W*.55)} ${r1(b-H*.6)} ${r1(cx+W*.5)} ${r1(b-H*.2)} ${r1(cx)} ${r1(b)}C${r1(cx-W*.55)} ${r1(b-H*.2)} ${r1(cx-W*.45)} ${r1(b-H*.6)} ${r1(cx+side*W*.3)} ${r1(b-H)}Z" fill="${c}"/>`,top:b-H,faceY:b-H*.32,tip:true,topX:cx+side*W*.3,faceX:side*W*.14}},
  mushroom(R,c,cx,b,W,H){const capW=W*1.15,capH=H*(.42+R()*.1),stemW=W*(.5+R()*.12),stemTop=b-H+capH*.75,stemC=R()<.6?'#F5E6CF':shade(c,.55);
    let s=`<rect x="${r1(cx-stemW/2)}" y="${r1(stemTop)}" width="${r1(stemW)}" height="${r1(b-stemTop)}" rx="${r1(stemW*.32)}" fill="${stemC}"/>`;
    s+=`<path d="M${r1(cx-capW/2)} ${r1(b-H+capH)}Q${r1(cx-capW/2)} ${r1(b-H)} ${r1(cx)} ${r1(b-H)}Q${r1(cx+capW/2)} ${r1(b-H)} ${r1(cx+capW/2)} ${r1(b-H+capH)}Z" fill="${c}"/>`;
    if(R()<.65){const n=3+Math.floor(R()*2);for(let i=0;i<n;i++){const u=(i+.5)/n;s+=`<circle cx="${r1(cx-capW*.38+u*capW*.76)}" cy="${r1(b-H+capH*(.35+(i%2)*.25))}" r="${r1(capW*(.05+R()*.03))}" fill="#FFFFFF" opacity=".85"/>`}}
    return{svg:s,top:b-H,faceY:stemTop+(b-stemTop)*.42,faceOn:stemC,narrowFace:true,flat:true,noTopper:true}},
  onion(R,c,cx,b,W,H){const rr=Math.min(W,H)*.5,cy=b-rr,tipH=rr*(.45+R()*.3),lean=(R()-.5)*rr*.5;
    return{svg:`<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(rr)}" fill="${c}"/><path d="M${r1(cx-rr*.62)} ${r1(cy-rr*.78)}Q${r1(cx-rr*.1)} ${r1(cy-rr*1.05)} ${r1(cx+lean)} ${r1(cy-rr-tipH)}Q${r1(cx+rr*.1)} ${r1(cy-rr*1.05)} ${r1(cx+rr*.62)} ${r1(cy-rr*.78)}Z" fill="${c}"/>`,top:cy-rr-tipH,topX:cx+lean,faceY:cy+rr*.05,tip:true}},
};
function shade(hex,amt){const n=parseInt(hex.slice(1),16);let r=n>>16,g=n>>8&255,b=n&255;const f=v=>Math.max(0,Math.min(255,Math.round(amt<0?v*(1+amt):v+(255-v)*amt)));return'#'+[f(r),f(g),f(b)].map(v=>v.toString(16).padStart(2,'0')).join('')}
// ---------- faces
// ---------- standard eyes (close set). o.eyes picks one; used by the eye sheet
const EYES=['dot','oval','shine','bean','googly','sleepy','glance','beady','odd'];
// googly knobs: size = white radius vs a dot eye, height = tall vs wide (1 = round), round = corner roundness (1 = oval, lower = squarer), gap = space between whites (x white radius), pupil = pupil vs white, look = where pupils point (-1..1)
const GOOGLY={size:1.75,height:1,round:1,gap:.3,pupil:.4,lookX:.35,lookY:.2};
function stdEyes(kind,cx,y,W,ink,p){const er=Math.max(3.4,Math.min(5.6,W*.046)),g=er*1.55;let e='';
  const pair=f=>[-1,1].map(f).join('');
  if(kind==='dot')e=pair(k=>`<circle cx="${r1(cx+k*g)}" cy="${r1(y)}" r="${r1(er)}" fill="${ink}"/>`);
  if(kind==='oval')e=pair(k=>`<ellipse cx="${r1(cx+k*g)}" cy="${r1(y)}" rx="${r1(er*.82)}" ry="${r1(er*1.35)}" fill="${ink}"/>`);
  if(kind==='shine')e=pair(k=>`<circle cx="${r1(cx+k*g*1.1)}" cy="${r1(y)}" r="${r1(er*1.15)}" fill="${ink}"/><circle cx="${r1(cx+k*g*1.1+er*.35)}" cy="${r1(y-er*.4)}" r="${r1(er*.38)}" fill="#fff"/>`);
  if(kind==='bean')e=pair(k=>`<ellipse cx="${r1(cx+k*g*1.05)}" cy="${r1(y)}" rx="${r1(er*.7)}" ry="${r1(er*1.15)}" transform="rotate(${k*-14} ${r1(cx+k*g*1.05)} ${r1(y)})" fill="${ink}"/>`);
  if(kind==='googly'){const P=Object.assign({},GOOGLY,p),wr=er*P.size,hr=wr*P.height,off=wr*(1+P.gap/2),pw=wr*P.pupil,ph=pw,
      box=(x,y0,w,h)=>`x="${r1(x-w)}" y="${r1(y0-h)}" width="${r1(w*2)}" height="${r1(h*2)}" rx="${r1(w*P.round)}" ry="${r1(h*P.round)}"`;
    e=pair(k=>{const x=cx+k*off,px=x+P.lookX*Math.max(0,wr-pw-.6),py=y+P.lookY*Math.max(0,hr-ph-.6);
      return `<rect ${box(x,y,wr,hr)} fill="#fff"/><circle cx="${r1(px)}" cy="${r1(py)}" r="${r1(pw)}" fill="${PAL.ink}"/>`})}
  if(kind==='sleepy')e=pair(k=>{const x=cx+k*g*1.1,r=er*1.1;return `<path d="M${r1(x-r)} ${r1(y)}A${r1(r)} ${r1(r)} 0 0 0 ${r1(x+r)} ${r1(y)}Z" fill="${ink}"/>`});
  if(kind==='glance')e=pair(k=>`<circle cx="${r1(cx+k*g+er*.9)}" cy="${r1(y-er*.2)}" r="${r1(er)}" fill="${ink}"/>`);
  if(kind==='beady')e=pair(k=>`<circle cx="${r1(cx+k*er*1.15)}" cy="${r1(y)}" r="${r1(er*.62)}" fill="${ink}"/>`);
  if(kind==='odd')e=`<circle cx="${r1(cx-g*.95)}" cy="${r1(y)}" r="${r1(er*.8)}" fill="${ink}"/><circle cx="${r1(cx+g*1.15)}" cy="${r1(y-er*.15)}" r="${r1(er*1.3)}" fill="${ink}"/>`;
  return `<g class="eyes" style="transform-origin:${r1(cx)}px ${r1(y)}px">${e}</g>`}
function face(R,o){if(o.eyes)return stdEyes(o.eyes,o.cx,o.y,o.W,o.dark?'#FFFFFF':PAL.ink,o.eyeP);const {cx,y,W,dark}=o,narrow=W<72,ink=dark?'#FFFFFF':PAL.ink,er=Math.max(3.2,Math.min(5.5,W*.045)),gap=W*(.11+R()*.08);let s='',eyes='';
  const kind=o.forceFace||pickW(R,narrow?[['dots',5],['happy',2],['disk',1]]:[['dots',5],['disk',2],['happy',2],['whites',1.5],['cyclops',.6]]);
  if(kind==='disk'){const dr=W*.2;s+=`<circle cx="${r1(cx)}" cy="${r1(y)}" r="${r1(dr)}" fill="${PAL.face}"/>`;
    eyes=`<circle cx="${r1(cx-dr*.32)}" cy="${r1(y-dr*.18)}" r="2.2" fill="${PAL.ink}"/><circle cx="${r1(cx+dr*.32)}" cy="${r1(y-dr*.18)}" r="2.2" fill="${PAL.ink}"/>`;
    s+=`<g class="eyes" style="transform-origin:${r1(cx)}px ${r1(y-dr*.18)}px">${eyes}</g><path d="M${r1(cx)} ${r1(y)}l-2.2 5h4.4z" fill="#E98A5A"/>`;return s}
  if(kind==='happy'){eyes=[-1,1].map(k=>`<path d="M${r1(cx+k*gap-er)} ${r1(y+er*.4)}Q${r1(cx+k*gap)} ${r1(y-er*1.1)} ${r1(cx+k*gap+er)} ${r1(y+er*.4)}" fill="none" stroke="${ink}" stroke-width="2.8" stroke-linecap="round"/>`).join('');s+=eyes}
  else if(kind==='whites'){eyes=[-1,1].map(k=>`<circle cx="${r1(cx+k*gap)}" cy="${r1(y)}" r="${r1(er*1.9)}" fill="#fff"/><circle cx="${r1(cx+k*gap+er*.4)}" cy="${r1(y+er*.2)}" r="${r1(er*.95)}" fill="${PAL.ink}"/>`).join('');s+=`<g class="eyes" style="transform-origin:${r1(cx)}px ${r1(y)}px">${eyes}</g>`}
  else if(kind==='cyclops'){eyes=`<circle cx="${r1(cx)}" cy="${r1(y)}" r="${r1(er*2.6)}" fill="#fff"/><circle cx="${r1(cx+er*.6)}" cy="${r1(y)}" r="${r1(er*1.3)}" fill="${PAL.ink}"/>`;s+=`<g class="eyes" style="transform-origin:${r1(cx)}px ${r1(y)}px">${eyes}</g>`}
  else{eyes=[-1,1].map(k=>`<circle cx="${r1(cx+k*gap)}" cy="${r1(y)}" r="${r1(er)}" fill="${ink}"/>`).join('');s+=`<g class="eyes" style="transform-origin:${r1(cx)}px ${r1(y)}px">${eyes}</g>`}
  if(R()<.35&&!dark&&!narrow)s+=[-1,1].map(k=>`<circle cx="${r1(cx+k*(gap+er*2.4))}" cy="${r1(y+er*2.2)}" r="${r1(er*1.4)}" fill="${PAL.blush}"/>`).join('');
  const m=pickW(R,narrow?[['none',5],['smile',2],['o',.7]]:[['none',4],['smile',2],['flat',1],['wavy',1.2],['o',.7],['cat',1],['teeth',.5]]),my=y+er*2.6,mw=gap*.9;
  const st=`fill="none" stroke="${ink}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"`;
  if(m==='smile')s+=`<path d="M${r1(cx-mw*.6)} ${r1(my)}Q${r1(cx)} ${r1(my+mw*.5)} ${r1(cx+mw*.6)} ${r1(my)}" ${st}/>`;
  if(m==='flat')s+=`<path d="M${r1(cx-mw*.4)} ${r1(my+1)}h${r1(mw*.8)}" ${st}/>`;
  if(m==='wavy')s+=`<path d="M${r1(cx-mw*.8)} ${r1(my)}q${r1(mw*.27)} -4 ${r1(mw*.53)} 0t${r1(mw*.53)} 0t${r1(mw*.53)} 0" ${st}/>`;
  if(m==='o')s+=`<ellipse cx="${r1(cx)}" cy="${r1(my+2)}" rx="${r1(er*.8)}" ry="${r1(er)}" fill="${ink}"/>`;
  if(m==='cat')s+=`<path d="M${r1(cx-mw*.55)} ${r1(my)}q${r1(mw*.27)} 5 ${r1(mw*.55)} 0q${r1(mw*.27)} 5 ${r1(mw*.55)} 0" ${st}/>`;
  if(m==='teeth'){const tw=mw*1.6,th=er*2.4;s+=`<rect x="${r1(cx-tw/2)}" y="${r1(my-2)}" width="${r1(tw)}" height="${r1(th)}" rx="2" fill="${ink}"/>`;for(let i=1;i<4;i++)s+=`<path d="M${r1(cx-tw/2+tw*i/4)} ${r1(my-1)}v${r1(th-2)}" stroke="#fff" stroke-width="1.6"/>`}
  return s}
function pickW(R,arr){const t=arr.reduce((a,b)=>a+b[1],0);let x=R()*t;for(const [v,w] of arr){if((x-=w)<=0)return v}return arr[0][0]}
// ---------- legs and arms
function legs(R,o){const {cx,b,W,col,len}=o,kind=o.kind;if(kind==='none')return'';
  if(kind==='stick'){const lc=pickW(R,[[PAL.leg[0],3],[PAL.leg[1],1],[shade(col,-.3),1]]),sp=W*(.14+R()*.1),bend=(R()-.5)*10,foot=5+R()*3;
    return [-1,1].map(k=>`<path d="M${r1(cx+k*sp)} ${r1(b-2)}L${r1(cx+k*sp+bend*.5)} ${r1(b+len*.55)}L${r1(cx+k*sp)} ${r1(b+len)}l${r1(foot)} 0" fill="none" stroke="${lc}" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>`).join('')}
  if(kind==='walk'){const w=Math.max(9,W*.13),sp=W*.16;
    return `<path d="M${r1(cx-sp)} ${r1(b-4)}L${r1(cx-sp-len*.38)} ${r1(b+len)}l${r1(w*.9)} 0" fill="none" stroke="${col}" stroke-width="${r1(w)}" stroke-linecap="round" stroke-linejoin="round"/><path d="M${r1(cx+sp)} ${r1(b-4)}L${r1(cx+sp+len*.38)} ${r1(b+len)}l${r1(w*.9)} 0" fill="none" stroke="${col}" stroke-width="${r1(w)}" stroke-linecap="round" stroke-linejoin="round"/>`}
  if(kind==='stub'){const w=Math.max(8,W*.11),sp=W*.18;
    return [-1,1].map(k=>`<path d="M${r1(cx+k*sp)} ${r1(b-4)}V${r1(b+len)}h${r1(k*w*.7)}" fill="none" stroke="${col}" stroke-width="${r1(w)}" stroke-linecap="round" stroke-linejoin="round"/>`).join('')}
  return''}
function arms(R,o){const {cx,y,half,col,kind}=o;if(kind==='none')return'';const lc=o.legCol;
  if(kind==='wave'){return `<path d="M${r1(cx-half+3)} ${r1(y)}l-12 10M${r1(cx+half-3)} ${r1(y)}l12 -14" fill="none" stroke="${lc}" stroke-width="3.4" stroke-linecap="round"/>`}
  return `<path d="M${r1(cx-half+3)} ${r1(y)}l-11 12M${r1(cx+half-3)} ${r1(y)}l11 12" fill="none" stroke="${lc}" stroke-width="3.4" stroke-linecap="round"/>`}
// ---------- toppers
function topper(R,o){const {cx,top,W,col}=o,kind=o.kind,acc=PAL.accent.filter(a=>a!==col);
  if(kind==='sprout'){const fc=acc[Math.floor(R()*acc.length)];let s=`<path d="M${r1(cx)} ${r1(top+2)}V${r1(top-20)}" stroke="#4E9A4A" stroke-width="3" stroke-linecap="round"/><path d="M${r1(cx)} ${r1(top-8)}q8 -2 10 -9q-8 0 -10 9" fill="#4E9A4A"/>`;
    if(R()<.7){for(let i=0;i<5;i++){const a=i/5*Math.PI*2;s+=`<circle cx="${r1(cx+Math.cos(a)*5)}" cy="${r1(top-24+Math.sin(a)*5)}" r="4.2" fill="${fc==='#141414'?'#57A6DC':fc}"/>`}s+=`<circle cx="${r1(cx)}" cy="${r1(top-24)}" r="3" fill="#F6DE5C"/>`}
    return s}
  if(kind==='hat'){const w=W*.42,h=W*.26;return `<rect x="${r1(cx-w*.8)}" y="${r1(top+1)}" width="${r1(w*1.6)}" height="4.5" rx="2" fill="#141414"/><rect x="${r1(cx-w/2)}" y="${r1(top-h+2)}" width="${r1(w)}" height="${r1(h)}" rx="2" fill="#141414"/>`}
  if(kind==='band'){const w=W*.7;return `<g><rect x="${r1(cx-w/2)}" y="${r1(top+W*.09)}" width="${r1(w)}" height="7" fill="#FFFFFF"/><rect x="${r1(cx-w/2)}" y="${r1(top+W*.09)}" width="${r1(w)}" height="2.3" fill="#E8343A"/><rect x="${r1(cx-w/2)}" y="${r1(top+W*.09+4.7)}" width="${r1(w)}" height="2.3" fill="#3B5BA9"/></g>`}
  if(kind==='antenna'){const bc=acc[Math.floor(R()*acc.length)];return [-1,1].map(k=>`<path d="M${r1(cx+k*W*.12)} ${r1(top+3)}L${r1(cx+k*W*.2)} ${r1(top-16)}" stroke="${PAL.ink}" stroke-width="2.6" stroke-linecap="round"/><circle cx="${r1(cx+k*W*.2)}" cy="${r1(top-18)}" r="4" fill="${bc}"/>`).join('')}
  if(kind==='tuft')return `<path d="M${r1(cx-6)} ${r1(top+2)}q-2 -10 -8 -12M${r1(cx)} ${r1(top+1)}v-13M${r1(cx+6)} ${r1(top+2)}q2 -10 8 -12" fill="none" stroke="${shade(col,-.25)}" stroke-width="3.2" stroke-linecap="round"/>`;
  if(kind==='spikes'){let s='';for(let i=-2;i<=2;i++){const x=cx+i*W*.12;s+=`<path d="M${r1(x-6)} ${r1(top+6)}L${r1(x)} ${r1(top-9-Math.abs(i===0?3:0))}L${r1(x+6)} ${r1(top+6)}Z" fill="${col}"/>`}return s}
  if(kind==='lashes')return [-1,1].map(k=>[0,1,2].map(i=>`<path d="M${r1(cx+k*W*.36)} ${r1(top+W*.32+i*7)}l${r1(k*14)} ${r1(-4+i*4)}" stroke="${shade(col,-.3)}" stroke-width="2.6" stroke-linecap="round"/>`).join('')).join('');
  return''}
// ---------- one critter
// (the leaf body is parked: it is defined but not in the random pool until it gets a better shape)
function critter(seed,opt={}){const R=rng(seed);
  const shapeName=opt.shape||pickW(R,[['blob',3],['cloud',1.2],['drop',1.2],['arch',1.2],['ghost',.8],['pear',1.2],['pill',1],['tile',.8],['onion',1.1],['mushroom',1]]);
  const col=opt.color||PAL.body[Math.floor(R()*PAL.body.length)],dark=PAL.dark.has(col);
  const ground=184,cx=100;let legKind=pickW(R,[['stick',3],['walk',1.2],['stub',1.4],['none',1]]);
  const sh=BODIES[shapeName];const H0=60+R()*55;let W0=Math.max(56,Math.min(112,H0*(.62+R()*.5)));if(shapeName==='leaf'||shapeName==='drop')W0=Math.max(W0,H0*.78);
  if(shapeName==='ghost'||shapeName==='arch')legKind=legKind==='walk'?'stub':legKind;
  let len=legKind==='none'?0:legKind==='stick'?18+R()*20:legKind==='walk'?24+R()*12:10+R()*8;
  if(shapeName==='ghost'){legKind='none';len=0}
  const b=ground-len;const B=sh(R,col,cx,b,W0,H0);
  const faceX=cx+(B.faceX||0);
  const legStr=legs(R,{cx,b,W:W0,col,len,kind:legKind});
  const armKind=R()<.22?pickW(R,[['down',1],['wave',1]]):'none';const legCol=PAL.leg[0];
  const armStr=arms(R,{cx,y:b-H0*.42,half:W0*.5,col,kind:armKind,legCol});
  const fits=B.tip?[['none',6],['sprout',1],['tuft',.6]]:B.rot?[['none',6],['antenna',.6],['tuft',.6]]:shapeName==='cloud'?[['none',5],['hat',1],['antenna',.7],['sprout',.6]]
    :[['none',5],['sprout',1],['hat',.8],['band',.7],['antenna',.8],['tuft',.9],['spikes',.6],['lashes',.5]];
  const tk=B.noTopper?'none':(opt.topper||pickW(R,fits));
  const top=topper(R,{cx:B.topX!=null&&B.tip?B.topX:cx,top:B.top,W:W0,col,kind:tk});
  const fc=face(R,{cx:faceX,y:B.faceY,W:B.narrowFace?Math.min(W0,70):W0,dark:B.faceOn?false:dark,eyes:opt.eyes,eyeP:opt.eyeP});
  let body=B.svg+(tk==='lashes'?'':'')+fc;
  if(B.rot)body=`<g transform="rotate(${r1(B.rot)} ${B.rotC?B.rotC.join(' '):cx+' '+b})">${B.svg}${fc}</g>`;
  const shadow=`<ellipse cx="100" cy="${ground+3}" rx="${r1(W0*.42)}" ry="4" fill="rgba(0,0,0,.06)"/>`;
  return{svg:`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">${shadow}<g class="bob">${legStr}${tk==='lashes'?top:''}${armStr}${body}${tk!=='lashes'?top:''}</g></svg>`,shape:shapeName,color:col,legs:legKind,topper:tk}}
const SYL=['mo','pi','bu','zu','lo','ki','po','ni','ta','fu','mi','bo','to','lu','ru','pa','ko','nu','yo','fi'];
const ENDS=['','','','ble','bo','pop','sy','ty','kins','nut','bean','loo'];
function critterName(seed){const R=rng(seed*31+7);const a=SYL[Math.floor(R()*SYL.length)],b=SYL[Math.floor(R()*SYL.length)];const twice=R()<.25;
  let n=twice?a+a:a+b;n+=ENDS[Math.floor(R()*ENDS.length)];return n[0].toUpperCase()+n.slice(1)}
root.CRITTERS={EYES,GOOGLY,critter,PAL,rng,critterName};
})(typeof window!=='undefined'?window:globalThis);
