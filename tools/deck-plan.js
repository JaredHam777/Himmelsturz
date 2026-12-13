import {writeFile} from 'node:fs/promises'
import {portals,stairs,heights} from '../src/world.js'
import {envelopeCenter,envelopeHalfGap,envelopePoint,envelopeRadiusX,envelopeRadiusY} from '../src/envelope.js'
const ink='#d6eef7',sub='#91bfce',bg='#071e30',gold='#f8be68',mint='#64e5cf',pathColor='#235875'
const rect=(x,y,w,h,c='none',s='none',r=0)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}" stroke="${s}" rx="${r}"/>`
const line=(d,s=sub,w=1,c='none')=>`<path d="${d}" stroke="${s}" stroke-width="${w}" fill="${c}"/>`
const circle=(x,y,r,c,s='none')=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="${s}"/>`
const text=(x,y,t,size=16,c=ink,anchor='middle')=>`<text x="${x}" y="${y}" text-anchor="${anchor}" font-size="${size}" fill="${c}" font-family="Segoe UI, sans-serif" font-weight="600">${t}</text>`
const group=(transform,inner)=>`<g transform="${transform}">${inner}</g>`
const defs=`<defs><pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse">${line('M20 0H0V20','#18384b',.7)}</pattern><pattern id="hatch" width="8" height="8" patternUnits="userSpaceOnUse">${line('M0 8L8 0','#25465a')}</pattern></defs>`
const svg=(w,h,body)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${defs}${rect(0,0,w,h,bg)}${rect(0,0,w,h,'url(#grid)')}${body}</svg>`
const route=(d,w=40)=>line(d,'#95c2d1',w+3)+line(d,pathColor,w)
function balloonOutline(side){
 const samples=Array.from({length:49},(_,i)=>(1-Math.cos(Math.PI*i/48))/2)
 const points=[
   ...samples.map(t=>envelopePoint(-Math.PI/2,t,side)),
   ...samples.reverse().map(t=>envelopePoint(Math.PI/2,t,side))
 ]
 return 'M'+points.map(({x,z})=>`${(10*x).toFixed(1)} ${(10*z).toFixed(1)}`).join('L')+'Z'
}
function plan(id){
 const main=id==='main',roof=id==='roof',gallery=id==='gallery'
 let a=''
 if(gallery){
   a+=route('M-96 -100H96V220H-96Z',30)
   a+=text(0,50,'UPPER GALLERY',14)+text(0,70,'+6.2 m',12,sub)
   a+=text(0,100,'E  /  Cargo elevator',11,gold)
 }else if(main){
   a+=line('M0 -445C-148 -420 -215 -192 -215 56S-135 426 0 435C118 424 184 304 184 56S138 -422 0 -445Z','#49778a',1.5,'url(#hatch)')
   a+=route('M0 -330V350 M-110 -83V-100H110V-83 M-110 203V220H110V203 M-70 0H70',29)
   a+=line('M-54 -270V-380 Q0 -470 54 -380V-270Z',sub,2,'#254461')
   a+=line('M-44 -368 Q0 -419 44 -368M-42 -360H42',sub,4)+circle(0,-365,8,bg,gold)
   a+=rect(-50,-220,100,100,'#503f32',sub)+rect(-50,320,100,100,'#174b57',sub)
   for(const s of [-1,1])for(let i=0;i<4;i++){
     a+=rect(s*39-6,-213+22*i,12,17,'#825a3a',gold)
     a+=rect(s*39-6,327+22*i,12,17,'#22687a',mint)
   }
   for(const side of [-1,1]){
     let salon=rect(65,-83,100,286,side<0?'#20414a':'#462e40',sub,4)+rect(72,-83,68,286,pathColor)
     for(let j=0;j<11;j++)salon+=rect(144,-76+j*25,15,20,side<0?'#2d6969':'#85424b',sub,5)+circle(139,-66+j*25,3,gold)
     a+=group(`scale(${side} 1)`,salon)
   }
   a+=rect(-60,-60,120,120,'#34365f',sub,5)+circle(0,0,48,pathColor,ink)+circle(0,0,32,'#2d2345','#bf9af9')+circle(0,0,26,'none','#9374da')
   a+=text(0,5,'HALL',14)+text(0,-321,'BRIDGE',18)+text(0,-165,'RADIO',15)+text(0,376,'LAB',18)
   a+=group('translate(-104 60) rotate(-90)',text(0,0,'PORT LOUNGE',17))+group('translate(114 60) rotate(-90)',text(0,0,'OBSERVATION LOUNGE',17))
   a+=text(0,-95,'FWD',13)+text(0,225,'AFT',13)+text(0,259,'START',14,gold)+line('M-6 245L0 235L6 245Z',gold,1,gold)

   for(const g of portals.filter(g=>g.id!=='engine'))a+=group(`translate(${10*g.x} ${10*g.z}) rotate(${-g.angle*180/Math.PI})`,rect(-14,-2.5,28,5,gold))
 }else{
   if(roof)for(const side of [-1,1]){
     a+=line(balloonOutline(side),'#436881',1.8,'url(#hatch)')
   }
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
       a+=text(0,y-2,y<0?'ENGINE':'BALLAST',10)+text(0,y+11,y<0?'ROOM':'CONTROL',10)
     }
     a+=text(0,64,'CROSS LINK',11)+text(0,-96,'FORWARD',11)+text(0,224,'AFT',11)
   }
 }
 if(!gallery&&!main&&!roof)for(const g of portals.filter(g=>g.id==='engine'))a+=group(`translate(${10*g.x} ${10*g.z}) rotate(${-g.angle*180/Math.PI})`,rect(-14,-2,28,4,gold))
 for(const s of [-1,1])for(const side of [-1,1]){
   if(roof||!main&&gallery!==(side<0))continue
   const flight=stairs.find(stair=>stair.dir===s&&Math.sign(stair.outer)===side)
   const color=side<0?gold:mint,start=flight.start*10,end=flight.end*10
   const x=Math.min(Math.abs(flight.outer),Math.abs(flight.inner))*10-12
   const run=end-start
   let stair=rect(x,start,54,run+26,bg,color)+rect(x+24,start,6,run,color)
   for(let i=1;i<flight.steps;i++){
     const d=start+run*i/flight.steps
     stair+=line(`M${x+1} ${d}h23m6 0h23`,color,.9)
   }
   const entrance=Math.abs(main?flight.outer:flight.inner)*10
   stair+=rect(entrance-12,15,24,start-15,pathColor,color)
   a+=group(`translate(0 ${60+160*s}) scale(${side} ${s})`,stair)
   a+=text(side*entrance,60+160*s+5,side<0?'G':'B',13,color)
 }
 if(roof||gallery)for(const y of [-135,255]){
   a+=rect(45,y-15,30,30,bg,gold)+text(60,y+4,'E',13,gold)+text(84,y+4,'LIFT',11,gold,'start')
 }
 if(roof||main){
   const x=roof?-74:-160
   a+=circle(x,72,6,'#ff725a')+line('M'+x+' 72h-41','#ff725a',2)+text(x-24,60,'ROPE',10,'#ffa08a')
 }
 return a
}
await writeFile('public/gallery-plan.svg',svg(460,920,group('translate(230 383) scale(1.45)',plan('gallery'))))
let sheet=text(52,60,'HIMMELSTURZ',38,ink,'start')+text(52,92,'GENERAL ARRANGEMENT    /    PASSENGER AIRSHIP    •    1947',17,sub,'start')+text(1546,63,'03   /   DECK PLANS',23,gold,'end')+text(1546,92,'BOW ↑     •     PORT LEFT     •     STARBOARD RIGHT',15,sub,'end')
for(const [i,id] of ['lower','main','roof'].entries()){
 const scale=[1.77,.92,.59][i],x=280+i*520,cy=[492,591,652][i],drawing=plan(id)
 const title=['01   MACHINERY','02   MAIN DECK','03   OPEN ROOF'][i]
 sheet+=rect(x-243,122,486,961,'#061d2c55','#4e768b',5)+text(x,164,title,23)
 sheet+=group(`translate(${x} ${cy+16}) scale(${scale})`,drawing)
 const factor=id==='main'?.96:id==='lower'?1.75:.69
 const offset=470-(id==='main'?0:60*factor)
 await writeFile('public/'+(id==='main'?'deck':id)+'-plan.svg',svg(460,920,group(`translate(230 ${offset}) scale(${factor})`,drawing)))
}
sheet+=text(260,1126,'G    Gallery stairs · 2 flights',20,gold)+text(582,1126,'B    Basement stairs',20,mint)+text(951,1126,'━    Paid door',20,gold)+text(1340,1126,'E    Rappel to port',20)
sheet+=rect(37,1162,1526,214,'#0a263b','#50768a')
sheet+=text(65,1200,'TRANSVERSE SECTION',18,ink,'start')+text(65,1226,'Looking toward the bow',16,sub,'start')
const sectionScale=6.8
for(const [side,label] of [[-1,'PORT CELL'],[1,'STARBOARD CELL']]){
 const x=642+side*envelopeCenter*sectionScale
 sheet+=`<ellipse cx="${x}" cy="1272" rx="${envelopeRadiusX*sectionScale}" ry="${envelopeRadiusY*sectionScale}" fill="url(#hatch)" stroke="${sub}" stroke-width="2"/>`
 sheet+=text(x,1277,label,15,sub)
}
sheet+=line('M400 1308L460 1340H824L884 1308',sub,3)
for(const [y,x,w,c,name] of [[1190,543,198,gold,'+'+heights.roof+' m'],[1327,500,284,ink,'0 m'],[1355,556,172,mint,'−6 m']]){
 sheet+=rect(x,y-3,w,6,c)+text(700,y-8,name,14,c,'end')
}
sheet+=line('M576 1327l42 -13.7 -21 -13.7H683V1190M674 1190V1300',gold,3)
sheet+=line('M716 1327l-25 14 25 14',mint,3)
sheet+=line('M646 1227L665 1203H974L990 1230',sub,1.1)+text(1020,1235,'Cargo elevators between both cells',17,ink,'start')
sheet+=text(1020,1265,`${(2*envelopeHalfGap).toFixed(1)} m between balloons`,16,sub,'start')
sheet+=text(1020,1291,'Sixteen treads per flight',16,sub,'start')
sheet+=text(1020,1326,'Cross the gallery and ride to the roof',16,sub,'start')
await writeFile('art/three-decks.svg',svg(1600,1400,sheet))
