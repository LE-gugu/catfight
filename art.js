(()=>{
const {canvas,pencil,face}=Sprites;
const ink='#211730',ivory='#fff7df',gold='#ffd763',blood='#ff606b';
function vs(){
 const c=canvas(74,43),{box,poly,line,edge,finish}=pencil(c);
 const v=['11111000001111','11111000001111','01111000011110','01111000011110','00111100111100','00111100111100','00011111111000','00011111111000','00001111110000','00001111110000','00000111100000'];
 const s=['001111111110','011111111111','111100000111','111100000000','011111111100','001111111110','000000011111','111000001111','111100001111','111111111110','011111111100'];
 function lettering(yOff,sh){
  [v,s].forEach((grid,i)=>grid.forEach((str,y)=>[...str].forEach((pixel,x)=>{
    if(pixel==='0')return;
    let col=sh?'#b93839':y<1?'#fffbe1':y<4?'#ffef8b':y<6?'#ffcf4a':y<9?'#ffa42c':'#fa6329';
    box(col,(i?37:9)+x*2-Math.floor(y/2),8+y*2+yOff,2,2);
  })))
 }
 lettering(4,true);lettering(0,false);edge(2,ink);edge(1,'#fff2ba');edge(1,ink);
 // Small sparks.
 function glint(x,y){box('#fff4ae',x,y-3,1,7);box('#fff4ae',x-2,y,5,1);box(ivory,x-1,y-1,3,3)}
 glint(4,7);glint(65,33);box(ivory,70,27,2,2);box(ivory,5,26,2,2);glint(46,3);
 finish();return c
}
function icon(i) {
 let c=canvas(48,40),{poly,box,line,dot,edge,finish}=pencil(c);
 if(i===0||i===2){
   if(i===0){
     poly('#ff6344',6,30,2,19,9,21,5,8,14,13,15,3,22,9,28,1,30,11,43,4,40,18,46,15,43,28,34,33);
     poly(gold,7,29,6,23,10,25,9,15,14,18,17,11,24,15,28,7,32,18,39,12,37,24,44,21,39,30);
   }else{
     box('#87e8ff',34,2,8,3);box('#87e8ff',32,4,3,4);box('#87e8ff',41,4,3,6);
     box('#87e8ff',38,9,5,3);box('#87e8ff',36,11,4,3);box('#87e8ff',36,16,4,3);
   }
   edge(1);finish();let ctx=c.getContext('2d');ctx.imageSmoothingEnabled=false;
   ctx.translate(i===0?24:20,i===0?23:23);
   if(i===2)ctx.rotate(.16);
   ctx.drawImage(i===2?Sprites.tiltFace(0):face(0),-19,-16,38,32);
   return c;
 }
 if(i===1){
   const img=canvas(116,86);Sprites.draw(img,0,1,0);
   let ctx=c.getContext('2d');ctx.imageSmoothingEnabled=false;
   ctx.drawImage(img,0,3,48,36);
   ctx.fillStyle='#ffcc59';ctx.fillRect(14,5,3,4);ctx.fillRect(18,2,3,5);ctx.fillRect(23,3,3,4);
   return c;
 }
 if(i===3){
   poly('#fff4dc',2,18,14,9,18,13,28,4,27,12,41,8,34,17,46,21,33,25,40,34,26,30,24,37,15,31,6,34,10,26,2,26,8,22);
   poly(blood,8,18,17,14,20,17,25,10,24,17,34,13,30,20,39,22,29,23,34,29,24,26,22,33,17,28,10,31,13,24);
   poly('#83294b',12,18,18,19,22,17,30,17,28,26,22,30,17,29,14,25);
   poly(ivory,12,17,18,18,15,24);poly(ivory,24,17,30,16,27,23);
   dot('#ff9392',21,27,4,2);
   box('#ffd55b',6,8,3,3);box(gold,39,27,4,4);
 } else if(i===4){
   for(let j=0;j<7;j++){
     const h=[4,8,13,6,16,10,5][j],x=4+j*6;
     box('#b456db',x,20-h,4,2*h);box('#ed9eff',x,19-h,4,2*h-2);box('#fff2fc',x,19-h,4,3);
   }
 }else{
   function chat(x,y,main,shade){
    box(shade,x+3,y,21,17);box(shade,x,y+3,27,11);box(shade,x+5,y+16,5,4);box(shade,x+4,y+19,3,2);
    box(main,x+3,y,21,14);box(main,x,y+3,27,9);box(ivory,x+3,y+1,19,2);
    for(let j=0;j<3;j++)box(ink,x+6+j*6,y+6,3,4);
   }
   chat(17,3,'#769eff','#445dbb');edge(1);chat(4,15,'#6ff5e8','#279ab3');
 }
 edge(1);finish();return c;
}
window.Art={vs,icon};
})();
