import {writeFile} from 'node:fs/promises'
import {lifts,portals} from '../src/world.js'
const ink='#d6eef7',sub='#91bfce',bg='#071e30',gold='#f8be68',mint='#64e5cf',pathColor='#235875'
const rect=(x,y,w,h,c='none',s='none',r=0)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}" stroke="${s}" rx="${r}"/>`
const line=(d,s=sub,w=1,c='none')=>`<path d="${d}" stroke="${s}" stroke-width="${w}" fill="${c}"/>`
const circle=(x,y,r,c,s='none')=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="${s}"/>`
const text=(x,y,t,size=16,c=ink,anchor='middle')=>`<text x="${x}" y="${y}" text-anchor="${anchor}" font-size="${size}" fill="${c}" font-family="Segoe UI, sans-serif" font-weight="600">${t}</text>`
const group=(transform,inner)=>`<g transform="${transform}">${inner}</g>`
const defs=`<defs><pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse">${line('M20 0H0V20','#18384b',.7)}</pattern><pattern id="hatch" width="8" height="8" patternUnits="userSpaceOnUse">${line('M0 8L8 0','#25465a')}</pattern></defs>`
const svg=(w,h,body)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${defs}${rect(0,0,w,h,bg)}${rect(0,0,w,h,'url(#grid)')}${body}</svg>`
const route=(d,w=40)=>line(d,'#95c2d1',w+3)+line(d,pathColor,w)
function plan(id){
 const main=id==='main',roof=id==='roof'
 let a=''
 if(main){
   a+=line('M0 -445C-148 -420 -215 -192 -215 56S-135 426 0 435C118 424 184 304 184 56S138 -422 0 -445Z','#49778a',1.5,'url(#hatch)')
   a+=route('M0 -330V350 M-130 -70V-100H110V-83 M-130 190V220H110V203 M40 0H70',29)
   a+=line('M-54 -270V-380 Q0 -470 54 -380V-270Z',sub,2,'#254461')
   a+=line('M-44 -368 Q0 -419 44 -368M-42 -360H42',sub,4)+circle(0,-365,8,bg,gold)
   a+=rect(-50,-220,100,100,'#503f32',sub)+rect(-50,320,100,100,'#174b57',sub)
   for(const s of [-1,1])for(let i=0;i<4;i++){
     a+=rect(s*39-6,-213+22*i,12,17,'#825a3a',gold)
     a+=rect(s*39-6,327+22*i,12,17,'#22687a',mint)
   }
   a+=rect(-198,-70,136,260,'#392f31',sub,5)+rect(-158,-70,56,260,pathColor)
   for(let j=0;j<6;j++)for(const x of [-178,-82]){
     a+=rect(x-13,-55+j*39,26,32,'#493937','#9a7856',4)+circle(x,-39+j*39,8,bg,'#d59d60')
   }
   a+=rect(65,-83,100,286,'#462e40',sub,4)+rect(72,-83,68,286,pathColor)
   for(let j=0;j<11;j++)a+=rect(144,-76+j*25,15,20,'#85424b',sub,5)+circle(139,-66+j*25,3,gold)
   a+=rect(-60,-60,120,120,'#34365f',sub,5)+circle(0,0,48,pathColor,ink)+circle(0,0,32,'#2d2345','#bf9af9')+circle(0,0,26,'none','#9374da')
   a+=text(0,5,'HALL',14)+text(0,-321,'BRIDGE',18)+text(0,-165,'RADIO',15)+text(0,376,'LAB',18)
   a+=group('translate(-124 60) rotate(-90)',text(0,0,'ENGINE ROOM',19))+group('translate(114 60) rotate(-90)',text(0,0,'OBSERVATION LOUNGE',17))
   a+=text(0,-95,'FWD',13)+text(0,225,'AFT',13)+text(0,259,'START',14,gold)+line('M-6 245L0 235L6 245Z',gold,1,gold)
   a+=text(-106,-144,'PORT',14,sub)+text(105,-144,'STBD',14,sub)
   for(const g of portals)a+=group(`translate(${10*g.x} ${10*g.z}) rotate(${-g.angle*180/Math.PI})`,rect(-14,-2.5,28,5,gold))
 }else{
   if(roof)for(let z=-200;z<=320;z+=20)a+=line(`M-126 ${z}q126 -26 252 0`,'#305165',1)
   a+=rect(-80,-120,160,360,pathColor,ink)
   for(const y of [-80,80])a+=rect(-40,y,80,120,'url(#hatch)',ink)
   if(roof){
     for(const y of [-200,240])a+=rect(-40,y,80,80,pathColor,ink)+rect(-39,y<0?-122:238,78,4,pathColor)
     a+=text(0,-163,'BOW',12)+text(0,-146,'LOOKOUT',12)+text(0,274,'AFT',12)+text(0,291,'LOOKOUT',12)
     for(const x of [-79,79])for(const z of [-119,60,239])a+=circle(x,z,3.4,'#ff7865')
     for(const y of [-20,140])a+=line('M-39 '+(y-48)+'l78 96m0 -96l-78 96','#517485')+circle(0,y,11,bg,sub)+circle(0,y,3,'#ff7865')
     a+=text(0,64,'CROWN',12)
     for(const x of [-60,60])a+=group(`translate(${x+4} 60) rotate(-90)`,text(0,0,x<0?'PORT WALK':'STARBOARD WALK',11))
   }else{
     for(const y of [-20,140]){
       a+=rect(-40,y-40,80,80,'#184b50',ink)+rect(-15,y-61,30,122,'#184b50')+rect(-41,y-15,82,30,'#184b50')
       for(const x of [-27,27])for(const s of [-1,1])a+=circle(x,y+27*s,8,'#493933',gold)+circle(x,y+27*s,5,'none',gold)
       a+=text(0,y-2,y<0?'PUMP':'BALLAST',10)+text(0,y+11,y<0?'ROOM':'CONTROL',10)
     }
     a+=text(0,64,'CROSS LINK',11)+text(0,-96,'FORWARD',11)+text(0,224,'AFT',11)
   }
 }
 for(const {x,z,to} of lifts)if(main||to===id){
   const c=to==='roof'?gold:mint,r=main?14:11
   a+=circle(x*10,z*10,r,c,bg)+text(x*10,z*10+4.5,to==='roof'?'R':'L',r+1,bg)
 }
 return a
}
let sheet=text(52,60,'HIMMELSTURZ',38,ink,'start')+text(52,92,'GENERAL ARRANGEMENT    /    PASSENGER AIRSHIP    •    1947',17,sub,'start')+text(1546,63,'03   /   DECK PLANS',23,gold,'end')+text(1546,92,'BOW ↑     •     PORT LEFT     •     STARBOARD RIGHT',15,sub,'end')
for(const [i,id] of ['lower','main','roof'].entries()){
 const scale=[2.16,1,1.54][i],x=280+i*520,cy=[476,607,515][i],drawing=plan(id)
 const title=['01   MACHINERY','02   MAIN DECK','03   OPEN ROOF'][i]
 sheet+=rect(x-243,122,486,961,'#061d2c55','#4e768b',5)+text(x,164,title,23)
 sheet+=group(`translate(${x} ${cy+16}) scale(${scale})`,drawing)
 const factor=id==='main'?1:id==='lower'?2.1:1.5
 const offset=470-(id==='main'?0:60*factor)
 await writeFile('public/'+(id==='main'?'deck':id)+'-plan.svg',svg(460,920,group(`translate(230 ${offset}) scale(${factor})`,drawing)))
}
sheet+=text(260,1126,'R    Roof lift',20,gold)+text(582,1126,'L    Lower lift',20,mint)+text(951,1126,'━    Paid door',20,gold)+text(1340,1126,'E    Operate lift',20)
sheet+=rect(37,1162,1526,214,'#0a263b','#50768a')+text(65,1200,'SIDE ELEVATION',18,ink,'start')+text(65,1226,'Bow to stern',16,sub,'start')
sheet+=line('M285 1280Q300 1190 735 1190H978Q1340 1190 1450 1270Q1340 1323 1050 1323H601Q344 1323 285 1280Z',sub,2,'url(#hatch)')
sheet+=line('M731 1323L765 1357H1059L1093 1323',sub,2,'url(#hatch)')
for(const [y,x,w,c,name] of [[1190,703,421,gold,'Roof   +19 m'],[1310,518,688,ink,'Main   0 m'],[1348,765,294,mint,'Lower   −6 m']]){
 sheet+=rect(x,y-6,w,12,c)+text(1538,y+5,name,16,c,'end')
}
for(const x of [781,1043])sheet+=line(`M${x} 1190V1310`,gold,5)+line(`M${x} 1310V1348`,mint,5)
await writeFile('art/three-decks.svg',svg(1600,1400,sheet))
