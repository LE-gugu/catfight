// Tiny scanline rasterizer. All animation is composed on the sprite's own pixel grid.
(()=>{
const R=Math.round, {sin,cos,PI}=Math;
const K='#20162d', INK='#34213b', WHITE='#fff6d9', PINK='#ff8086', blush='#ff9c89', H='#fffde9';
const tabby={base:'#ff9a38',mid:'#f57729',shade:'#d25425',low:'#a13c28',stripe:'#bd4622',gold:'#ffcd63',rim:'#fff09c',eye:'#ce5a1e',belly:'#ffdcab',under:'#dc8b66',ear:'#e9625c',paw:'#fff5da'};
const soot={base:'#424269',mid:'#343353',shade:'#2c294b',low:'#221e39',stripe:'#262341',gold:'#626594',rim:'#a099c3',eye:'#3a8daa',belly:'#cebdd6',under:'#8b759e',ear:'#c95c80',paw:'#fff5e6'};
function pencil(c) {
 const w=c.width,h=c.height,ctx=c.getContext('2d'),buf=ctx.createImageData(w,h), a=new Uint32Array(buf.data.buffer),lut={};
 const color=s=>s?(lut[s]??(lut[s]=parseInt('ff'+s.slice(5)+s.slice(3,5)+s.slice(1,3),16))):0;
 function box(s,x,y,b=1,d=1){
   x=R(x); y=R(y);let col=color(s);
   for(let i=Math.max(0,y);i<Math.min(y+d,h);i++)a.fill(col,i*w+Math.max(0,x),i*w+Math.max(0,Math.min(w,x+b)));
 }
 function dot(s,x,y,rx=1,ry=rx){
   for(let j=Math.ceil(y-ry);j<=y+ry;j++){
     const t=rx*Math.sqrt(Math.max(0,1-((j-y)/ry)**2));
     box(s,Math.ceil(x-t),j,Math.floor(x+t)-Math.ceil(x-t)+1);
   }
 }
 function poly(s,...v){
   const pts=[];
   let ymin=h,ymax=0;
   for(let i=0;i<v.length;i+=2){pts.push([v[i],v[i+1]]);ymin=Math.min(ymin,v[i+1]);ymax=Math.max(ymax,v[i+1]);}
   for(let j=Math.floor(ymin);j<ymax;j++){
     let xs=[];const y=j+0.5;
     for(let i=0;i<pts.length;i++){
       const [x1,y1]=pts[i],[x2,y2]=pts[(i+1)%pts.length];
       if((y1<=y&&y2>y)||(y1>y&&y2<=y))xs.push(R(x1+(x2-x1)*(y-y1)/(y2-y1)));
     }
     xs.sort((a,b)=>a-b);
     for(let k=0;k<xs.length-1;k+=2)box(s,xs[k],j,xs[k+1]-xs[k]);
   }
 }
 function line(s,b,...v){
  for(let k=2;k<v.length;k+=2){
   let x=v[k-2],y=v[k-1],dx=v[k]-x,dy=v[k+1]-y, n=Math.max(Math.abs(dx),Math.abs(dy),1);
   for(let j=0;j<=n;j++)box(s,x+dx*j/n,y+dy*j/n,b,b);
  }
 }
 function edge(b=2,ink=K){
   let src=a.slice(),col=color(ink);
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){
     if(!src[y*w+x])continue;
     for(let j=-b;j<=b;j++)for(let i=-b;i<=b;i++){
       if(i*i+j*j>b*b+1||x+i<0||x+i>=w||y+j<0||y+j>=h)continue;
       if(!src[(y+j)*w+x+i])a[(y+j)*w+x+i]=col;
     }
   }
 }
 const finish=()=>ctx.putImageData(buf,0,0);
 return {box,dot,poly,line,edge,finish}
}
function canvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c}
const heads=new Map();
function face(side,blink=false,voice=-1,fluff=true,ear=0,mood=0) {
 const key=[side,blink,voice,fluff,ear,mood].join(',');
 if(heads.has(key))return heads.get(key);
 const c=canvas(60,50),{box,dot,poly,line,edge,finish}=pencil(c),p=side?soot:tabby;
 let {base,mid,shade,low,stripe,gold,rim,eye,belly,under}=p;
 // Far ear, crown, near ear.
 const fold=ear===1||voice===0||mood<0;
 let tip=fold?51:48, up=fold?10:5;
 poly(base,30,14, tip-2,up,tip,up,tip+1,up+4,48,24,39,21);
 poly(gold,32,14,tip-2,up,tip,up,tip,up+3,40,16);
 poly(p.ear,38,15,tip-1,up+3,46,22);
 poly(PINK,40,15,tip-2,up+4,46,17);
 const ex=fold?3:9,ey=fold?9:4;
 poly(base,11,25,ex,ey+4,ex,ey,ex+3,ey,24,12,32,11,41,13,46,17,49,22,50,29,53,33,51,38,44,42,35,44,22,43,14,41,8,36,8,29);
 poly(mid,ex+1,ey+2,14,12,20,16,15,22,12,26,10,30,9,21);
 poly(gold,ex,ey,ex+3,ey,24,12,32,11,41,13,45,17,36,15,28,16,23,15,19,15,17,12,ex+1,ey+3,10,20);
 poly(rim,ex,ey,ex+3,ey,22,11,17,10,ex,ey+2);
 poly(rim,23,12,32,11,41,13,41,14,33,13,24,14);
 poly(low,ex+3,ey+4,19,16,15,19,12,24);
 poly(p.ear,ex+4,ey+5,18,16,15,18,12,21);
 poly(PINK,ex+4,ey+5,18,16,14,17);
 if(fluff){
   poly(mid,14,22,6,24,10,27,4,29,9,32,5,36,13,37,11,40,20,40,23,33,21,26);
   poly(gold,14,22,6,24,10,26,14,25);
   poly(base,14,24,6,29,12,30,8,33,16,36,23,30);
   poly(base,47,23,52,26,50,29,54,32,48,33);
 }
 poly(shade,10,33,14,36,12,39,23,40,28,42,43,42,35,44,22,43,14,41,8,36);
 poly(stripe,13,23,21,25,17,27,12,26);
 poly(stripe,11,29,19,29,15,32,11,31);
 // Tabby markings, half blaze, cheek ruffs
 poly(stripe,23,14,27,14,30,21,26,19);
 poly(stripe,31,13,36,13,35,20,33,19);
 poly(stripe,39,14,42,15,39,20,38,18);
 poly(belly,11,36,20,33,30,34,37,28,44,32,50,32,52,35,48,40,40,43,28,44,20,42,14,39,18,39);
 poly(p.paw,16,36,23,33,30,33,35,29,37,side?22:27,41,31,47,32,50,33,52,36,48,39,41,42,30,42,22,40,24,39);
 box(H,33,31,4,2);
 // Eyes look towards the opposing cat.
 if(mood>0){
   line(K,2,22,29,25,25,29,25,32,28);
   line(K,2,41,28,44,25,46,25,48,28);
 } else if(blink||mood<0){
   line(K,2,22,25,26,27,31,28);line(K,2,41,28,46,25);
 } else {
   poly(K,20,20,34,25,34,30,31,32,25,32,22,30);
   poly(WHITE,23,24,32,26,32,30,26,30,24,29);
   box(eye,27,25,5,5);box(side?'#73e6ed':'#ffb332',27,28,4,2);
   box(K,29,25,3,5);box(H,28,25,2,2);
   poly(K,40,25,48,20,48,28,46,31,41,31);
   poly(WHITE,41,26,47,23,46,29,42,29);
   box(eye,44,25,3,4);box(K,45,24,2,4);box(H,44,25);
   line(K,2,20,20,23,21,31,24,33,24);
   line(K,2,40,25,47,20);
   if(!side)line(gold,1,21,18,31,22);
 }
 box(blush,19,32,5,2);box(blush,47,31,3,2);
 box(under,25,34,1,1);box(under,28,33);box(under,27,35);
 // Whiskers
 
 
 if(voice>=0||mood>0){
   if(voice===1){
     dot(K,38,38,5.5,6.5);dot('#893354',38,38,3.5,4.5);dot('#ff8279',38,41,3,1.5);
   } else if(voice===0){
     poly(K,30,34,37,32,46,34,44,41,40,44,36,44,32,41);
     poly('#90354f',32,36,44,36,42,41,38,43,35,41);
     dot('#ff8785',38,41,3,1.3);
     poly(WHITE,32,35,35,35,34,39);poly(WHITE,41,35,44,35,42,39);
   } else {
     dot(K,38,37,4,4);dot('#eb656f',38,38,2,2);
   }
 }else {
   line(K,1,31,37,33,38,35,38,38,35,41,38,43,38,45,37);
   box(K,37,34,2,2);
   box(K,32,37,3,1);box(K,41,37,3,1);
 }
 poly(K,35,32,41,32,39,35,37,35);box('#ef7980',36,32,4,1);
 // One-pixel whiskers extend beyond the chunky silhouette.
 const arr=c.getContext('2d');edge(2);finish();
 // Keep the whiskers fine at the very edges
 arr.fillStyle=K;
 arr.fillRect(0,32,10,1);arr.fillRect(9,33,7,1);arr.fillRect(2,38,5,1);arr.fillRect(6,37,5,1);arr.fillRect(10,36,6,1);
 arr.fillRect(54,32,6,1);arr.fillRect(49,33,6,1);arr.fillRect(54,38,5,1);arr.fillRect(50,37,5,1);
 heads.set(key,c);return c
}
function body(c,side,pose,t,breath,action){
 let p=side?soot:tabby,{base,mid,shade,low,stripe,gold,rim,belly,under}=p;
 const {box,dot,poly,line,edge,finish}=pencil(c);
 const arch=pose===1, puff=pose===0, tilt=pose===2;
 const lift=arch?10:0;
 // Jointed tail in perspective, with rings following the bend.
 const angle=sin(t*2.7+side)*.8, s=angle*(arch?3:5),endX=R(23+s),endY=R((tilt?27:14)+sin(t*3.5)*2+(arch?-3:0));
 const joints=[[34,49],[22,49],[15,43],[15,31],[15,23],[15+s*.7,endY+4],[endX-5,endY],[endX+1,endY+1]];
 let path=[];
 for(let i=0;i<joints.length-1;i++) {
   const a=joints[Math.max(0,i-1)],b=joints[i],d=joints[i+1],e=joints[Math.min(joints.length-1,i+2)];
   for(let j=0;j<5;j++){
     let u=j/5;
     const [x,y]=[0,1].map(k=>R(.5*(2*b[k]+(d[k]-a[k])*u+(2*a[k]-5*b[k]+4*d[k]-e[k])*u*u+(3*b[k]-a[k]-3*d[k]+e[k])*u*u*u)));
     path.push([x,y]);
   }
 }
 for(let k=0;k<2;k++)for(let j=0;j<path.length;j++){
   const [x,y]=path[j];let rad=puff?6:4;
   const col=j>29?p.paw:(j>24||j>15&&j<19||j>8&&j<12)?stripe:base;
   if(!k)dot(j>29?belly:low,x,y,rad);else dot(j>29?WHITE:col,x,y-1,rad-1);
   if(k&&puff&&(j===13||j===19||j===24))poly(col,x-3,y-3,x-9,y-5,x-6,y+2,x-3,y+4);
 }
 for(let j=10;j<32;j++){const [x,y]=path[j]; if(j>28)box(j>29?H:gold,x-1,y-(puff?6:4),2,2);else if(j<22)box(gold,x-(puff?5:3),y-1,2,2)}
 // Far paws and legs
 function paw(x,y,near){
   dot(near?belly:under,x,y,7,3);box(near?belly:under,x-7,y,14,4);
   dot(near?p.paw:belly,x+1,y,6,3);box(near?p.paw:belly,x-5,y,12,2);
   box(near?under:low,x+2,y+1,1,3);box(near?under:low,x+5,y,1,3);
 }
 const far=arch?87:tilt?82:85, back=arch?38:43;
 poly(low,33,45,56,49,back+4,66,back+4,74,back-6,74,back-6,64,31,58);
 paw(back,72,false);
 poly(low,66,45,82,46,far+3,72,far-6,72,far-13,57);
 paw(far,72,false);
 line(K,2,back-7,70,back-5,68,back+4,68);
 line(K,2,far-7,70,far-5,68,far+4,68);
 // Back silhouette
 const h=(tilt?35:30)-lift-breath;
 poly(base,25,59,23,48,26,h+9,34,h+2,46,h,57,h,68,h+3,80,h+11,85,52,79,61,68,64,54,63,39,62,28,62);
 poly(gold,24,49,26,h+9,34,h+2,46,h,57,h,68,h+3,76,h+10,60,h+5,44,h+4,34,h+7,29,h+12);
 poly(rim,26,h+13,26,h+9,34,h+2,46,h,57,h,68,h+3,46,h+2,34,h+4);
 if(puff){
   poly(base,23,48,20,h+6,27,h+8,25,h-1,34,h+3,34,h-6,43,h,45,h-9,53,h-2,58,h-8,63,h-1,69,h-6,68,h+10,34,h+12);
   poly(gold,22,h+8,29,h+11,25,h-1,36,h+6,34,h-6,45,h+4,45,h-9,54,h+2,58,h-8,61,h+1,68,h-4,68,h+3,57,h+5,41,h+5,25,h+13);
   poly(rim,25,h-1,33,h+3,30,h+3);poly(rim,34,h-6,41,h-1,38,h);
   poly(rim,45,h-9,52,h-3,48,h-3);poly(rim,58,h-8,60,h-2,57,h-3);
 }
 // Flank marks and belly
 poly(mid,25,48,30,44,35,53,54,56,64,51,74,50,74,63,53,63,31,61,25,57);
 poly(stripe,32,h+8,37,h+5,41,h+12,40,h+18,37,h+13);
 poly(stripe,43,h+4,49,h+3,52,h+10,50,h+17,47,h+11);
 poly(stripe,54,h+3,60,h+3,61,h+10,58,h+15);
 poly(belly,32,54,40,56,49,56,63,53,73,51,73,62,51,64,36,59);
 poly(under,36,58,56,61,63,58,67,63,51,64,44,63);
 if(arch){
   poly(null,38,62,48,55,54,54,64,56,67,64,54,64,38,63);
   poly(belly,36,57,45,52,52,51,60,52,65,56,66,60,57,56,49,56,39,61);
 }
 // Hind haunch, near leg and front paw.
 const bx=arch?21:26, fx=arch?69:tilt?72:66;
 dot(base,32,51,10,12);
 poly(base,23,46,35,51,40,58,bx+4,69,bx+4,74,bx-6,74,bx-5,65,23,59,22,54);
 poly(mid,23,55,28,59,35,60,bx+3,68,bx+4,73,bx-5,73,bx-4,65);
 poly(stripe,23,46,33,49,27,51,22,50);poly(stripe,22,53,30,54,26,57,23,56);
 line(shade,2,38,46,41,50,41,56,38,60,bx+4,66);
 line(INK,1,42,54,41,58,38,61,bx+4,67,bx+4,71);
 box(belly,bx-5,66,9,5);box(p.paw,bx-5,67,7,5);
 paw(bx,74,true);
 // Bib and shoulder
 poly(under,61,48,85,48,82,57,83,61,80,61,78,67,75,65,70,67,61,64);
 poly(p.paw,65,48,83,49,81,57,82,60,79,59,77,65,74,63,68,65);
 poly(base,57,49,67,45,72,52,fx+4,68,fx+4,73,fx-6,73,fx-7,64,56,55);
 poly(mid,57,50,62,53,65,60,fx+2,65,fx+3,71,fx-6,71,fx-7,64,56,55);
 poly(stripe,56,51,65,55,60,57,57,56);
 line(shade,1,56,54,fx-7,64,fx-6,70);
 line(INK,1,fx+4,61,fx+4,70);
 box(belly,fx-6,65,10,6);box(p.paw,fx-4,64,8,8);
 paw(fx,74,true);
 edge(2);finish();
}
const cache=new Map();
function draw(c,side,pose,tm,voice=-1,hurt=false,mood=0) {
 let ctx=c.getContext('2d');ctx.clearRect(0,0,c.width,c.height);ctx.imageSmoothingEnabled=false;
 const t=tm+(side?1.17:0);
 const breath=R(sin(t*3)), tilt=pose===2, arch=pose===1;
 let key=[side,pose,breath,R(sin(t*2.7+side)*6),R(sin(t*3.5)*2)].join(',');
 let torso=cache.get(key);
 if(!torso){torso=canvas(116,86);body(torso,side,pose,t,breath,voice);if(cache.size>100)cache.delete(cache.keys().next().value);cache.set(key,torso)}
 const talking=voice!==-1;
 let blink=(t%4.1>3.94||hurt)&&!talking;
 const hd=face(side,blink,voice,pose===0,t%5.21>5.0?1:0,mood);
 ctx.save();
 if(side){ctx.translate(116,0);ctx.scale(-1,1)}
 let x=80+(arch?1:0)+(talking?3:0)-(hurt?3:0),y=(arch?41:tilt?40:36)-breath+(hurt?-2:0)-(talking?2:0);
 ctx.drawImage(torso,0,0);
 ctx.translate(x,y);ctx.rotate(tilt?-.38+sin(t*2)*.06:talking?-.075:arch?.13:0);
 ctx.drawImage(hd,-30,-24);
 ctx.restore();
}
window.Sprites={draw,face,pencil,canvas};
})();
