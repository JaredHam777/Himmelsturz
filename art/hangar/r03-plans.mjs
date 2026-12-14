import {writeFileSync} from 'node:fs'
import {chromium} from 'playwright'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const browser=await chromium.launch(),page=await browser.newPage({viewport:{width:1620,height:920}})
const ink='#edf4f4',mut='#9dbaca',mint='#7ae5cc',gold='#ffc274',blue='#b7b1ff',steel='#588096',dark='#0a1925',ice='#8bd3ff'
let s
const add=v=>s+=v
function box(x,y,w,h,f='none',c='none',a=''){add(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}" stroke="${c}" stroke-width=".38" ${a}/>`)}
function line(d,c=steel,w=.5,dash='',arr=false){add(`<path d="M${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-dasharray="${dash||'none'}" ${arr?'marker-end="url(#a'+c.slice(1)+')"':''}/>`)}
function t(x,y,str,size=3.6,c=ink,anchor='middle',weight=600){add(`<text x="${x}" y="${y}" text-anchor="${anchor}" font-size="${size}" font-weight="${weight}" fill="${c}">${str}</text>`)}
function start(n,title,sub){
s='<svg xmlns="http://www.w3.org/2000/svg" width="1620" height="920" viewBox="0 0 405 230" font-family="Segoe UI,Arial,sans-serif"><defs><pattern id="grid" width="10" height="10" patternUnits="userSpaceOnUse"><path d="M10 0H0V10" stroke="#a4cada" opacity=".12" stroke-width=".28" fill="none"/></pattern>'
for(const c of [mint,gold,ice,blue])add(`<marker id="a${c.slice(1)}" markerWidth="4" markerHeight="4" refX="3.5" refY="2" orient="auto"><path d="M0 0L4 2L0 4Z" fill="${c}"/></marker>`)
add('</defs>');box(0,0,405,230,dark)
t(13,10,'H I M M E L S T U R Z    /    MOUNTAIN HANGAR     +     DESIGN REVIEW     03',3.3,mint,'start')
t(13,22,title,8);s=s.replace('y="22" text-anchor="middle"','y="22" text-anchor="start"')
t(392,21,sub,4,mut,'end');line('13 28H392');t(392,10,'0'+n+'   /   04',3.5,mint,'end')
box(310,34,82,181,'#112a39')
}
function note(y,title,rows,c=mint){
add('<g transform="translate(-103 -50)">');t(315,y,title,4.35,c,'start')
rows.forEach((r,i)=>t(315,y+7+i*5.4,r,3.65,ink,'start',400));add('</g>')
}
async function save(name){
const f='r03-'+name
writeFileSync(f+'.svg',s+'</svg>');await page.goto(new URL(f+'.svg',import.meta.url).href);await page.screenshot({path:f+'.png'})
}
function room(x,y,w,h,name,f='#183646',size=3.8){
box(x,y,w,h,f,steel);name.split('|').forEach((r,i,a)=>t(x+w/2,y+h/2+1.2+(i-(a.length-1)/2)*4.3,r,size))
}
function door(x,y,v=false,c=mint){line(v?x+' '+(y-3)+'v6':(x-3)+' '+y+'h6',c,1.6)}
function tag(x,y,r,c=ink){box(x-3,y-3,6,6,c,'none','rx="1"');t(x,y+1.2,r,3.6,dark)}
function ship(){
for(const side of [-1,1]){
const pts=[]
for(const j of [-1,1])for(let i=0;i<=100;i++){
const u=(j===1?i:100-i)/100,p=Math.sin(Math.PI*(u+.2*u*(1-u)))**(.32+.13*u)
pts.push([(-45+side*(13+6.2*p)+j*11*p).toFixed(2),4+145*u].join(' '))}
add('<path d="M'+pts.join('L')+'Z" fill="#254457" stroke="#7498ad" stroke-width=".45"/>')
}
add('<path d="M-45 34l5 5v29l12 7v26l-13 13v11l-4 4-4-4v-11l-13-13V75l12-7V39Z" fill="#142936" stroke="#83aabc" stroke-width=".45"/>')
line('-45 53V-7',ice,1,'3 1',true);t(-45,-11,'FLIGHT   /   90 m CLEAR',3.6,ice)
t(-45,60,'HELM',3.4,ice);t(-45,86,'TWIN',3.5);t(-45,91,'HULL',3.5)
}
for(let k=0;k<3;k++){
start(k+1,['Gallery    /    +12 m','Assembly    /    0 m','Service    /    −7 m'][k],'CLIFF TO NORTH     ↑      10 m GRID     /     METRES')
add('<g transform="translate(103 50)">')
box(-90,0,90,160,k===1?'#15313c':'#0e2330',steel)
if(k!==2)ship()
else {t(-45,70,'SOLID ROCK',5,mut);t(-45,78,'No occupied undercroft',3.7,mut)}
if(!k){
room(12,-10,73,10,'Mooring terrace','#235062');door(25,0);door(65,0)
;['West stair','Dock overlook','Bridge booth','East stair'].forEach((n,i)=>room(i*50,0,50,36,n))
for(const [x,a,b] of [[0,'West rim','Locker gallery'],[150,'East rim','Test gallery']]){room(x,36,50,48,a);room(x,84,50,36,b);door(x+25,120)}
room(0,120,200,12,'Rear bypass    /    12 m clear')
for(const x of [25,175])door(x,120)
;['Rigging|lock','Harness|room','Test|lock','Instrument|lab','Load|Records','Cable|loft','Calibration|room','Test|Archive'].forEach((n,i)=>room(50+25*(i%4),84+18*Math.floor(i/4),25,18,n,i%4<2?'#45382b':'#343653',3.25))
for(const x of [75,125])for(const y of [93,111])door(x,y,true)
for(const x of [62.5,87.5,112.5,137.5])door(x,102)
door(50,111,true,gold);door(87.5,120,false,gold);door(150,93,true,blue);door(137.5,120,false,blue)
for(const y of [37,83])line('51 '+y+'h98',mut,.85)
box(59.5,36,6,48,'#89683c',gold);box(109.5,36,6,48,'none',blue,'stroke-dasharray="2 1"')
line('61 42V78',gold,.8,'',true);line('64 78V42',gold,.8,'',true);line('114 78V42',blue,.8,'2 1',true);line('111 42V78',blue,.8,'2 1',true)
t(62.5,33,'A',5,gold);t(112.5,33,'B',5,blue);line('69 60H106',ice,.7,'',true);t(87.5,56,'50 m shift',3.5,ice);t(87.5,69,'48 m span',3.5,mut)
line('22 25H115',ice,.7,'2 1',true)
t(-45,156,'VOID   /   launch bay below',3.7,mut)
note(44,'01    Rigging  /  A',['From W, pass the overlook to the','booth. Return to A on the dock.','Cross to Rigging lock. Loop via','Harness and Cable to Load Records.','Carry the permit back across A.'],gold)
note(86,'02    Test  /  B',['Register A at the booth. Both gold','doors open and transfer is live.','Shift the empty span to B. Cross','to Test lock and take the archive','permit. Return via Calibration.'],blue)
note(128,'03    Both returns',['Register B to open both lilac doors','and enable installation. The loops','now have two fixed entries each.','Take W back to the machine shop.'])
note(166,'While moving',['Both ends shut to crew and player.','The span stays put during a sealed','visit. Rim paths meet behind both','annexes. The terrace also links W','to the overlook.'],ice)
}else{
const names=k===1?['Receiving','Airlock','Dispatch','East stair','Machine shop','Assembly court','Engine shop','West stair','Parts store','Calibration','Test cell']:['West stair','Cable room','Switchgear','East stair','Pump room','Service trench','Exhaust room','Drain stair','Stores','Balancer','Lift pit']
for(let i=0;i<4;i++){room(i*50,0,50,36,names[i]);room(i*50,84,50,36,names[i+7])}
room(0,36,50,48,names[4]);room(50,36,100,48,names[5],'#204553');room(150,36,50,48,names[6])
for(const x of [50,100,150])for(const y of [102])door(x,y,true)
for(const x of [25,75,125,175])for(const y of [36,84])door(x,y)
for(const x of [50,150])door(x,60,true)
tag(140,70,'H')
if(k===1){
box(0,83.6,19,12.4,'#183646');line('0 96H19V84');line('0 96H10',ice,.55,'1 1');line('0 96V101',ice,.55,'1 1')
for(const y of [24,64,104])door(0,y,true)
line('0 81V92',mint,1.6);line('0 96V101',ice,.55,'1 1')
line('-10 114V24H10V10',ice,.85,'2 1',true)
line('13 12H186',ice,.65,'2 1',true)
line('12 88H-28',gold,1.1,'',true)
box(10,86,4,4,gold);box(-30,86,4,4,'none',gold)
line('-7 78V68H-22V72H-45V63',mint,1,'',true)
line('-7 78V84H6V64H-4V68',mint,.65,'1 1')
for(const [x,y,n,c] of [[-10,114,1,ice],[12,79,2,gold],[-23,96,3,gold],[-7,78,4,mint],[-20,65,5,mint]])tag(x,y,n,c)
t(-45,156,'LAUNCH BAY   /   90 × 160 m',3.8,ice)
note(44,'1    Read the bay',['Look north beside the S door.','See the empty saddle, cart and W.','Follow blue through Receiving.','Dispatch gives a longer route to E.'],ice)
note(81,'2    Transfer   /   3    Fit',['After both returns descend W.','Send the cart west on the gold rail.','Lift at the pickup, clear the cart,','then lower, seat and lock the drive.','See section 04 at y = 88 m.'],gold)
note(124,'4    Checkout   /   5    Board',['Check the panel at (−7, 78).','Follow the lit stripe up to +8 m.','If pursued, circle behind the desk','through the shop and rejoin at 5.','The landing jogs into the forward','cross gallery. Turn toward Helm.'])
note(172,'Launch',['Stow the stair and hoist. Lift 2 m.','Hold the blue axis until the stern','clears the cliff, then join the circuit.'],ice)
}else{
line('10 10V12H65V27H75V70H136',ice,.85,'2 1',true)
line('140 74H125V92H144V102H161V108H187',gold,.85,'2 1',true)
line('14 110H40V102H59V111H91V102H106V111H116V88H125V78H137',mint,.8,'2 1',true)
note(44,'W → H    Covered approach',['Descend at Receiving. Follow the','cable trays into the trench. H climbs','to the court behind the work area.','Use the pump room if the cable','route draws pursuit.'],ice)
note(87,'H → L    Change elevation',['Break the long sightline through','Balancer and the lift pit. Take the','stair or cage to Test gallery. The','lock stays sealed from the side','until the B permit is returned.'],gold)
note(130,'S → H    Retreat',['From the start, turn through S and','drop to Drain stair. Cut through','Stores and Balancer to return at H.','The trench stays open throughout','cart travel and bridge movement.'])
note(172,'No permit shortcuts',['All four outer cores surface on the','permanent rim. H ends at assembly.','No shaft enters a sealed room.'],mut)
}
}
for(const x of [50,100,150])door(x,k===0?25:12,true)
for(const x of [25,175])for(const y of [36,84])door(x,y)
for(const [x,y,n] of [[10,10,'W'],[190,10,'E'],[10,110,'S'],[190,110,'L']])tag(x,y,n)
box(-90,0,290,160,'url(#grid)')
for(const x of [-90,0,50,100,150,200])t(x,166,x,3.4,mut)
for(const y of [0,36,84,120,160])t(-92,y+1,y,3.2,mut,'end')
line('30 148h50',ink,.7);for(let i=0;i<=5;i++)line((30+10*i)+' 146v4',ink)
t(55,155,'50 m',3.6);t(143,150,k?'Rock beyond y = 120':'Upper bypass only   /   y = 120–132',3.6,mut)
add('</g>');t(13,225,'MINT BAR    permanent opening      /      W   E   S    stairs on all levels      /      L    cargo lift + stair      /      H    assembly ↔ service',3.65,mint,'start')
await save(['gallery','assembly','service'][k])
}

start(4,'Drive installation    /    section at y = 88','WEST   ←    LOOKING NORTH    /    ELEVATIONS IN METRES')
add('<g transform="translate(103 50)">')
note(44,'01    Transfer',['A releases the cart at x = +12.','Send it 35 m west to the striped','stop. B enables the hoist. Lift the','drive until its feet reach +3.5 m.'],gold)
note(84,'02    Lower and seat',['Retract the 1 m cart. Traverse 5 m','west. Lower to +2.3 m on guides,','then seat the final 0.3 m. Close','both clamp pairs. A 2.5 m drive','now tops out at +4.5 m.'],mint)
note(128,'03    Clear the lane',['The empty hook rises. Retract the','beam to x = −10 before checkout.','The deck above the shop stays','clear of the beam by 0.5 m.','Checkout releases the mooring.'],ice)
note(172,'04    Depart',['Board 20 m forward of this cut.','Stow the stair. Lift from +8 to +10.','At +52 the mouth clears the raised','mast by 3.32 m. Verify in motion.'])
add('</g>')
t(16,41,'A    /    STARBOARD SADDLE                                       1 m GRID     ·     CART AND DRIVE SHOWN AT SUCCESSIVE STOPS',3.8,mut,'start')
add('<g transform="translate(201 129) scale(5 -5)">')
for(let x=-36;x<=18;x++)line(x+' 0V14','#203747',.036);for(let z=0;z<=14;z++)line('-36 '+z+'H18','#203747',.036)
box(-36,-1,54,1,'#345665');box(0,11,18,1,'#365464')
add('<path d="M-36 1.5L-33.6 1.84L-30 4.5V6.5L-31 7.84H-36Z" fill="#254457" stroke="#779db2" stroke-width=".14"/>')
box(-30,1.6,3.7,.4,mint);box(-29.4,2,2.8,2.5,'#307568',mint)
box(-29.5,10,29.5,.5,'#a3bfd1');box(-10,9.9,10,.7,ice)
for(const x of [-28,-23]){
line(x+' 10V6',gold,.13);box(x-1.4,3.5,2.8,2.5,'none',gold,'stroke-dasharray=".35 .3"')
}
for(const x of [-23,12]){
box(x-1.8,0,3.6,1,'#816843',gold);box(x-1.4,1,2.8,2.5,'#674e34',gold)
}
line('9 1.4H-20',gold,.18,'',true);line('-20 2V4.8',gold,.17,'',true);line('-23 7H-28',gold,.17,'',true);line('-25.9 5.7V2.2',mint,.17,'',true)
add('</g>')
for(const [x,r] of [[-28,'−28'],[-23,'−23'],[-10,'−10'],[0,'0'],[12,'+12']])t(201+x*5,141,r,3.6,mut)
for(const [z,r] of [[0,'0'],[3.5,'+3.5'],[8,'+8'],[12,'+12']])t(19,130-z*5,r,3.3,mut,'end')
t(35,108,'Keel',3.4);t(61,63,'Seat',3.6,mint);t(86,63,'Pickup',3.6,gold);t(146,73,'Telescoping beam',3.6,ice);t(245,64,'West rim   +12',3.8)
t(161,112,'35 m cart travel',4,gold);t(261,103,'Drive',3.6,gold);t(113,95,'5 m west',3.5,gold)
line('13 147H300');t(16,156,'B    /    MOUTH CLEARANCE     ·     MAXIMUM PROJECTIONS',3.8,mut,'start')
box(18,161,90,52,'#122e3c',steel)
for(const x of [43.8,82.2])add('<circle cx="'+x+'" cy="185" r="11" fill="#294858" stroke="#7b9eac" stroke-width=".5"/>')
box(46.45,197,33.1,12.85,'#365464',ice);line('63 197V164.32',ice,.7)
line('18 164.32H108',mint,.35,'1 1');t(63,205,'+10',3.5)
t(63,219,'90 m clear width',3.6,mut)
t(119,169,'Straight departure',5,ice,'start')
;['Parked keel +1.15 m    /    raised keel +3.15 m','Mast +46.68 m    /    raised mast +48.68 m','Port boom clears by 12.7 m. Starboard clears by 14.7 m.','No gallery, terrace or bridge crosses this opening.','Check cradle pins, nacelles and the boarding collar in graybox.'].forEach((r,i)=>t(119,178+i*7,r,4,ink,'start',400))
await save('section')
await browser.close()
