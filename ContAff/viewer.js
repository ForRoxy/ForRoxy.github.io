'use strict';
const $=s=>document.querySelector(s), canvas=$('#cloud'), ctx=canvas.getContext('2d'), yaw=$('#yaw');
const faces=[],tau=2*Math.PI,columns=116;
function point(t,a,inner){
 const rad=(.45+.73*Math.sin(t*1.37))*(1+.018*Math.cos(23*a))-(inner?.045:0);
 return [rad*Math.cos(a),-.57+1.06*t+(inner?.025:0),rad*Math.sin(a)];
}
for(const inner of [false,true]){
 const rows=inner?24:46;
 for(let j=0;j<rows;j++)for(let i=0;i<columns;i++){
  const a=tau*i/columns,b=tau*(i+1)/columns;
  const t=j/rows,u=(j+1)/rows,mid=(a+b)/2,m=(t+u)/2;
  const ring=[point(t,a,inner),point(t,b,inner),point(u,b,inner),point(u,a,inner)];
  const v=point(m,mid,inner); const signedAngle=c=>Math.atan2(Math.sin(mid-c),Math.cos(mid-c));
  const hot=c=>Math.exp(-((signedAngle(c)/.47)**2+((m-.8)/.3)**2));
  const light=(.5+.5*Math.cos(mid-2.2))*(inner?.47:1);
  faces.push({ring,v,light,rim:j===rows-1,skin:inner?0:1,ha:hot(2.50),hb:hot(.66),grit:.5+.5*Math.sin(i*74.13+j*31.97)});
 }}
let mode='pair', frame=0, drag;
function mix(a,b,t){return a.map((v,i)=>Math.round(v+(b[i]-v)*t))}
function color(a){return 'rgb('+a.join(',')+')'}
function draw(){
 frame=0;if(!ctx)return;
 const W=canvas.clientWidth,H=canvas.clientHeight;if(!W||!H)return;
 const ratio=Math.min(window.devicePixelRatio||1,2),pw=Math.round(W*ratio),ph=Math.round(H*ratio);
 if(canvas.width!==pw||canvas.height!==ph){canvas.width=pw;canvas.height=ph;}ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,W,H);
 const pair=mode==='pair',scale=Math.min(H*.53,W*(pair?.153:.29)),rot=+yaw.value*Math.PI/180,cs=Math.cos(rot),sn=Math.sin(rot);
 const project=p=>{const x=p[0]*cs-p[2]*sn,z=p[0]*sn+p[2]*cs;return [x,-.91*p[1]-.42*z,-z+.43*p[1]];};
 // View looks down from +y and toward +z; far rim is higher on screen.
 const pr=p=>project([p[0],p[1],-p[2]]);
 const ordered=faces.map(f=>({f,p:pr(f.v),ring:f.ring.map(pr)})).sort((a,b)=>a.p[2]-b.p[2]);
 const cy=H*.49;
 function bowl(cx,side){
  ctx.save();ctx.translate(cx,cy);
  ctx.strokeStyle='rgba(21,34,56,.22)';ctx.lineWidth=.7;
  for(const n of [1.13,1.34]){ctx.beginPath();ctx.ellipse(0,scale*.56,scale*n,scale*n*.22,0,0,tau);ctx.stroke();}
  for(let i=0;i<48;i++){const a=i*tau/48,r=1.34,len=i%4?.019:.048;ctx.beginPath();ctx.moveTo(scale*r*Math.cos(a),scale*(.56+.22*r*Math.sin(a)));ctx.lineTo(scale*(r+len)*Math.cos(a),scale*(.56+.22*(r+len)*Math.sin(a)));ctx.stroke();}
  const halo=ctx.createRadialGradient(0,0,1,0,0,scale*1.5);halo.addColorStop(0,'rgba(47,104,255,.20)');halo.addColorStop(1,'rgba(47,104,255,0)');ctx.fillStyle=halo;ctx.fillRect(-scale*1.6,-scale*1.2,scale*3.2,scale*2.4);
  for(const {f,p,ring} of ordered){
   const q=side==='a'?f.ha:side==='b'?f.hb:Math.abs(f.ha-f.hb), hi=side==='delta'&&f.hb>f.ha?[141,124,255]:[255,107,74];
   const shade=f.light*.68+.08*f.grit,base=mix([21,34,56],[154,168,186],shade),paint=mix(base,hi,Math.min(1,1.4*q));
   ctx.fillStyle=color(paint);ctx.beginPath();ring.forEach(([x,y],i)=>{if(i)ctx.lineTo(x*scale,y*scale);else ctx.moveTo(x*scale,y*scale)});ctx.closePath();ctx.fill();
   const bright=mix(mix([99,114,135],[238,247,250],.37+.53*f.light),hi,Math.min(1,q*1.5));
   ctx.fillStyle=color(bright);ctx.beginPath();ctx.arc(p[0]*scale,p[1]*scale,Math.max(.44,scale*(f.rim?.009:.0053)*(1+.25*f.grit)),0,tau);ctx.fill();
  }ctx.restore();
 }
 if(pair){ctx.strokeStyle='rgba(21,34,56,.12)';ctx.setLineDash([2,6]);ctx.beginPath();ctx.moveTo(W/2,H*.12);ctx.lineTo(W/2,H*.90);ctx.stroke();ctx.setLineDash([]);bowl(W*.25,'a');bowl(W*.75,'b');}else{bowl(W*.5,'delta');}
}
function queue(){if(!frame)frame=requestAnimationFrame(draw)}
yaw.addEventListener('input',queue);$('#reset').addEventListener('click',()=>{yaw.value=0;queue()});
canvas.addEventListener('pointerdown',e=>{drag=[e.clientX,+yaw.value];canvas.setPointerCapture(e.pointerId)});
canvas.addEventListener('pointermove',e=>{if(!drag)return;yaw.value=Math.max(-95,Math.min(95,drag[1]+(e.clientX-drag[0])*.42));queue()});
for(const ev of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(ev,()=>{drag=null});
document.querySelectorAll('[data-state]').forEach(b=>b.addEventListener('click',()=>{mode=b.dataset.state;document.querySelectorAll('[data-state]').forEach(n=>n.setAttribute('aria-pressed',String(n===b)));const pair=mode==='pair';$('.state-labels').replaceChildren(...(pair?['A  /  Left rim','B  /  Right rim']:['A − B  /  Signed contact change']).map(t=>{const s=document.createElement('span');s.textContent=t;return s}));const desc=pair?'The geometry stays fixed. The highlighted contact moves.':'A − B: orange marks stronger contact in A; violet marks stronger contact in B.';$('#description').textContent=desc;canvas.setAttribute('aria-label',desc);queue()}));
new ResizeObserver(queue).observe(canvas);queue();
$('#code').addEventListener('click',()=>$('#release').showModal());
const box=$('#lightbox'),vp=$('#viewport'),z=$('#zoom'),focus=$('#panel-focus'),image=$('#detail');
function zoom(on,center){
 vp.classList.toggle('zoomed',on);z.setAttribute('aria-pressed',String(on));z.textContent=on?'Fit to screen':'Zoom in';
 if(!on)focus.value='all';
 const move=()=>vp.scrollTo(on?Math.max(0,image.clientWidth*(center??0)-vp.clientWidth/2):0,on&&center!=null?Math.max(0,(image.clientHeight-vp.clientHeight)/2):0);
 move();requestAnimationFrame(move);
}
document.querySelectorAll('[data-img]').forEach(b=>b.addEventListener('click',()=>{const im=b.closest('figure').querySelector('img');image.src=im.currentSrc||im.src;image.alt=im.alt;$('#fig-title').textContent='ContAff-Bind pipeline';box.showModal();zoom(false)}));
z.addEventListener('click',()=>zoom(!vp.classList.contains('zoomed')));
focus.addEventListener('change',()=>zoom(focus.value!=='all',({ground:.18,route:.50,bind:.82})[focus.value]));
const links=Array.from(document.querySelectorAll('.toc a'));
function currentSection(){let active=links[0];for(const link of links){const target=document.getElementById(link.hash.slice(1));if(target&&target.getBoundingClientRect().top<=110)active=link}
 links.forEach(link=>{if(link===active)link.setAttribute('aria-current','location');else link.removeAttribute('aria-current')})}
let queued=false;window.addEventListener('scroll',()=>{if(!queued){queued=true;requestAnimationFrame(()=>{queued=false;currentSection()})}},{passive:true});currentSection();

