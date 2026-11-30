// Critters: a seeded character generator. Flat geometric shapes, no outlines, dot faces.
// critter(seed) -> SVG string in a 200 x 200 box, feet on y = 184.
(function(root){
const PAL={
  // one of each hue around the wheel so a crowd reads as many colors, not a warm blob
  body:['#E8343A','#F39421','#F6D44A','#6A9E45','#3FB3A4','#57A6DC','#3E6FD8','#4F4497','#B57BE0','#EE7BAA','#2E2E2E'],
  dark:new Set(['#4F4497','#2E2E2E','#E8343A','#6A9E45','#3E6FD8']),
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
// helpers for clean silhouettes
const P2=(x,y)=>`${r1(x)} ${r1(y)}`;
// polygon with rounded corners (one radius per corner)
function roundPoly(pts,rads){const n=pts.length;let d='';
  for(let i=0;i<n;i++){const p=pts[i],a=pts[(i-1+n)%n],c=pts[(i+1)%n],r=rads[i],da=Math.hypot(a[0]-p[0],a[1]-p[1]),dc=Math.hypot(c[0]-p[0],c[1]-p[1]);
    d+=(i?'L':'M')+P2(p[0]+(a[0]-p[0])*r/da,p[1]+(a[1]-p[1])*r/da)+'Q'+P2(p[0],p[1])+' '+P2(p[0]+(c[0]-p[0])*r/dc,p[1]+(c[1]-p[1])*r/dc)}
  return d+'Z'}
// every body: {svg (unrotated), top, faceY, arm:{y,half}} plus optional W/H overrides, rot, tip, topX, faceX, faceOn, faceW, noTopper
const BODIES={
  // soft squarish pebble, a touch heavier at the bottom
  pebble(R,c,cx,b,W,H){const e=2/(2.5+R()),taper=.05+R()*.07,ph=R()*6,cy=b-H/2,pts=[];
    for(let i=0;i<72;i++){const t=i/72*Math.PI*2,co=Math.cos(t),si=Math.sin(t),k=1+taper*si+.02*Math.sin(3*t+ph);
      pts.push([cx+W/2*Math.sign(co)*Math.pow(Math.abs(co),e)*k,cy+H/2*Math.sign(si)*Math.pow(Math.abs(si),e)])}
    return{svg:`<path d="${smooth(pts)}" fill="${c}"/>`,top:b-H,faceY:cy-H*.1,arm:{y:cy+H*.06,half:W*.5}}},
  // wide dome on a flat base
  dome(R,c,cx,b,W,H){W*=1.18;H*=.8;const hs=H*(.12+R()*.18),rc=Math.min(W*.08,hs*.8),ry=H-hs;
    const d=`M${P2(cx-W/2+rc,b)}H${r1(cx+W/2-rc)}Q${P2(cx+W/2,b)} ${P2(cx+W/2,b-rc)}V${r1(b-hs)}A${r1(W/2)} ${r1(ry)} 0 0 0 ${P2(cx-W/2,b-hs)}V${r1(b-rc)}Q${P2(cx-W/2,b)} ${P2(cx-W/2+rc,b)}Z`;
    return{svg:`<path d="${d}" fill="${c}"/>`,top:b-H,faceY:b-H*.5,arm:{y:b-H*.3,half:W*.5},W,H}},
  // tall capsule, always taller than wide
  capsule(R,c,cx,b,W,H){W=Math.min(W,H/1.55);const tilt=(R()-.5)*14;
    return{svg:`<rect x="${r1(cx-W/2)}" y="${r1(b-H)}" width="${r1(W)}" height="${r1(H)}" rx="${r1(W/2)}" fill="${c}"/>`,top:b-H,faceY:b-H+W*.62,rot:tilt,arm:{y:b-H*.42,half:W*.5},W}},
  // soft square
  tile(R,c,cx,b,W,H){const tilt=(R()-.5)*14,s=Math.min(W,H)*1.02,rx=s*(.2+R()*.08);
    return{svg:`<rect x="${r1(cx-s/2)}" y="${r1(b-s)}" width="${r1(s)}" height="${r1(s)}" rx="${r1(rx)}" fill="${c}"/>`,top:b-s,faceY:b-s*.5,rot:tilt,rotC:[cx,b-s/2],arm:{y:b-s*.4,half:s*.5},W:s,H:s}},
  // tall rounded triangle, point up
  triangle(R,c,cx,b,W,H){H=Math.max(H,78);W=Math.min(W,H*.72);const lean=(R()-.5)*W*.16,rt=W*.16,rb=W*.11;
    return{svg:`<path d="${roundPoly([[cx+lean,b-H],[cx+W/2,b],[cx-W/2,b]],[rt,rb,rb])}" fill="${c}"/>`,top:b-H+rt*.4,topX:cx+lean,tip:true,faceY:b-H*.33,faceX:lean*.3,arm:{y:b-H*.24,half:W*.37},W}},
  // scalloped cookie
  scallop(R,c,cx,b,W,H){const Rr=Math.min(W,H)*.54,k=6+Math.floor(R()*3),a=.11,ph=R()*Math.PI,cy=b-Rr*(1-a*.3),n=k*12,pts=[];
    for(let i=0;i<n;i++){const t=i/n*Math.PI*2,r=Rr*(1-a+a*Math.abs(Math.cos(k*t/2+ph)));pts.push([cx+r*Math.cos(t),cy+r*Math.sin(t)])}
    return{svg:`<path d="${smooth(pts)}" fill="${c}"/>`,top:cy-Rr,faceY:cy-Rr*.08,arm:{y:cy+Rr*.15,half:Rr*.95},W:Rr*2,H:Rr*2}},
};
const SHAPES=[['pebble',2],['dome',1.2],['capsule',1.2],['tile',1.1],['triangle',1.2],['scallop',1.1]];
// ---------- math shapes: generated outlines, then measured so face, arms, legs and hat land on the real shape
// knobs (opt.shapeP): gen 'blend'|'super'|'fourier'|'mix', complexity 0..1, smooth 0..1, wild 0..1, sym true/false
const SHAPEP={gen:'mix',complexity:1,smooth:.5,wild:1,sym:false,minCorner:128};
// sharpest corner of a closed outline, in degrees (180 = flat, small = spiky)
function sharpest(pts,d){const n=pts.length;let seg=0;for(let i=0;i<n;i++)seg+=Math.hypot(pts[(i+1)%n][0]-pts[i][0],pts[(i+1)%n][1]-pts[i][1]);
  const k=Math.max(1,Math.round(d/(seg/n)));let mn=180;for(let i=0;i<n;i++){const p=pts[i],a=pts[(i-k+n)%n],c=pts[(i+k)%n],ax=a[0]-p[0],ay=a[1]-p[1],cx=c[0]-p[0],cy=c[1]-p[1];
    const ang=Math.acos(Math.max(-1,Math.min(1,(ax*cx+ay*cy)/(Math.hypot(ax,ay)*Math.hypot(cx,cy)+1e-9))))*180/Math.PI;if(ang<mn)mn=ang}return mn}
const smin=(a,b,k)=>{const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k*.25};
const SDF={circle:(x,y,c)=>Math.hypot(x-c.x,y-c.y)-c.r,
  ellipse:(x,y,c)=>{const dx=(x-c.x)/c.rx,dy=(y-c.y)/c.ry;return(Math.hypot(dx,dy)-1)*Math.min(c.rx,c.ry)},
  capsule:(x,y,c)=>{const ax=c.x2-c.x1,ay=c.y2-c.y1,t=Math.max(0,Math.min(1,((x-c.x1)*ax+(y-c.y1)*ay)/(ax*ax+ay*ay)));return Math.hypot(x-c.x1-ax*t,y-c.y1-ay*t)-c.r}};
// blend: a body plus fused features (ears, head, hips, cheeks, horns, knob)
function blendPts(R,p){const rx=.7+R()*.4,ry=.65+R()*.45,parts=[{t:'ellipse',x:0,y:0,rx,ry}],side=s=>p.sym?1:(.75+R()*.5);
  const n=1+Math.round(p.complexity*3+R()*p.complexity*1.5),pool=[['ears',2],['head',1.2],['hips',1],['cheeks',1],['horns',.8],['knob',.8],['belly',.7]];
  const used=new Set();
  for(let i=0;i<n;i++){let f=pickW(R,pool);if(used.has(f))continue;used.add(f);const w=.6+p.wild*.8;
    if(f==='ears'){const r=(.16+R()*.16)*w,x=rx*(.3+R()*.45),y=-ry*(.72+R()*.25);[-1,1].forEach(k=>{if(p.sym||R()<.85)parts.push({t:'circle',x:k*x*side(),y:y*side(),r:r*side()})})}
    if(f==='head'){parts.push({t:'circle',x:p.sym?0:(R()-.5)*.4,y:-ry*(.85+R()*.35*w),r:(.32+R()*.25)})}
    if(f==='hips'){parts.push({t:'ellipse',x:0,y:ry*(.35+R()*.2),rx:rx*(1.05+R()*.3*w),ry:ry*(.45+R()*.15)})}
    if(f==='cheeks'){const r=(.2+R()*.18)*w,y=(R()-.3)*.5;[-1,1].forEach(k=>parts.push({t:'circle',x:k*rx*(.85+R()*.15)*side(),y,r:r*side()}))}
    if(f==='horns'){const r=.07+R()*.06,x1=rx*(.25+R()*.25),y1=-ry*.6,x2=rx*(.45+R()*.5*w),y2=-ry*(1.2+R()*.35*w);[-1,1].forEach(k=>{const s=side();parts.push({t:'capsule',x1:k*x1,y1,x2:k*x2*s,y2:y2*s,r})})}
    if(f==='knob'){parts.push({t:'circle',x:p.sym?0:(R()-.5)*rx,y:-ry*(1+R()*.1),r:.14+R()*.12})}
    if(f==='belly'){parts.push({t:'ellipse',x:0,y:ry*.15,rx:rx*(1.12+R()*.2),ry:ry*(.6+R()*.2)})}}
  const k=.08+p.smooth*.45,field=(x,y)=>{let d=1e9;for(const c of parts)d=smin(d,SDF[c.t](x,y,c),k);return d};
  // outer boundary along rays from the middle
  const pts=[],N=120;for(let i=0;i<N;i++){const a=i/N*Math.PI*2,dx=Math.cos(a),dy=Math.sin(a);let r=3.2;
    while(r>0&&field(dx*r,dy*r)>0)r-=.03;let lo=r,hi=r+.03;for(let j=0;j<7;j++){const m=(lo+hi)/2;if(field(dx*m,dy*m)>0)hi=m;else lo=m}pts.push([dx*lo,dy*lo])}
  return pts}
// superformula (Gielis): one equation for rounded polygons, flowers, squircles
function superPts(R,p){const m=pickW(R,[[3,1],[4,1.4],[5,1],[6,1],[7,.6],[8,.6],[2,.6]]),n1=1.5+(1-p.wild)*8+R()*3,n2=1.6+R()*(2+p.wild*5),n3=p.sym?n2:n2*(.7+R()*.6);
  const off=-Math.PI/2+(R()<.5?0:Math.PI/m),soft=1-p.smooth*.5,asp=.8+R()*.45,pts=[],N=144,rs=[];
  for(let i=0;i<N;i++){const t=i/N*Math.PI*2,u=m*(t-off)/4;let r=Math.pow(Math.pow(Math.abs(Math.cos(u)),n2)+Math.pow(Math.abs(Math.sin(u)),n3),-1/n1);rs.push(r)}
  const mx=Math.max(...rs);rs.forEach((r,i)=>{const t=i/N*Math.PI*2,rr=1+(r/mx-1)*soft;pts.push([Math.cos(t)*rr,Math.sin(t)*rr*asp])});return pts}
// fourier: waves stacked around a circle
function fourierPts(R,p){const K=2+Math.round(p.complexity*5),amp=.12+p.wild*.3,A=[],B=[];
  for(let k=1;k<=K;k++){const s=amp/Math.pow(k,1.1+p.smooth*.9);A.push((R()*2-1)*s*(k===1?.6:1));B.push(p.sym?0:(R()*2-1)*s)}
  const asp=.8+R()*.45,pts=[],N=144;for(let i=0;i<N;i++){const t=i/N*Math.PI*2,u=t+Math.PI/2;let r=1;
    for(let k=1;k<=K;k++)r+=A[k-1]*Math.cos(k*u)+B[k-1]*Math.sin(k*u);r=Math.max(.45,r);pts.push([Math.cos(t)*r,Math.sin(t)*r*asp])}
  return pts}
// horizontal extent of a closed outline at height y
function spanAt(pts,y){let lo=Infinity,hi=-Infinity;for(let i=0;i<pts.length;i++){const a=pts[i],b=pts[(i+1)%pts.length];
  if((a[1]-y)*(b[1]-y)<=0&&a[1]!==b[1]){const x=a[0]+(y-a[1])/(b[1]-a[1])*(b[0]-a[0]);lo=Math.min(lo,x);hi=Math.max(hi,x)}}
  return hi>lo?{lo,hi,mid:(lo+hi)/2,half:(hi-lo)/2}:null}
let MATHP=SHAPEP;
BODIES.math=function(R,c,cx,b,W,H){const p=Object.assign({},SHAPEP,MATHP);
  // try shapes until one has room for the eyes and a mouth with margin; the last try is a calm blob that always fits
  for(let attempt=0;attempt<10;attempt++){const last=attempt===9,q=last?Object.assign({},p,{gen:'fourier',wild:.15,complexity:.3,sym:true}):p;
  const g=q.gen==='mix'?pickW(R,[['blend',1.4],['super',1],['fourier',1]]):q.gen;
  const u=g==='super'?superPts(R,q):g==='fourier'?fourierPts(R,q):blendPts(R,q);
  // fit into the critter's box, bottom on the ground line
  let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;u.forEach(([x,y])=>{x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)});
  const asp=(x1-x0)/(y1-y0),Hs=Math.min(H*1.05,128,b-40),Ws=Math.max(56,Math.min(124,Hs*asp));
  const pts=u.map(([x,y])=>[cx+((x-x0)/(x1-x0)-.5)*Ws,b-Hs+(y-y0)/(y1-y0)*Hs]);
  // the face block: eyes need about 10 eye radii of width, the mouth 8, from just above the eyes to below the mouth
  const er=Math.max(3.4,Math.min(5.6,Ws*.046)),hr=er*GOOGLY.size*EYE_H[1];
  const fits=(fy,fx)=>{for(let y=fy-hr-er;y<=fy+hr+5.4*er;y+=2){if(y>b-3)return false;const sp=spanAt(pts,y),need=(y<=fy+hr?10:8)*er/2;if(!sp||sp.lo>fx-need||sp.hi<fx+need)return false}return true};
  let best=null;for(let i=0;i<=24;i++){const y=b-Hs+Hs*(.15+.5*i/24),sp=spanAt(pts,y);if(!sp||!fits(y,sp.mid))continue;const sc=sp.half*(1-.45*i/24);if(!best||sc>best.sc)best={y,s:sp,sc}}
  if(!best&&!last)continue;
  // no overly pointy shapes: the sharpest corner, measured over 9px either side, must stay wide
  if(!last&&sharpest(pts,9)<SHAPEP.minCorner)continue;
  // everyone stands on two legs: the base has to be wide enough for them
  const base=spanAt(pts,b-Math.max(5,Hs*.06));if(!last&&(!base||base.half<Math.max(10,Ws*.14)))continue;
  const top=pts.reduce((m,q)=>q[1]<m[1]?q:m,pts[0]),nearTop=spanAt(pts,top[1]+Hs*.08)||{half:0};
  // where a hat rests: brim contact points on the outline either side, tilted to match
  const colTop=x=>{let m=Infinity;for(let i=0;i<pts.length;i++){const q=pts[i],r=pts[(i+1)%pts.length];if((q[0]-x)*(r[0]-x)<=0&&q[0]!==r[0])m=Math.min(m,q[1]+(x-q[0])/(r[0]-q[0])*(r[1]-q[1]))}return m};
  const tSpan=spanAt(pts,top[1]+Hs*.12)||{mid:top[0],half:Ws*.2},hatW=Math.max(60,Math.min(95,Ws));
  const headX=best?best.s.mid:tSpan.mid,hx=headX*.7+top[0]*.3,reach=Math.max(6,Math.min(hatW*.42*.8*.65,tSpan.half*.9)),yl=colTop(hx-reach),yr=colTop(hx+reach);
  const slope=(x,d)=>Math.atan2(colTop(x+d)-colTop(x-d),2*d)*180/Math.PI,clampA=(v,m)=>Math.max(-m,Math.min(m,isFinite(v)?v:0));
  const raw=Math.atan2(yr-yl,2*reach)*180/Math.PI,tip=nearTop.half<Ws*.14;
  // a hat needs a fairly level, wide enough head
  const crown=isFinite(yl)&&isFinite(yr)?{x:hx,y:(yl+yr)/2+1.5,angle:clampA(raw,20),W:hatW,ok:!tip&&Math.abs(raw)<=14&&tSpan.half*2>=hatW*.5}:null;
  const peak={x:top[0],y:top[1]+1,angle:clampA(slope(top[0],5)*.8,30)};
  const armS=spanAt(pts,b-Hs*.4)||{mid:cx,half:Ws*.4},foot=spanAt(pts,b-Math.max(5,Hs*.06))||{mid:cx,half:8};
  const bp=pts.filter((q,i)=>i%2===0);return{svg:`<path class="body" data-p="${bp.map(q=>r1(q[0])+','+r1(q[1])).join(' ')}" d="${smooth(bp)}" fill="${c}"/>`,top:top[1],topX:top[0],tip,
    faceY:best?best.y:b-Hs*.6,faceX:best?best.s.mid-cx:0,faceW:Ws,
    arm:{y:b-Hs*.4,half:armS.half,cx:armS.mid},foot:{cx:foot.mid,half:foot.half},crown,peak,surf:colTop,span:y=>spanAt(pts,y),pts,headX,W:Ws,H:Hs}}};
function shade(hex,amt){const n=parseInt(hex.slice(1),16);let r=n>>16,g=n>>8&255,b=n&255;const f=v=>Math.max(0,Math.min(255,Math.round(amt<0?v*(1+amt):v+(255-v)*amt)));return'#'+[f(r),f(g),f(b)].map(v=>v.toString(16).padStart(2,'0')).join('')}
// ---------- faces
// ---------- standard eyes (close set). o.eyes picks one; used by the eye sheet
const EYES=['dot','oval','shine','bean','googly','sleepy','glance','beady','odd'];
// googly knobs: size = white radius vs a dot eye, height = tall vs wide (1 = round), round = corner roundness (1 = oval, lower = squarer), gap = space between whites (x white radius), pupil = pupil vs white, look = where pupils point (-1..1)
// each critter's eye whites vary from a perfect circle (1) to a little taller than the old standard (1.5)
const EYE_H=[1,1.5];
const GOOGLY={size:1.8,height:1.35,round:1,gap:0,pupil:.3,lookX:.4,lookY:0};
function stdEyes(kind,cx,y,W,ink,p){const er=Math.max(3.4,Math.min(5.6,W*.046)),g=er*1.55;let e='';
  const pair=f=>[-1,1].map(f).join('');
  if(kind==='dot')e=pair(k=>`<circle cx="${r1(cx+k*g)}" cy="${r1(y)}" r="${r1(er)}" fill="${ink}"/>`);
  if(kind==='oval')e=pair(k=>`<ellipse cx="${r1(cx+k*g)}" cy="${r1(y)}" rx="${r1(er*.82)}" ry="${r1(er*1.35)}" fill="${ink}"/>`);
  if(kind==='shine')e=pair(k=>`<circle cx="${r1(cx+k*g*1.1)}" cy="${r1(y)}" r="${r1(er*1.15)}" fill="${ink}"/><circle cx="${r1(cx+k*g*1.1+er*.35)}" cy="${r1(y-er*.4)}" r="${r1(er*.38)}" fill="#fff"/>`);
  if(kind==='bean')e=pair(k=>`<ellipse cx="${r1(cx+k*g*1.05)}" cy="${r1(y)}" rx="${r1(er*.7)}" ry="${r1(er*1.15)}" transform="rotate(${k*-14} ${r1(cx+k*g*1.05)} ${r1(y)})" fill="${ink}"/>`);
  if(kind==='googly'){const P=Object.assign({},GOOGLY,p),wr=er*P.size,hr=wr*P.height,off=wr*(1+P.gap/2),pw=wr*P.pupil,ph=pw,
      box=(x,y0,w,h)=>`x="${r1(x-w)}" y="${r1(y0-h)}" width="${r1(w*2)}" height="${r1(h*2)}" rx="${r1(w*P.round)}" ry="${r1(h*P.round)}"`;
    e=pair(k=>{const x=cx+k*off,px=x+P.lookX*Math.max(0,wr-pw-.6),py=y+P.lookY*Math.max(0,hr-ph-.6);
      return `<rect ${box(x,y,wr,hr)} fill="#fff"/><circle class="pupil" data-tx="${r1(Math.max(0,wr-pw-.6))}" data-ty="${r1(Math.max(0,hr-ph-.6))}" data-lx="${P.lookX}" data-ly="${P.lookY}" cx="${r1(px)}" cy="${r1(py)}" r="${r1(pw)}" fill="${PAL.ink}"/>`+(P.lid?`<rect class="lid" ${box(x,y,wr+.5,hr+.5)} fill="${P.lid}" style="transform-box:fill-box;transform-origin:50% 0;transform:scaleY(0)"/>`:'')});
    return `<g class="eyeset">${e}</g>`}
  if(kind==='sleepy')e=pair(k=>{const x=cx+k*g*1.1,r=er*1.1;return `<path d="M${r1(x-r)} ${r1(y)}A${r1(r)} ${r1(r)} 0 0 0 ${r1(x+r)} ${r1(y)}Z" fill="${ink}"/>`});
  if(kind==='glance')e=pair(k=>`<circle cx="${r1(cx+k*g+er*.9)}" cy="${r1(y-er*.2)}" r="${r1(er)}" fill="${ink}"/>`);
  if(kind==='beady')e=pair(k=>`<circle cx="${r1(cx+k*er*1.15)}" cy="${r1(y)}" r="${r1(er*.62)}" fill="${ink}"/>`);
  if(kind==='odd')e=`<circle cx="${r1(cx-g*.95)}" cy="${r1(y)}" r="${r1(er*.8)}" fill="${ink}"/><circle cx="${r1(cx+g*1.15)}" cy="${r1(y-er*.15)}" r="${r1(er*1.3)}" fill="${ink}"/>`;
  return `<g class="eyes" style="transform-origin:${r1(cx)}px ${r1(y)}px">${e}</g>`}
// ---------- mouths. knobs (opt.mouthP): type (or 'mix'), width, open, curve, offset (gap below the eyes), weight (line), tilt (deg)
const MOUTH={type:'smile',width:.5,open:.5,curve:0,offset:1,weight:3,tilt:0};
const MOUTHS=['smile','grin','toothy','buck','fang','laugh','tongue','smirk','cat','o','ooh','wavy','flat','frown','kiss','grimace','none'];
const MOUTH_MIX=[['smile',3],['grin',1.5],['toothy',1],['buck',.9],['fang',.9],['laugh',.8],['tongue',1],['smirk',1.2],['cat',1],['o',.6],['ooh',.5],['wavy',.8],['flat',.5],['frown',.35],['kiss',.4],['grimace',.5],['none',1.5]];
function mouth(m,cx,eyeBottom,er,P,ink,dark){if(m==='none')return'';
  const mw=er*2.6*P.width,my=eyeBottom+er*(.6+.8*P.offset),open=er*(1.2+2.2*P.open),cv=P.curve,lw=P.weight,IN='#3B1A22',TG='#F07C8E',WT='#FFFFFF';
  const st=`fill="none" stroke="${ink}" stroke-width="${r1(lw)}" stroke-linecap="round" stroke-linejoin="round"`;
  const L=cx-mw/2,Rr=cx+mw/2;let s='';
  const dShape=(w,h)=>`M${P2(cx-w/2,my)}H${r1(cx+w/2)}Q${P2(cx+w/2,my+h)} ${P2(cx,my+h)}Q${P2(cx-w/2,my+h)} ${P2(cx-w/2,my)}Z`;
  const tongue=(w,h)=>`<path d="M${P2(cx-w*.3,my+h*.62)}Q${P2(cx,my+h*1.02)} ${P2(cx+w*.3,my+h*.62)}Q${P2(cx,my+h*.38)} ${P2(cx-w*.3,my+h*.62)}Z" fill="${TG}"/>`;
  switch(m){
    case 'smile':s=`<path d="M${P2(L,my)}Q${P2(cx,my+mw*.55*cv)} ${P2(Rr,my)}" ${st}/>`;break;
    case 'frown':s=`<path d="M${P2(L,my+mw*.35)}Q${P2(cx,my-mw*.25)} ${P2(Rr,my+mw*.35)}" ${st}/>`;break;
    case 'flat':s=`<path d="M${P2(cx-mw*.35,my+1)}H${r1(cx+mw*.35)}" ${st}/>`;break;
    case 'smirk':s=`<path d="M${P2(cx-mw*.45,my+2)}Q${P2(cx+mw*.1,my+mw*.3*cv+2)} ${P2(cx+mw*.5,my-mw*.15)}" ${st}/>`;break;
    case 'wavy':s=`<path d="M${P2(cx-mw*.6,my)}q${r1(mw*.2)} -${r1(er*.8)} ${r1(mw*.4)} 0t${r1(mw*.4)} 0t${r1(mw*.4)} 0" ${st}/>`;break;
    case 'cat':s=`<path d="M${P2(cx-mw*.5,my)}q${r1(mw*.25)} ${r1(er*1.1)} ${r1(mw*.5)} 0q${r1(mw*.25)} ${r1(er*1.1)} ${r1(mw*.5)} 0" ${st}/>`;break;
    case 'kiss':s=`<path d="M${P2(cx-er*.5,my-er*.6)}q${r1(er*1.3)} 0 ${r1(er*.6)} ${r1(er*.8)}q${r1(er*.9)} ${r1(er*.2)} ${r1(-er*.3)} ${r1(er*1.1)}" ${st}/>`;break;
    case 'o':s=`<ellipse cx="${r1(cx)}" cy="${r1(my+open*.4)}" rx="${r1(er*.9*P.width)}" ry="${r1(open*.42)}" fill="${IN}"/><ellipse cx="${r1(cx)}" cy="${r1(my+open*.62)}" rx="${r1(er*.55*P.width)}" ry="${r1(open*.16)}" fill="${TG}"/>`;break;
    case 'ooh':s=`<circle cx="${r1(cx)}" cy="${r1(my+er*.6)}" r="${r1(er*.55)}" fill="${ink}"/>`;break;
    case 'grin':s=`<path d="${dShape(mw,open)}" fill="${IN}"/>`+tongue(mw,open);break;
    case 'laugh':{const w=mw*1.25,h=open*1.35;s=`<path d="${dShape(w,h)}" fill="${IN}"/>`+tongue(w,h)+`<path d="M${P2(cx-w/2+1,my)}H${r1(cx+w/2-1)}v${r1(er*.55)}H${r1(cx-w/2+1)}Z" fill="${WT}"/>`;break}
    case 'toothy':{s=`<path d="${dShape(mw,open)}" fill="${IN}"/>`+tongue(mw,open);const tw=er*.8,th=er*.75;s+=`<rect x="${r1(cx-tw-.4)}" y="${r1(my-.2)}" width="${r1(tw)}" height="${r1(th)}" rx="1" fill="${WT}"/><rect x="${r1(cx+.4)}" y="${r1(my-.2)}" width="${r1(tw)}" height="${r1(th)}" rx="1" fill="${WT}"/>`;break}
    case 'buck':{const tw=er*.85,th=er*1.3;s=`<rect x="${r1(cx-tw-.5)}" y="${r1(my+mw*.12*cv)}" width="${r1(tw)}" height="${r1(th)}" rx="1.2" fill="${WT}" stroke="${ink}" stroke-width="1.4"/><rect x="${r1(cx+.5)}" y="${r1(my+mw*.12*cv)}" width="${r1(tw)}" height="${r1(th)}" rx="1.2" fill="${WT}" stroke="${ink}" stroke-width="1.4"/><path d="M${P2(L,my)}Q${P2(cx,my+mw*.5*cv)} ${P2(Rr,my)}" ${st}/>`;break}
    case 'fang':{const fx=cx+mw*.22,fy=my+mw*.4*cv*.75;s=`<path d="M${P2(L,my)}Q${P2(cx,my+mw*.55*cv)} ${P2(Rr,my)}" ${st}/><path d="M${P2(fx-er*.5,fy-1)}L${P2(fx,fy+er*1.1)}L${P2(fx+er*.5,fy-1.2)}Z" fill="${WT}" stroke="${ink}" stroke-width="1.2" stroke-linejoin="round"/>`;break}
    case 'tongue':{const tx=cx+mw*.15,tw=er*.8;s=`<path d="M${P2(tx-tw,my+mw*.12*cv)}v${r1(er*1.2)}a${r1(tw)} ${r1(tw)} 0 0 0 ${r1(tw*2)} 0v${r1(-er*1.2)}Z" fill="${TG}"/><path d="M${P2(tx,my+mw*.2*cv+1)}v${r1(er*1.1)}" stroke="#D9566E" stroke-width="1.3" stroke-linecap="round"/><path d="M${P2(L,my)}Q${P2(cx,my+mw*.4*cv)} ${P2(Rr,my)}" ${st}/>`;break}
    case 'grimace':{const w=mw*1.1,h=er*1.5;s=`<rect x="${r1(cx-w/2)}" y="${r1(my-h*.2)}" width="${r1(w)}" height="${r1(h)}" rx="${r1(h*.4)}" fill="${WT}" stroke="${ink}" stroke-width="1.6"/><path d="M${P2(cx-w/2,my+h*.3)}H${r1(cx+w/2)}M${P2(cx-w/6,my-h*.2)}v${r1(h)}M${P2(cx+w/6,my-h*.2)}v${r1(h)}" stroke="${ink}" stroke-width="1.4"/>`;break}
  }
  return P.tilt?`<g transform="rotate(${r1(P.tilt)} ${r1(cx)} ${r1(my)})">${s}</g>`:s}
let FG=null;
function face(R,o){if(o.eyes)return stdEyes(o.eyes,o.cx,o.y,o.W,o.dark?'#FFFFFF':PAL.ink,o.eyeP);
  // every critter gets the standard googly eyes. The old face draws stay in the same order so a kept seed keeps its body, color and legs.
  const {cx,y,W,dark}=o,narrow=false,ink=dark?'#FFFFFF':PAL.ink,er=Math.max(3.4,Math.min(5.6,W*.046)),gap=W*(.11+R()*.08);
  const kind=o.forceFace||pickW(R,narrow?[['dots',5],['happy',2],['disk',1]]:[['dots',5],['disk',2],['happy',2],['whites',1.5],['cyclops',.6]]);
  const eh=o.eyeP&&o.eyeP.height?o.eyeP.height:EYE_H[0]+R()*(EYE_H[1]-EYE_H[0]);
  const wr=er*GOOGLY.size,hr=wr*eh,off=wr*(1+GOOGLY.gap/2);
  FG={cx,y,er,wr,hr,off,my:y+hr+er*(.6+.8*((o.mouthP&&o.mouthP.offset!=null)?o.mouthP.offset:MOUTH.offset))};
  let s=stdEyes('googly',cx,y,W,ink,{height:eh,lid:o.lid});
  if(kind==='disk')return s;
  if(R()<.35&&!dark&&!narrow)s+=[-1,1].map(k=>`<circle cx="${r1(cx+k*(off+wr+er*.9))}" cy="${r1(y+hr*.8)}" r="${r1(er*1.2)}" fill="${PAL.blush}"/>`).join('');
  const mt=(o.mouthP&&o.mouthP.type)||MOUTH.type,m=mt==='mix'?pickW(R,MOUTH_MIX):mt;
  const MP=Object.assign({},MOUTH,o.mouthP||{}),ms=mouth(m,cx,y+hr,er,MP,ink,dark);
  // how wide the mouth reaches, so a mustache can cover it; under a mustache the mouth is not drawn at all
  FG.mw=m==='none'?0:er*2.6*MP.width*(m==='laugh'?1.25:m==='wavy'?1.2:m==='grimace'?1.1:1);
  if(!o.noMouth)s+=ms;
  return s}
function pickW(R,arr){const t=arr.reduce((a,b)=>a+b[1],0);let x=R()*t;for(const [v,w] of arr){if((x-=w)<=0)return v}return arr[0][0]}
// ---------- legs and arms
// each leg hangs from its hip so it can swing on its own (classes leg l / leg r)
const hinge=(k,x,y,d)=>`<g class="leg ${k<0?'l':'r'}" style="transform-origin:${r1(x)}px ${r1(y)}px">${d}</g>`;
// a leg runs hip to ankle through a soft knee (a quadratic bend), then the foot points forward.
// data-g keeps the geometry so the life loop can flex the knee.
function limb(hx,hy,ax,ay,bend,foot,stroke,w){const dx=ax-hx,dy=ay-hy,L=Math.hypot(dx,dy)||1,nx=dy/L,ny=-dx/L,kx=(hx+ax)/2+nx*bend,ky=(hy+ay)/2+ny*bend;
  return `<path class="limb" data-g="${r1(hx)},${r1(hy)},${r1(ax)},${r1(ay)},${r1(bend)},${r1(foot)}" d="M${P2(hx,hy)}Q${P2(kx,ky)} ${P2(ax,ay)}l${r1(foot)} 0" fill="none" stroke="${stroke}" stroke-width="${r1(w)}" stroke-linecap="round" stroke-linejoin="round"/>`}
function legs(R,o){const {cx,b,W,col,len}=o,maxSp=o.maxSp||1e9,kind=o.kind,dip=Math.max(6,W*.1);if(kind==='none')return{svg:'',style:'none'};
  if(kind==='stick'){const lc=pickW(R,[[PAL.leg[0],3],[PAL.leg[1],1],[shade(col,-.3),1]]),sp=Math.min(maxSp,W*(.14+R()*.1)),bend=(R()-.5)*10,foot=5+R()*3;
    return{style:'line',color:lc,width:3.6,svg:[-1,1].map(k=>hinge(k,cx+k*sp,b,limb(cx+k*sp,b-dip,cx+k*sp,b+len,bend,foot,lc,3.6))).join('')}}
  if(kind==='walk'){const w=Math.max(9,W*.13),sp=Math.min(maxSp,W*.16);
    return{style:'thick',color:col,width:w,svg:hinge(-1,cx-sp,b,limb(cx-sp,b-dip,cx-sp-len*.38,b+len,0,w*.9,col,w))+hinge(1,cx+sp,b,limb(cx+sp,b-dip,cx+sp+len*.38,b+len,0,w*.9,col,w))}}
  if(kind==='stub'){const w=Math.max(8,W*.11),sp=Math.min(maxSp,W*.18);
    return{style:'thick',color:col,width:w,svg:[-1,1].map(k=>hinge(k,cx+k*sp,b,limb(cx+k*sp,b-dip,cx+k*sp,b+len,0,w*.7,col,w))).join('')}}
  return{svg:'',style:'none'}}
// arms match the legs: line legs get line arms, thick legs get thick arms in the body color.
// knobs (opt.armP): on, style 'match'|'line'|'thick', angle (deg: 0 down, 90 straight out, 160 up), length (visible px), bend (-1..1 elbow curve)
// the standard: no arms. (opt.armP or flipping on here brings back thin line arms on thin line legs only)
const ARMS={on:false,style:'line',angle:30,length:30,bend:1};
function arms(R,o){let {cx,y,half,kind,st,col,p}=o;if(!st||st.style==='none')return'';
  if(p){if(!p.on)return'';const P=Object.assign({},ARMS,p),style=P.style==='match'?st.style:P.style,line=style==='line';
    const lw=line?3.6:(st.style==='thick'?st.width*.82:Math.max(7,Math.min(12,half*.2))),lc=line?(st.style==='line'?st.color:PAL.leg[0]):col;
    const x0=half-Math.min(8,half*.3),L=P.length+Math.min(8,half*.3),a=P.angle*Math.PI/180;
    return [-1,1].map(k=>{const x=cx+k*x0,dx=k*Math.sin(a),dy=Math.cos(a),ex=x+dx*L,ey=y+dy*L,px=k*Math.cos(a),py=-Math.sin(a)*1,
      mx=(x+ex)/2+px*P.bend*L*.35,my=(y+ey)/2+py*P.bend*L*.35;
      return `<path d="M${P2(x,y)}Q${P2(mx,my)} ${P2(ex,ey)}" fill="none" stroke="${lc}" stroke-width="${r1(lw)}" stroke-linecap="round"/>`}).join('')}
  if(kind==='none')return'';
  const line=st.style==='line',lw=line?3.6:st.width*.82,L=line?26+R()*8:24+R()*8,x0=half-Math.min(8,half*.3);
  const one=(k,pose)=>{const x=cx+k*x0;let c,e;
    if(pose==='up'){c=[x+k*L*.6,y-L*.02];e=[x+k*L*.55,y-L*.78]}
    else if(pose==='out'){c=[x+k*L*.55,y+L*.02];e=[x+k*L*.92,y+L*.38]}
    else{c=[x+k*L*.5,y+L*.22];e=[x+k*L*.38,y+L*.9]}
    return `<path d="M${P2(x,y)}Q${P2(c[0],c[1])} ${P2(e[0],e[1])}" fill="none" stroke="${st.color}" stroke-width="${r1(lw)}" stroke-linecap="round"/>`};
  if(!line&&kind==='down')kind='out';
  if(kind==='wave')return one(-1,line?'down':'out')+one(1,'up');
  if(kind==='out')return one(-1,'out')+one(1,'out');
  return one(-1,'down')+one(1,'down')}
// accessories planted on the head: every stalk starts on the outline right under it and leans with the surface
let STALK='#141414';
function perch(R,kind,surf,x0,W,col){const at=x=>{const y=surf(x);return isFinite(y)?y:surf(x0)};
  const tilt=x=>{const d=4,a=Math.atan2(at(x+d)-at(x-d),2*d)*180/Math.PI;return isFinite(a)?Math.max(-35,Math.min(35,a)):0};
  if(kind==='sprout'){const y=at(x0)+2,t=topper(R,{cx:x0,top:y,W,col,kind});return `<g transform="rotate(${r1(tilt(x0)*.6)} ${r1(x0)} ${r1(y)})">${t}</g>`}
  if(kind==='antenna'){const acc=PAL.accent.filter(a=>a!==col),bc=acc[Math.floor(R()*acc.length)],sp=Math.max(5,W*.09);
    return [-1,1].map(k=>{const x=x0+k*sp,y=at(x)+2,a=(tilt(x)*.6+k*16)*Math.PI/180,L=17,ex=x+Math.sin(a)*L,ey=y-Math.cos(a)*L;
      return `<path d="M${P2(x,y)}L${P2(ex,ey)}" stroke="${STALK}" stroke-width="2.6" stroke-linecap="round"/><circle cx="${r1(ex)}" cy="${r1(ey)}" r="4" fill="${bc}"/>`}).join('')}
  if(kind==='tuft'){const c=shade(col,-.25);return [-1,0,1].map(i=>{const x=x0+i*6,y=at(x)+1.5;
    return `<path transform="rotate(${r1(tilt(x)*.6)} ${r1(x)} ${r1(y)})" d="M${P2(x,y)}${i===0?'v-13':`q${i*2} -10 ${i*8} -12`}" fill="none" stroke="${c}" stroke-width="3.2" stroke-linecap="round"/>`}).join('')}
  return''}
// ---------- toppers
function topper(R,o){const {cx,top,W,col}=o,kind=o.kind,acc=PAL.accent.filter(a=>a!==col);
  if(kind==='sprout'){const fc=acc[Math.floor(R()*acc.length)];let s=`<path d="M${r1(cx)} ${r1(top+2)}V${r1(top-20)}" stroke="#4E9A4A" stroke-width="3" stroke-linecap="round"/><path d="M${r1(cx)} ${r1(top-8)}q8 -2 10 -9q-8 0 -10 9" fill="#4E9A4A"/>`;
    if(R()<.7){for(let i=0;i<5;i++){const a=i/5*Math.PI*2;s+=`<circle cx="${r1(cx+Math.cos(a)*5)}" cy="${r1(top-24+Math.sin(a)*5)}" r="4.2" fill="${fc==='#141414'?'#57A6DC':fc}"/>`}s+=`<circle cx="${r1(cx)}" cy="${r1(top-24)}" r="3" fill="#F6DE5C"/>`}
    return s}
  if(kind==='hat'){const w=W*.42,h=W*.26;return `<rect x="${r1(cx-w*.8)}" y="${r1(top+1)}" width="${r1(w*1.6)}" height="4.5" rx="2" fill="#141414"/><rect x="${r1(cx-w/2)}" y="${r1(top-h+2)}" width="${r1(w)}" height="${r1(h)}" rx="2" fill="#141414"/>`}
  if(kind==='band'){const w=W*.7;return `<g><rect x="${r1(cx-w/2)}" y="${r1(top+W*.09)}" width="${r1(w)}" height="7" fill="#FFFFFF"/><rect x="${r1(cx-w/2)}" y="${r1(top+W*.09)}" width="${r1(w)}" height="2.3" fill="#E8343A"/><rect x="${r1(cx-w/2)}" y="${r1(top+W*.09+4.7)}" width="${r1(w)}" height="2.3" fill="#3B5BA9"/></g>`}
  if(kind==='antenna'){const bc=acc[Math.floor(R()*acc.length)];return [-1,1].map(k=>`<path d="M${r1(cx+k*W*.12)} ${r1(top+3)}L${r1(cx+k*W*.2)} ${r1(top-16)}" stroke="${STALK}" stroke-width="2.6" stroke-linecap="round"/><circle cx="${r1(cx+k*W*.2)}" cy="${r1(top-18)}" r="4" fill="${bc}"/>`).join('')}
  if(kind==='tuft')return `<path d="M${r1(cx-6)} ${r1(top+2)}q-2 -10 -8 -12M${r1(cx)} ${r1(top+1)}v-13M${r1(cx+6)} ${r1(top+2)}q2 -10 8 -12" fill="none" stroke="${shade(col,-.25)}" stroke-width="3.2" stroke-linecap="round"/>`;
  if(kind==='spikes'){let s='';for(let i=-2;i<=2;i++){const x=cx+i*W*.12;s+=`<path d="M${r1(x-6)} ${r1(top+6)}L${r1(x)} ${r1(top-9-Math.abs(i===0?3:0))}L${r1(x+6)} ${r1(top+6)}Z" fill="${col}"/>`}return s}
  if(kind==='lashes')return [-1,1].map(k=>[0,1,2].map(i=>`<path d="M${r1(cx+k*W*.36)} ${r1(top+W*.32+i*7)}l${r1(k*14)} ${r1(-4+i*4)}" stroke="${shade(col,-.3)}" stroke-width="2.6" stroke-linecap="round"/>`).join('')).join('');
  return''}
// ---------- accessories: one per typeling, drawn with its own random stream so the rest of the typeling never changes
// head: sits where a hat would, tilted with the head. face: lines up with the eyes. body: on the belly, clipped to the outline.
const ACCS={
  party:{at:'head'},crown:{at:'head'},tophat:{at:'head'},beanie:{at:'head'},cap:{at:'head'},cowboy:{at:'head'},bow:{at:'head'},propeller:{at:'head'},halo:{at:'head'},
  specs:{at:'face'},monocle:{at:'face'},stache:{at:'face'},bandaid:{at:'face'},sweatband:{at:'face'},
  bowtie:{at:'body'},bib:{at:'body'},scarf:{at:'body'},medal:{at:'body'}};
// how often a typeling gets one (0 = never) and which ones are in the mix
const ACC={rate:0,list:Object.keys(ACCS)};
const GOLD='#F6C94A',GOLDD='#D9A62E';
// no sharp points anywhere: filled shapes get a matching stroke with round joins, which rounds every tip and corner
const soft=(c,w=3)=>`fill="${c}" stroke="${c}" stroke-width="${w}" stroke-linejoin="round"`;
// accessory colors stay clear of the body color so they read
const near=(a,b)=>{const p=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),x=p(a),y=p(b);return Math.hypot(x[0]-y[0],x[1]-y[1],x[2]-y[2])<90};
const dk=(c,a)=>shade(c==='#FFFFFF'?'#E4E4E4':c,a);
// ---- outline tools: everything worn is cut from the typeling's own outline, so it hugs the head instead of sitting on it
function polyArea(P){let a=0;for(let i=0;i<P.length;i++){const p=P[i],q=P[(i+1)%P.length];a+=p[0]*q[1]-q[0]*p[1]}return a/2}
function densify(P,st){const o=[];for(let i=0;i<P.length;i++){const p=P[i],q=P[(i+1)%P.length],n=Math.max(1,Math.ceil(Math.hypot(q[0]-p[0],q[1]-p[1])/st));for(let k=0;k<n;k++)o.push([p[0]+(q[0]-p[0])*k/n,p[1]+(q[1]-p[1])*k/n])}return o}
function grow(P,d){const n=P.length,sg=polyArea(P)>0?1:-1;return P.map((p,i)=>{const a=P[(i-1+n)%n],b=P[(i+1)%n],tx=b[0]-a[0],ty=b[1]-a[1],L=Math.hypot(tx,ty)||1;return[p[0]+sg*ty/L*d,p[1]-sg*tx/L*d]})}
function clipY(P,y0,above){const ins=p=>above?p[1]<=y0:p[1]>=y0,o=[];for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length],ia=ins(a),ib=ins(b);if(ia)o.push(a);if(ia!==ib){const t=(y0-a[1])/(b[1]-a[1]);o.push([a[0]+(b[0]-a[0])*t,y0])}}return o}
// bend a cut so it wraps around a round head: the middle dips, the ends stay on the outline. w(y) says how much each point bends
function bend(P,mx,hw,sag,w){return P.map(([x,y])=>{const u=(x-mx)/hw,k=Math.max(0,1-u*u);return[x,y+sag*k*(w?w(y):1)]})}
const poly=P=>'M'+P.map(p=>P2(p[0],p[1])).join('L')+'Z';
const xsAt=(P,y,tol)=>{const xs=P.filter(p=>Math.abs(p[1]-y)<tol).map(p=>p[0]);return xs.length?{lo:Math.min(...xs),hi:Math.max(...xs)}:null};
// a stiff hat sits on two points of the head; if the head dips between them, the hat sinks until nothing shows underneath
function rigidFit(surf,x,w,sag,room){const yl=surf(x-w),yr=surf(x+w);if(!isFinite(yl)||!isFinite(yr))return null;const ang=Math.atan2(yr-yl,2*w)*180/Math.PI;if(Math.abs(ang)>26)return null;
  let gap=0;for(let t=x-w;t<=x+w;t+=1.5){const sv=surf(t);if(!isFinite(sv))return null;const c=yl+(yr-yl)*(t-(x-w))/(2*w),u=(t-x)/w;gap=Math.max(gap,sv-c-sag*(1-u*u));if(room&&c-sv>room(t-x))return null}
  return{x,y:(yl+yr)/2+gap+1,angle:ang}}
// a curved bottom edge from x-w to x+w at y, dipping by sag in the middle
const cb=(x,y,w,sag)=>`Q${P2(x,y+sag*2)} ${P2(x-w,y)}`;
function accHead(R,k,ctx){const {surf,pts,top,peak,crown,faceTop,col,W}=ctx,acc=PAL.accent.filter(a=>a!=='#141414'&&!near(a,col)),pick=()=>acc[Math.floor(R()*acc.length)];
  const xs=[...new Set([peak&&peak.x,crown&&crown.x,ctx.headX].filter(v=>v!=null&&isFinite(v)))],xsFlat=[...new Set([crown&&crown.x,ctx.headX,peak&&peak.x].filter(v=>v!=null&&isFinite(v)))];
  const fit=(list,w,sag,room)=>{for(const x0 of list)for(const dx of [0,-3,3,-6,6]){const x=x0+dx,f=rigidFit(surf,x,w,sag,room);if(f&&f.y+sag+2<faceTop)return f}return null};
  const place=(f,inner)=>`<g class="top" data-ox="${r1(f.x)}" data-oy="${r1(f.y)}">${Math.abs(f.angle)>.5?`<g transform="rotate(${r1(f.angle)} ${r1(f.x)} ${r1(f.y)})">${inner}</g>`:inner}</g>`;
  if(k==='party'){const bw=W*.17,h0=W*.48,f=fit(xs,bw,1.6,d=>Math.max(1.2,h0*(1-Math.abs(d)/bw)*.8-2));if(!f)return null;const {x,y}=f,h=W*.48,lean=W*.04,c1=pick(),c2=acc.filter(a=>a!==c1)[Math.floor(R()*(acc.length-1))];
    const at=t=>[x-bw*(1-t)+lean*t,y-h*t,x+bw*(1-t)+lean*t];let st='';
    for(let i=0;i<3;i++){const t0=.12+i*.3,t1=t0+.14,a=at(t0),b=at(t1);st+=`<path d="M${P2(a[0],a[1])}L${P2(a[2],a[1])}L${P2(b[2],b[1])}L${P2(b[0],b[1])}Z" ${soft(c2)}/>`}
    return place(f,`<path d="M${P2(x-bw,y)}L${P2(x+lean,y-h)}L${P2(x+bw,y)}${cb(x,y,bw,1.6)}Z" ${soft(c1)}/>${st}<circle cx="${r1(x+lean)}" cy="${r1(y-h)}" r="5" fill="${c2==='#FFFFFF'?'#F6DE5C':'#FFFFFF'}"/>`)}
  if(k==='crown'){const w=W*.25,f=fit(xs,w,2,()=>w*.9*.45);if(!f)return null;const {x,y}=f,h=w*.9;
    return place(f,`<path d="M${P2(x-w,y)}L${P2(x-w,y-h)}L${P2(x-w*.5,y-h*.55)}L${P2(x,y-h*1.15)}L${P2(x+w*.5,y-h*.55)}L${P2(x+w,y-h)}L${P2(x+w,y)}${cb(x,y,w,2)}Z" fill="${GOLD}" stroke="${GOLD}" stroke-width="4" stroke-linejoin="round"/>${[[x-w,y-h],[x,y-h*1.15],[x+w,y-h]].map(([a,b2])=>`<circle cx="${r1(a)}" cy="${r1(b2-1.5)}" r="3.2" fill="${GOLD}"/>`).join('')}<circle cx="${r1(x)}" cy="${r1(y-h*.35)}" r="3.4" fill="#E8343A"/><circle cx="${r1(x-w*.6)}" cy="${r1(y-h*.3)}" r="2.4" fill="#57A6DC"/><circle cx="${r1(x+w*.6)}" cy="${r1(y-h*.3)}" r="2.4" fill="#57A6DC"/>`)}
  if(k==='tophat'){const bw=Math.min(W*.36,ctx.headHalf*1.15),f=fit(xsFlat,bw*.8,2.5,d=>Math.abs(d)<bw*.6?W*.25:2.6);if(!f)return null;const {x,y}=f,cw=bw*.62,ch=W*.3;
    return place(f,`<path d="M${P2(x-cw,y-3)}V${r1(y-ch)}H${r1(x+cw)}V${r1(y-3)}Z" fill="#141414"/><path d="M${P2(x-cw,y-9)}H${r1(x+cw)}V${r1(y-4)}H${r1(x-cw)}Z" fill="#E8343A"/><path d="M${P2(x-bw,y-2)}Q${P2(x,y-5)} ${P2(x+bw,y-2)}Q${P2(x+bw+2,y+.5)} ${P2(x+bw-2,y+1.6)}${cb(x,y+1.6,bw-2,1.6)}Q${P2(x-bw-2,y+.5)} ${P2(x-bw,y-2)}Z" fill="#141414"/>`)}
  if(k==='cowboy'){const bw=W*.44,cw=W*.21,ch=W*.22,f=fit(xsFlat,cw*1.05,2.5,d=>Math.abs(d)<cw*.9?W*.15:3);if(!f)return null;const {x,y}=f,c='#B07A45',d='#8A5A2E';
    return place(f,`<path d="M${P2(x-cw,y-2)}C${P2(x-cw,y-ch*1.2)} ${P2(x-cw*.2,y-ch*1.05)} ${P2(x,y-ch*.8)}C${P2(x+cw*.2,y-ch*1.05)} ${P2(x+cw,y-ch*1.2)} ${P2(x+cw,y-2)}Z" ${soft(c)}/><path d="M${P2(x-cw,y-7)}H${r1(x+cw)}V${r1(y-3)}H${r1(x-cw)}Z" fill="${d}"/><path d="M${P2(x-bw,y-9)}Q${P2(x-bw*.65,y+1)} ${P2(x,y+2.5)}Q${P2(x+bw*.65,y+1)} ${P2(x+bw,y-9)}Q${P2(x+bw*.6,y-2.5)} ${P2(x,y-3)}Q${P2(x-bw*.6,y-2.5)} ${P2(x-bw,y-9)}Z" ${soft(c,4.5)}/>`)}
  if(k==='propeller'){const hw=W*.19,f=fit(xs,hw,1.6,d=>Math.max(1.2,hw*.85*Math.sqrt(Math.max(0,1-(d/hw)**2))-2));if(!f)return null;const {x,y}=f,cs=['#E8343A','#F6DE5C','#57A6DC','#6A9E45'];let seg='';
    for(let i=0;i<4;i++){const a0=Math.PI*(1-i/4),a1=Math.PI*(1-(i+1)/4);seg+=`<path d="M${P2(x,y)}L${P2(x+Math.cos(a0)*hw,y-Math.sin(a0)*hw*.85)}A${r1(hw)} ${r1(hw*.85)} 0 0 1 ${P2(x+Math.cos(a1)*hw,y-Math.sin(a1)*hw*.85)}Z" fill="${cs[i]}"/>`}
    const ty=y-hw*.85;return place(f,seg+`<path d="M${P2(x+hw,y)}${cb(x,y,hw,1.6)}Z" fill="${cs[2]}"/><path d="M${P2(x,ty)}v-6" stroke="${PAL.ink}" stroke-width="2" stroke-linecap="round"/><ellipse class="prop" cx="${r1(x)}" cy="${r1(ty-6)}" rx="${r1(hw*.9)}" ry="2.2" fill="${PAL.ink}"/><circle cx="${r1(x)}" cy="${r1(ty-6)}" r="1.8" fill="#F6DE5C"/>`)}
  if(k==='bow'){const x0=(crown||peak).x;for(const dx of [W*.16,-W*.16,W*.08]){const bx=x0+dx,sy=surf(bx);if(!isFinite(sy))continue;const sl=Math.atan2(surf(bx+3)-surf(bx-3),6)*180/Math.PI;if(!isFinite(sl))continue;
      const by=sy+1,c=pick(),s=W*.2;if(by+s*.7>faceTop+4)continue;
      return place({x:bx,y:by,angle:sl*.8+(dx>0?14:-14)},`<path d="M${P2(bx,by)}L${P2(bx-s,by-s*.7)}Q${P2(bx-s*1.25,by)} ${P2(bx-s,by+s*.7)}Z" ${soft(c)}/><path d="M${P2(bx,by)}L${P2(bx+s,by-s*.7)}Q${P2(bx+s*1.25,by)} ${P2(bx+s,by+s*.7)}Z" ${soft(c)}/><circle cx="${r1(bx)}" cy="${r1(by)}" r="${r1(s*.32)}" fill="${dk(c,-.25)}"/>`)}return null}
  if(k==='halo'){const x=peak.x,y=peak.y-12;return place({x,y,angle:0},`<ellipse cx="${r1(x)}" cy="${r1(y)}" rx="${r1(W*.2)}" ry="4.5" fill="none" stroke="${GOLD}" stroke-width="3.2"/>`)}
  // soft hats: the head's own outline, grown a little, cut above the eyes, with a bottom edge that wraps around
  if(k==='beanie'||k==='cap'){const D=Math.min(ctx.H*(k==='cap'?.3:.38),faceTop-6-top);if(D<(k==='cap'?12:16))return null;const yc=top+D;
    const P=grow(densify(pts,2.5),2.4),dome0=densify(clipY(P,yc,true),2.5),e=xsAt(dome0,yc,.6);if(!e||e.hi-e.lo<20)return null;
    const mx=(e.lo+e.hi)/2,hw=(e.hi-e.lo)/2,sag=Math.min(4,hw*.14),wy=y=>Math.max(0,Math.min(1,(y-(yc-16))/16)),c=pick(),d=dk(c,-.2),fill=c==='#FFFFFF'?'#F1F1F1':c;
    const dome=bend(dome0,mx,hw,sag,wy),tp=dome.reduce((m,q)=>q[1]<m[1]?q:m,dome[0]);
    if(k==='beanie'){const band=bend(densify(clipY(dome0,yc-8,false),2.5),mx,hw,sag,y=>Math.max(0,Math.min(1,(y-(yc-16))/8)));
      const rs=xsAt(densify(clipY(dome0,yc-6.5,false),1.5),yc-6.5,.8)||e;let rib='';for(let x=rs.lo+3.5;x<rs.hi-3;x+=4.5){const u=(x-mx)/hw,dy=sag*Math.max(0,1-u*u);rib+=`M${P2(x,yc-6+dy)}v5`}
      return `<path d="${poly(dome)}" fill="${fill}"/><path d="${poly(band)}" fill="${d}"/><path d="${rib}" stroke="${dk(c,-.32)}" stroke-width="1.2" stroke-linecap="round" opacity=".5"/><circle cx="${r1(tp[0])}" cy="${r1(tp[1]-2)}" r="5.5" fill="${d}"/>`}
    // the brim grows out of the crown's bottom edge: it starts as nothing near the middle, thickens toward the front and
    // carries on past the head in one curve with a soft round tip, so crown and brim read as one piece
    const yb=x=>{const u=(x-mx)/hw;return yc+sag*Math.max(0,1-u*u)},x0=mx-hw*.1,x1=e.hi,L=Math.max(16,hw*.75),th=Math.max(5.5,hw*.2),dd=dk(c,-.3);
    const up=[],bot=[];for(let i=0;i<=14;i++){const t=i/14,x=x0+(x1-x0)*t,ease=t*t*(3-2*t);up.push([x,yb(x)-.6-2.4*ease]);bot.push([x,yb(x)+th*.75*Math.pow(t,1.3)])}
    const ty=yb(x1)-3,by=yb(x1)+th*.75;
    const brim=`M${up.map(q=>P2(q[0],q[1])).join('L')}C${P2(x1+L*.45,ty-.4)} ${P2(x1+L*.9,ty+.2)} ${P2(x1+L,ty+th*.45)}C${P2(x1+L*1.02,by+.2)} ${P2(x1+L*.5,by+.6)} ${P2(x1,by)}L${bot.reverse().map(q=>P2(q[0],q[1])).join('L')}Z`;
    const seam=`M${P2(tp[0],tp[1]+2)}Q${P2(tp[0]+hw*.38,tp[1]+(yc-tp[1])*.35)} ${P2(mx+hw*.42,yc-1)}`;
    return `<path d="${poly(dome)}" fill="${fill}"/><path d="${seam}" fill="none" stroke="${dd}" stroke-width="1.4" stroke-linecap="round" opacity=".35"/><circle cx="${r1(tp[0])}" cy="${r1(tp[1]+1.5)}" r="2.6" fill="${d}"/><path d="${brim}" fill="${d}"/>`}
  return''}
function band(pts,y0,y1,sag){const P=grow(densify(pts,2.5),2),B=densify(clipY(clipY(P,y1,true),y0,false),2.5),e=xsAt(B,(y0+y1)/2,(y1-y0)/2+.5);if(!e)return null;
  const mx=(e.lo+e.hi)/2,hw=(e.hi-e.lo)/2;return{P:bend(B,mx,hw,sag),mx,hw,lo:e.lo,hi:e.hi}}
function accFace(R,k,g,col,span,pts){const {cx,y,er,wr,hr,off,my}=g,ink=PAL.ink;
  // arms of glasses run from the frame to the edge of the head and stop there
  const temples=(yy,x0,x1,c,w)=>{const sp=span(yy);if(!sp)return'';return (sp.lo<x0-1?`<path d="M${P2(x0,yy)}L${P2(sp.lo+1.2,yy+1)}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`:'')+(sp.hi>x1+1?`<path d="M${P2(x1,yy)}L${P2(sp.hi-1.2,yy+1)}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`:'')};
  if(k==='specs'){const fc=['#141414','#8A5A2E','#E8343A','#3E6FD8'][Math.floor(R()*4)],rx=wr+2.4,ry=hr+2.4,sh=2.4;
    return temples(y-hr*.35,cx-off-sh-rx,cx+off+sh+rx,fc,2.2)+[-1,1].map(s=>{const ex=cx+s*(off+sh);return `<ellipse cx="${r1(ex)}" cy="${r1(y)}" rx="${r1(rx)}" ry="${r1(ry)}" fill="rgba(186,224,255,.38)" stroke="${fc}" stroke-width="2.6"/>`+
      // glass: one wide glare streak and a thin one across each lens, kept inside the rim
      `<path d="M${P2(ex-rx*.5,y+ry*.12)}L${P2(ex-rx*.08,y-ry*.56)}" stroke="#fff" stroke-width="${r1(rx*.3)}" stroke-linecap="round" opacity=".72"/>`+
      `<path d="M${P2(ex-rx*.02,y+ry*.34)}L${P2(ex+rx*.3,y-ry*.18)}" stroke="#fff" stroke-width="${r1(rx*.13)}" stroke-linecap="round" opacity=".6"/>`}).join('')}
  if(k==='monocle'){const ex=cx+off,rx=wr+2.6,ry=hr+2.6;
    return `<ellipse cx="${r1(ex)}" cy="${r1(y)}" rx="${r1(rx)}" ry="${r1(ry)}" fill="rgba(255,255,255,.18)" stroke="${GOLD}" stroke-width="3.2"/><path d="M${P2(ex+rx*.6,y+ry*.8)}q${r1(er*.8)} ${r1(er*2.5)} ${r1(-er*.4)} ${r1(er*4.5)}" fill="none" stroke="${GOLDD}" stroke-width="1.3" stroke-dasharray="1.6 1.6"/>`}
  if(k==='stache'){// a handlebar: two full lobes that taper into points curling up at the ends
    const c=col==='#2E2E2E'||col==='#4F4497'?'#A8743F':'#3B2A20',t=my+er*.15,W=Math.max(er*4.2,(g.mw||0)*.5*1.75+er),h=er*1.45;
    const half=sg=>{const X=v=>cx+sg*v*W,Y=v=>t+v*h;return `M${P2(X(0),Y(-.3))}Q${P2(X(.3),Y(-.95))} ${P2(X(.62),Y(-.32))}Q${P2(X(.8),Y(-.05))} ${P2(X(1),Y(-1.1))}Q${P2(X(.97),Y(.6))} ${P2(X(.55),Y(.62))}Q${P2(X(.22),Y(.66))} ${P2(X(0),Y(.42))}Z`};
    return `<path d="${half(1)}${half(-1)}" ${soft(c,2.4)}/>`+[-1,1].map(sg=>`<circle cx="${r1(cx+sg*W*.97)}" cy="${r1(t-h*.98)}" r="${r1(er*.36)}" fill="${c}"/>`).join('')}
  if(k==='bandaid'){const s=R()<.5?-1:1,bx=cx+s*(off+wr*.6),by=y+hr+er*.7,w=er*3.6,h=er*1.5;
    return `<g transform="rotate(${s*-28} ${r1(bx)} ${r1(by)})"><rect x="${r1(bx-w/2)}" y="${r1(by-h/2)}" width="${r1(w)}" height="${r1(h)}" rx="${r1(h/2)}" fill="#F2C38B"/><rect x="${r1(bx-w*.18)}" y="${r1(by-h/2)}" width="${r1(w*.36)}" height="${r1(h)}" fill="#E5AE72"/></g>`}
  if(k==='sweatband'){if(!pts)return null;const by=y-hr-er*1.5,B=band(pts,by-4,by+4,2.5);if(!B||B.hw<wr*2.4)return null;const S=band(pts,by-1.3,by+1.3,2.5);
    return `<path d="${poly(B.P)}" fill="#FFFFFF"/>${S?`<path d="${poly(S.P)}" fill="#E8343A"/>`:''}`}
  return''}
function accBody(R,k,g,col,span,b,seed,pts){const {cx,y,er,my}=g,acc=PAL.accent.filter(a=>a!=='#141414'&&!near(a,col)),pick=()=>acc[Math.floor(R()*acc.length)];
  if(k==='bowtie'){const by=my+er*3.2,sp=span(by);if(!sp||by>b-6||sp.half<er*3)return null;const c=pick(),s=er*2.7;
    return `<path d="M${P2(cx,by)}L${P2(cx-s,by-s*.65)}V${r1(by+s*.65)}Z" ${soft(c)}/><path d="M${P2(cx,by)}L${P2(cx+s,by-s*.65)}V${r1(by+s*.65)}Z" ${soft(c)}/><rect x="${r1(cx-er*.5)}" y="${r1(by-er*.55)}" width="${r1(er)}" height="${r1(er*1.1)}" rx="1.5" fill="${dk(c,-.25)}"/>`}
  if(k==='bib'){const t=my+er*2.4,bt=b-5;if(bt-t<15)return null;const h=Math.min(22,bt-t),mid=t+h/2,sp=span(mid);if(!sp)return null;const w=Math.min(34,sp.half*1.15);if(w<22)return null;
    const n=String(1+((seed>>>4)%98));
    return `<rect x="${r1(cx-w/2)}" y="${r1(t)}" width="${r1(w)}" height="${r1(h)}" rx="3" fill="#FFFFFF"/>`+[[-1,-1],[1,-1],[-1,1],[1,1]].map(([a,c])=>`<circle cx="${r1(cx+a*(w/2-3))}" cy="${r1(mid+c*(h/2-3))}" r="1.1" fill="#B9B9B9"/>`).join('')+`<text x="${r1(cx)}" y="${r1(mid+h*.22)}" text-anchor="middle" font-family="Nunito,system-ui,sans-serif" font-weight="900" font-size="${r1(h*.62)}" fill="${PAL.ink}">${n}</text>`}
  if(k==='scarf'){if(!pts)return null;const sy=my+er*2.2;if(sy>b-12)return null;const B=band(pts,sy-4.5,sy+4.5,3);if(!B)return null;const c=pick(),d=dk(c,-.2),fill=c==='#FFFFFF'?'#F1F1F1':c,tx=B.mx+B.hw*.42,u=(tx-B.mx)/B.hw,ty=sy+3*(1-u*u)+3,tl=Math.min(18,b-ty-2);
    let stripe='';for(let x=B.lo+5;x<B.hi-3;x+=7){const v=(x-B.mx)/B.hw,dy=3*Math.max(0,1-v*v);stripe+=`M${P2(x,sy-4+dy)}l2 9`}
    return `<path d="${poly(B.P)}" fill="${fill}"/><path d="${stripe}" stroke="${d}" stroke-width="2" opacity=".6"/><path d="M${P2(tx-4,ty-2)}h9l2 ${r1(tl)}h-9Z" ${soft(fill,2.4)}/><path d="M${P2(tx-2,ty+tl-2)}v3M${P2(tx+1,ty+tl-2)}v3M${P2(tx+4,ty+tl-2)}v3" stroke="${d}" stroke-width="1.6" stroke-linecap="round"/>`}
  if(k==='medal'){const my2=my+er*5,sp=span(my2);if(!sp||my2>b-9)return null;const r=er*2,ty=my-er*.2,ts=span(ty);if(!ts||ts.half<er*3)return null;
    // the ribbon comes out from behind the neck at the edge of the body on both sides and meets at the medal
    const lx=ts.lo+.8,rx=ts.hi-.8,rib=(x0,x1)=>`<path d="M${P2(x0,ty)}L${P2(x1,my2-r*.6)}" stroke="#3E6FD8" stroke-width="5" stroke-linecap="butt"/><path d="M${P2(x0,ty)}L${P2(x1,my2-r*.6)}" stroke="#FFFFFF" stroke-width="1.4" opacity=".85"/>`;
    return rib(lx,cx-2)+rib(rx,cx+2)+`<circle cx="${r1(cx)}" cy="${r1(my2)}" r="${r1(r)}" fill="${GOLD}" stroke="${GOLDD}" stroke-width="1.5"/><path d="M${P2(cx,my2-r*.45)}l${r1(r*.15)} ${r1(r*.3)}h${r1(r*.32)}l${r1(-r*.26)} ${r1(r*.2)}l${r1(r*.1)} ${r1(r*.34)}l${r1(-r*.31)} ${r1(-r*.2)}l${r1(-r*.31)} ${r1(r*.2)}l${r1(r*.1)} ${r1(-r*.34)}l${r1(-r*.26)} ${r1(-r*.2)}h${r1(r*.32)}Z" ${soft(GOLDD,1.4)}/>`}
  return''}
// ---------- one critter
function critter(seed,opt={}){const R=rng(seed);
  const shapeName=opt.shape||'math';
  const col=opt.color||PAL.body[Math.floor(R()*PAL.body.length)],dark=PAL.dark.has(col);
  const ground=184,cx=100;let legKind=pickW(R,[['stick',3],['walk',1.2],['stub',1.4]]);
  const sh=BODIES[shapeName];const H0=60+R()*55,W0=Math.max(56,Math.min(112,H0*(.62+R()*.5)));
  let len=legKind==='none'?0:legKind==='stick'?18+R()*20:legKind==='walk'?24+R()*12:10+R()*8;
  const b=ground-len;if(opt.shapeP)MATHP=opt.shapeP;else MATHP=SHAPEP;const B=sh(R,col,cx,b,W0,H0),Wb=B.W||W0,Hb=B.H||H0;
  // a shape that ends in a point can't stand on two legs: drop them and sit it on the ground
  let drop=0;if(B.foot&&B.foot.half<9&&legKind!=='none'){drop=len;legKind='none';len=0}
  const faceX=cx+(B.faceX||0);
  const L=legs(R,{cx:B.foot?B.foot.cx:cx,b,W:Wb,col,len,kind:legKind,maxSp:B.foot?Math.max(3,B.foot.half*.7):0});
  STALK=L.color||PAL.ink;// antenna stalks take the leg color
  // arms: opt.arms true/false forces them, otherwise about half the critters with legs get them
  const armRoll=R(),armPose=pickW(R,[['down',1.2],['out',1],['wave',.7]]);
  const armKind=(opt.arms===true||(opt.arms!==false&&armRoll<.5))?armPose:'none';
  const A=B.arm||{y:b-Hb*.42,half:Wb*.5};
  const armP=opt.armP||(opt.arms===false||L.style!=='line'?{on:false}:ARMS);
  const armStr=arms(R,{cx:A.cx||cx,y:A.y,half:A.half,kind:armKind,st:L,col,p:armP});
  const fits=shapeName==='math'?(B.tip?[['none',6],['sprout',1],['tuft',.7],['antenna',.5]]:[['none',5],['sprout',1],['antenna',.8],['tuft',.9],['hat',.6]]):B.tip?[['none',6],['sprout',1],['tuft',.6]]:B.rot?[['none',6],['antenna',.6],['tuft',.6]]:shapeName==='cloud'?[['none',5],['hat',1],['antenna',.7],['sprout',.6]]
    :[['none',5],['sprout',1],['hat',.8],['band',.7],['antenna',.8],['tuft',.9],['spikes',.6],['lashes',.5]];
  let tk=B.noTopper?'none':(opt.topper||pickW(R,fits));
  const AR=rng((seed>>>0)*977+13);let ak=opt.acc!==undefined?opt.acc:(AR()<ACC.rate&&ACC.list.length?ACC.list[Math.floor(AR()*ACC.list.length)]:'none');if(!ACCS[ak])ak='none';
  // the old top hat is now the fitted one
  if(tk==='hat'&&ak==='none'&&B.surf){ak='tophat';tk='none'}
  if(ak!=='none'&&ACCS[ak].at==='head')tk='none';
  // toppers rest on the surface: hats on their brim contact points, others lean with the slope at the peak
  if(tk==='hat'&&B.surf&&!(B.crown&&B.crown.ok))tk='none';
  let top,faceY=B.faceY;const rest=tk==='hat'&&B.crown?Object.assign({},B.crown):B.peak;
  if(rest&&tk==='hat'){// keep the brim clear of the eyes: nudge the face down, lift the hat for the rest
    const fw=B.faceW||Wb,er=Math.max(3.4,Math.min(5.6,fw*.046)),hr=er*GOOGLY.size*EYE_H[1],eyeHalf=er*GOOGLY.size*2;
    const ang=rest.angle,t=Math.abs(Math.tan(ang*Math.PI/180)),brimLow=rest.y+t*(Math.abs(faceX-rest.x)+eyeHalf)+5;
    const need=brimLow+hr+2-faceY;if(need>0){const mv=B.surf?0:Math.min(need,Hb*.2);faceY+=mv;if(need-mv>5){faceY=B.faceY;tk='none'}else if(need>mv)rest.y-=need-mv}}
  if(B.surf&&(tk==='sprout'||tk==='antenna'||tk==='tuft')){// no room above the eyes: go without
    const fw=B.faceW||Wb,er=Math.max(3.4,Math.min(5.6,fw*.046)),eyeTop=faceY-er*GOOGLY.size*EYE_H[1];
    const lo=Math.max(...[-8,0,8].map(d=>{const y=B.surf(B.headX+d);return isFinite(y)?y:-1e9}));
    if(lo>eyeTop-5){tk='none';top=''}else top=perch(R,tk,B.surf,B.headX,Wb,col)}
  else if(rest&&tk!=='none'){const jaunty=tk==='hat'?(((seed*2654435761)>>>0)%1000/1000-.5)*12:0,ang=rest.angle+jaunty;
    const tt=topper(R,{cx:rest.x,top:rest.y,W:tk==='hat'?rest.W:Wb,col,kind:tk});top=tt&&Math.abs(ang)>.5?`<g transform="rotate(${r1(ang)} ${r1(rest.x)} ${r1(rest.y)})">${tt}</g>`:tt}
  else top=topper(R,{cx:B.topX!=null?B.topX:cx,top:B.top,W:Wb,col,kind:tk});
  if(top){let ox=B.topX!=null?B.topX:cx,oy=B.top;if(B.surf&&(tk==='sprout'||tk==='antenna'||tk==='tuft')){ox=B.headX;oy=B.surf(B.headX)}else if(rest){ox=rest.x;oy=rest.y}
    top=`<g class="top" data-ox="${r1(ox)}" data-oy="${r1(isFinite(oy)?oy:B.top)}">${top}</g>`}
  const fc=face(R,{lid:B.faceOn||col,noMouth:ak==='stache',mouthP:opt.mouthP,cx:faceX,y:faceY,W:B.faceW||Wb,dark:B.faceOn?false:dark,eyes:opt.eyes,eyeP:opt.eyeP});
  let accTop='',accIn='';
  if(ak!=='none'){const g=FG,span=B.span||(y=>({lo:cx-Wb/2,hi:cx+Wb/2,mid:cx,half:Wb/2})),W=Math.max(60,Math.min(95,Wb));let a=null;
    if(ACCS[ak].at==='head'){if(B.surf){const hs=B.span&&B.span(B.top+Hb*.12);a=accHead(AR,ak,{surf:B.surf,pts:B.pts,top:B.top,peak:B.peak,crown:B.crown,headX:B.headX,faceTop:g.y-g.hr,col,W,H:Hb,headHalf:hs?hs.half:W*.3})}}
    else a=ACCS[ak].at==='face'?accFace(AR,ak,g,col,span,B.pts):accBody(AR,ak,g,col,span,b,seed,B.pts);
    if(!a)ak='none';else if(ACCS[ak].at==='head'&&a.startsWith('<g class="top"'))accTop=a;else accIn=a}
  let body=B.svg+fc+accIn;
  if(B.rot)body=`<g transform="rotate(${r1(B.rot)} ${B.rotC?B.rotC.join(' '):cx+' '+b})">${B.svg}${fc}</g>`;
  const legStr=L.svg;
  if(opt.bare)return{svg:`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">${B.svg}</svg>`,shape:shapeName,color:col,legs:legKind};
  const shadow=`<ellipse class="shadow" style="transform-origin:100px ${ground+3}px" cx="100" cy="${ground+3}" rx="${r1(Wb*.42)}" ry="4" fill="rgba(0,0,0,.06)"/>`;
  return{svg:`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">${shadow}<g class="bob"><g class="legs">${legStr}</g><g class="upper"><g${drop?` transform="translate(0 ${r1(drop)})"`:''}>${tk==='lashes'?top:''}${armStr}${body}${tk!=='lashes'?top:''}${accTop}</g></g></g></svg>`,shape:shapeName,color:col,legs:legKind,topper:tk,acc:ak,w:Wb,h:Hb,len}}
// names come from how a typeling looks: its color, its build, its legs, what it wears. now and then a plain human name, sometimes with a description attached
const NAMES={
  color:{'#E8343A':['Cherry','Radish','Ketchup','Chili','Ruby'],'#F39421':['Pumpkin','Mango','Carrot','Peach','Yam'],'#F6D44A':['Butter','Lemon','Custard','Banana','Mustard'],
    '#6A9E45':['Pickle','Pea','Kale','Basil','Celery'],'#3FB3A4':['Mint','Seafoam','Jade','Lagoon'],'#57A6DC':['Puddle','Sky','Bluebell','Splash'],'#3E6FD8':['Blueberry','Denim','Navy','Inky'],
    '#4F4497':['Grape','Plum','Jam','Prune'],'#B57BE0':['Lilac','Lavender','Taro','Violet'],'#EE7BAA':['Gumball','Taffy','Shrimp','Ham'],'#2E2E2E':['Pepper','Licorice','Sesame','Espresso','Coal']},
  trait:{hat:['Dapper','Swanky','Mister Hat','Topper'],antenna:['Beep','Radio','Bleep','Zap'],big:['Moose','Boulder','Chunk','Tank'],small:['Pip','Peanut','Crumb','Button','Pebble'],
    tall:['Noodle','Stretch','Beanpole','Slim','Twig'],round:['Dumpling','Bun','Meatball','Potato','Loaf'],legs:['Stilts','Legs','Strider','Stilty'],stub:['Stumpy','Waddles','Nub','Tater'],
    sprout:['Sprout','Seedling','Bud'],tuft:['Fluff','Scruff','Tufty']},
  adj:{hat:'Fancy',big:'Big',small:'Tiny',tall:'Tall',round:'Round',legs:'Leggy',stub:'Short'},
  human:['Gary','Linda','Doug','Brenda','Kevin','Steve','Carol','Dennis','Phil','Barb','Gerald','Janet','Todd','Wendy','Ron','Sharon','Greg','Pam','Dave','Nancy','Frank','Deb','Larry','Sue','Walt','Marge','Gail','Bruce','Hank']};
function traitsOf(c){const t=[],tot=c.h+c.len,r=c.h/c.w;
  if(c.topper==='hat')t.push('hat');if(c.topper==='antenna')t.push('antenna');
  if(tot>136)t.push('big');else if(tot<97)t.push('small');
  if(r>1.18)t.push('tall');else if(r<.86)t.push('round');
  if(c.legs==='stick'&&c.len>30)t.push('legs');else if(c.legs==='stub')t.push('stub');
  if(c.topper==='sprout')t.push('sprout');if(c.topper==='tuft')t.push('tuft');return t}
function critterName(seed){const R=rng(seed*31+7),c=critter(seed),t=traitsOf(c),k=R(),one=a=>a[Math.floor(R()*a.length)];
  const adj=t.filter(x=>NAMES.adj[x]),col=NAMES.color[c.color];
  if(k<.3&&col)return one(col);
  if(k<.62&&t.length)return one(NAMES.trait[one(t)]);
  if(k<.88&&adj.length)return NAMES.adj[one(adj)]+' '+one(NAMES.human);
  return k<.88&&col?one(col):one(NAMES.human)}
// blinking: the lid drops fast, holds a beat, lifts a little slower. Every typeling keeps its own uneven rhythm, now and then a double blink.
function blinkOnce(lids){lids.forEach(l=>{try{l.animate([{transform:'scaleY(0)',easing:'cubic-bezier(.55,0,.9,.45)'},{transform:'scaleY(1)',offset:.3,easing:'linear'},{transform:'scaleY(1)',offset:.42,easing:'cubic-bezier(.15,.6,.35,1)'},{transform:'scaleY(0)'}],{duration:230})}catch(e){}})}
function startBlinking(){if(typeof document==='undefined'||root.__critBlink)return;root.__critBlink=1;
  try{if(matchMedia('(prefers-reduced-motion: reduce)').matches)return}catch(e){}
  const next=new WeakMap();
  setInterval(()=>{if(document.hidden)return;const t=performance.now();document.querySelectorAll('svg .eyeset').forEach(g=>{const n=next.get(g);
    if(n==null){next.set(g,t+400+Math.random()*4500);return}if(t<n)return;
    const lids=g.querySelectorAll('.lid');if(!lids.length)return;blinkOnce(lids);if(Math.random()<.16)setTimeout(()=>blinkOnce(lids),300);
    next.set(g,t+2000+Math.random()*4200)})},110)}
// ---------- life: idle critters breathe, shift their weight, look around and fidget ----------
// Many small motions on their own clocks, so nothing ever visibly loops. Applies to any critter inside an .idle element (or an svg.alive).
const LIFE=new Map();
function lifeAdd(sv){const bob=sv.querySelector('.bob');if(!bob)return;const r=Math.random,up=sv.querySelector('.upper'),top=sv.querySelector('.top');
  [bob,up].forEach(e=>{if(e){e.style.transformBox='view-box';e.style.transformOrigin='100px 184px'}});
  if(top){top.style.transformBox='view-box';top.style.transformOrigin=`${top.dataset.ox}px ${top.dataset.oy}px`}
  const pupils=[...sv.querySelectorAll('.pupil')].map(p=>({el:p,tx:+p.dataset.tx||0,ty:+p.dataset.ty||0,lx:+p.dataset.lx||0,ly:+p.dataset.ly||0}));
  // soft body: base outline, its middle and size
  const bd=sv.querySelector('.body');let body=null;
  if(bd&&bd.dataset.p){const P=bd.dataset.p.split(' ').map(q=>q.split(',').map(Number));let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;P.forEach(([x,y])=>{x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)});
    const cx=(x0+x1)/2,cy=(y0+y1)/2,h=(y1-y0)/2,sz=Math.max(x1-x0,y1-y0);body={el:bd,P,cx,cy,h,sz,ang:P.map(([x,y])=>Math.atan2(y-cy,x-cx)),u:P.map(([x,y])=>{const l=Math.hypot(x-cx,y-cy)||1;return[(x-cx)/l,(y-cy)/l]}),w:P.map(([x,y])=>{const bt=Math.max(0,Math.min(1,(y-cy)/h));return 1-.85*bt*bt})}}
  const limbs=[...sv.querySelectorAll('.limb')].map(el=>{const g=el.dataset.g.split(',').map(Number);return{el,g,len:Math.hypot(g[2]-g[0],g[3]-g[1])}});
  const now=performance.now();
  LIFE.set(sv,{born:now,odd:(LIFE.size&1),body,limbs,j:0,jv:0,rp1:r()*6,rp2:r()*6,rs1:.7+r()*.6,rs2:.5+r()*.5,bob,up,top,pupils,legs:[...sv.querySelectorAll('.leg')],lids:[...sv.querySelectorAll('.lid')],
    ph:r()*20,br:2.3+r()*1.3,amp:.016+r()*.014,sw:4.6+r()*3.4,swA:.7+r()*1.1,
    gx:0,gy:0,tgx:0,tgy:0,nextLook:now+400+r()*2600,nextFid:now+2200+r()*6500,tr:0,tv:0,last:0})}
function lifeLook(L,now){const r=Math.random,p=L.pupils[0];if(!p)return;
  if(r()<.3){L.tgx=0;L.tgy=0}else{const ax=-1-p.lx,bx=1-p.lx;L.tgx=ax+(bx-ax)*r();L.tgy=(r()*2-1)*.7-p.ly*.5}
  if(Math.abs(L.tgx-L.gx)>.8&&r()<.4)blinkOnce(L.lids);
  L.nextLook=now+(r()<.25?250+r()*350:900+r()*2600)}
function lifeFidget(L,now){const r=Math.random,k=r();
  try{if(k<.28){setTimeout(()=>{L.jv-=9},90);setTimeout(()=>{L.jv+=16},440);L.bob.animate([{transform:'translateY(0)'},{transform:'translateY(2px) scale(1.05,.94)',offset:.18},{transform:'translateY(-11px) scale(.95,1.06)',offset:.48},{transform:'translateY(1px) scale(1.06,.93)',offset:.8},{transform:'translateY(0)'}],{duration:560,easing:'ease-out',composite:'add'})}
    else if(k<.52&&L.legs.length){const lg=L.legs[r()<.5?0:L.legs.length-1];lg.animate([{transform:'none'},{transform:'rotate(-12deg) translateY(-3px)',offset:.2},{transform:'none',offset:.4},{transform:'rotate(-10deg) translateY(-2px)',offset:.62},{transform:'none'}],{duration:620,easing:'ease-in-out'})}
    else if(k<.72&&L.up){L.jv+=10;L.up.animate([{transform:'rotate(0)'},{transform:'rotate(-5deg)',offset:.15},{transform:'rotate(5deg)',offset:.35},{transform:'rotate(-3deg)',offset:.55},{transform:'rotate(2deg)',offset:.75},{transform:'rotate(0)'}],{duration:520,easing:'ease-in-out',composite:'add'})}
    else if(k<.88){setTimeout(()=>{L.jv+=8},900);L.bob.animate([{transform:'scale(1)'},{transform:'scale(.95,1.09)',offset:.4},{transform:'scale(.95,1.09)',offset:.6},{transform:'scale(1.04,.97)',offset:.85},{transform:'scale(1)'}],{duration:1100,easing:'ease-in-out',composite:'add'})}
    else{const p=L.pupils[0];if(p){L.tgx=-1-p.lx+.1;L.tgy=0;setTimeout(()=>{L.tgx=1-p.lx-.1;blinkOnce(L.lids)},520);L.nextLook=now+1500}}}catch(e){}
  L.nextFid=now+3800+r()*8000}
let FRAME=0;
function lifeFrame(ts){
  if(!document.hidden){FRAME++;for(const [sv,L] of LIFE){if(!sv.isConnected){LIFE.delete(sv);continue}if(L.vis===false){L.last=0;continue}
    const dt=L.last?Math.min(.05,(ts-L.last)/1000):.016;L.last=ts;const t=ts/1000+L.ph,TAU=Math.PI*2;
    // newcomers start perfectly still and ease into their motion, so nothing snaps
    const f0=Math.min(1,Math.max(0,(ts-L.born)/700)),fade=f0*f0*(3-2*f0);
    // breathing: in slower than out, keeps its volume
    const bp=(t%L.br)/L.br,breath=bp<.58?.5-.5*Math.cos(Math.PI*bp/.58):.5+.5*Math.cos(Math.PI*(bp-.58)/.42);
    const sy=1+L.amp*breath*fade,sx=1-L.amp*.55*breath*fade;
    // weight shift: two rhythms that never quite line up
    const rot=fade*L.swA*(Math.sin(TAU*t/L.sw)*.75+Math.sin(TAU*t/(L.sw*.43)+1.3)*.25);
    L.bob.style.transform=`scale(${sx.toFixed(4)},${sy.toFixed(4)})`;
    if(L.up)L.up.style.transform=`rotate(${rot.toFixed(3)}deg)`;
    // follow through: what sits on top lags behind the sway on a soft spring
    if(L.top){const goal=-rot*1.6-breath*2*fade,acc=(goal-L.tr)*55-L.tv*7;L.tv+=acc*dt;L.tr+=L.tv*dt;L.top.style.transform=`rotate(${L.tr.toFixed(3)}deg)`}
    // eyes: quick glances and holds
    if(ts>L.nextLook&&fade>=1)lifeLook(L,ts);
    const k=Math.min(1,dt*20);L.gx+=(L.tgx-L.gx)*k;L.gy+=(L.tgy-L.gy)*k;
    L.pupils.forEach(p=>{p.el.style.transform=`translate(${(L.gx*p.tx).toFixed(2)}px,${(L.gy*p.ty).toFixed(2)}px)`});
    // soft body: a slow ripple around the outline plus a jiggle spring kicked by fidgets; the base stays planted
    {const acc=-260*L.j-8*L.jv;L.jv+=acc*dt;L.j+=L.jv*dt}
    const soft=root.__critSoft!==false&&((FRAME+L.odd)&1)===0;
    if(L.body&&soft){const B=L.body,A=B.sz*.011*fade,J=B.sz*.03*L.j,pts=[];
      for(let i=0;i<B.P.length;i++){const a=B.ang[i],d=(A*(.6*Math.sin(2*a+t*TAU*.23*L.rs1+L.rp1)+.4*Math.sin(3*a-t*TAU*.17*L.rs2+L.rp2))+J*Math.cos(2*a))*B.w[i];
        pts.push([B.P[i][0]+B.u[i][0]*d,B.P[i][1]+B.u[i][1]*d])}
      B.el.setAttribute('d',smooth(pts))}
    // knees give a little as the body settles on them
    if(L.limbs.length&&soft){const flex=fade*(breath*1.4+Math.max(0,-L.j)*6+Math.sin(t*TAU/L.sw)*.5);
      L.limbs.forEach(m=>{const [hx,hy,ax,ay,b0,ft]=m.g,dx=ax-hx,dy=ay-hy,l=m.len||1,nx=dy/l,ny=-dx/l,bend=b0+flex*(l/30)*1.2,kx=(hx+ax)/2+nx*bend,ky=(hy+ay)/2+ny*bend;
        m.el.setAttribute('d',`M${P2(hx,hy)}Q${P2(kx,ky)} ${P2(ax,ay)}l${r1(ft)} 0`)})}
    if(ts>L.nextFid&&fade>=1)lifeFidget(L,ts)}}
  requestAnimationFrame(lifeFrame)}
function startLife(){if(typeof document==='undefined'||root.__critLife)return;root.__critLife=1;
  try{if(matchMedia('(prefers-reduced-motion: reduce)').matches)return}catch(e){}
  const scan=()=>{document.querySelectorAll('.idle svg, svg.alive').forEach(sv=>{if(!LIFE.has(sv)&&sv.querySelector('.bob'))lifeAdd(sv)});
    for(const [sv,L] of LIFE){const r=sv.getBoundingClientRect();L.vis=r.width>0&&r.bottom>-40&&r.top<innerHeight+40&&r.right>-40&&r.left<innerWidth+40}};
  root.__critScan=scan;scan();setInterval(scan,400);requestAnimationFrame(lifeFrame)}
if(typeof document!=='undefined'){const go=()=>{startBlinking();startLife()};if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',go);else go()}
// call after putting a new critter on the page so it comes alive immediately
function wake(){if(root.__critScan)root.__critScan()}
root.CRITTERS={ACC,ACCS,wake,NAMES,MOUTH,MOUTHS,EYES,GOOGLY,ARMS,SHAPEP,BODIES,SHAPES,critter,PAL,rng,critterName};
})(typeof window!=='undefined'?window:globalThis);
