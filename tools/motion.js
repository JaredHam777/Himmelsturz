import {createServer} from 'vite'
import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

const server=await createServer({server:{hmr:false,watch:null,host:'127.0.0.1',port:0}})
await server.listen()
let browser
try{
  browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
  const page=await browser.newPage()
  const errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  page.on('console',message=>{if(message.type()==='error')errors.push(message.text())})
  await page.route('**/motion.html',route=>route.fulfill({contentType:'text/html',body:'<canvas></canvas>'}))
  await page.goto(server.resolvedUrls.local[0]+'motion.html')
  const {sheet,checks}=await page.evaluate(async()=>{
    const [T,{createCrew},{createEquipment},{game,strikeDuration}]=await Promise.all([
      import('/node_modules/three/build/three.module.js'),import('/src/crew.js'),
      import('/src/equipment.js'),import('/src/game.js')
    ])
    const width=300,height=169,gap=10,margin=22,rowHeight=height+53,header=72
    const canvas=document.querySelector('canvas')
    canvas.width=5*width+4*gap+2*margin
    canvas.height=header+9*rowHeight+8
    const ctx=canvas.getContext('2d',{willReadFrequently:true})
    ctx.fillStyle='#111921'
    ctx.fillRect(0,0,canvas.width,canvas.height)
    function label(text,x,y,font,color){
      ctx.font=font
      ctx.fillStyle=color
      ctx.fillText(text,x,y)
    }
    label('Himmelsturz  /  Motion review',margin,33,'bold 25px system-ui','#f3f6f8')
    label('Production rig and Dienst 44 viewmodel · Timings relative to each action',margin,54,'14px system-ui','#acb9c4')

    const renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true})
    renderer.toneMapping=T.ACESFilmicToneMapping
    renderer.toneMappingExposure=1.13
    const sample=document.createElement('canvas')
    sample.width=width
    sample.height=height
    const sampleCtx=sample.getContext('2d',{willReadFrequently:true})
    let source=[0,0,width,height]
    let background
    function pixels(){
      if(background)sampleCtx.drawImage(background,0,0)
      sampleCtx.drawImage(renderer.domElement,...source,0,0,width,height)
      return sampleCtx.getImageData(0,0,width,height)
    }
    function row(index,title){
      const top=header+index*rowHeight
      label(title,margin,top+15,'bold 16px system-ui','#e8edf2')
      return (column,note,time,frame)=>{
        const x=margin+column*(width+gap)
        ctx.putImageData(frame,x,top+22)
        label(`${Math.round(time*1000)} ms  ·  ${note}`,x,top+height+41,'14px system-ui','#c7d2db')
      }
    }
    const checks={}
    function change(name,first,second,minimum){
      let changed=0
      for(let i=0;i<first.data.length;i+=4){
        const difference=Math.max(Math.abs(first.data[i]-second.data[i]),
          Math.abs(first.data[i+1]-second.data[i+1]),Math.abs(first.data[i+2]-second.data[i+2]))
        if(difference>=16)changed++
      }
      if(changed<minimum)throw Error(`${name}: only ${changed} pixels moved (expected at least ${minimum})`)
      checks[name]=changed
    }

    const stage=new T.Scene()
    const camera=new T.OrthographicCamera(-1.97,1.97,1.11,-1.11,.1,40)
    camera.position.set(4,2.85,3.1)
    camera.lookAt(0,.82,0)
    const sideCamera=camera.clone()
    sideCamera.position.set(4,1.3,0)
    sideCamera.lookAt(0,.82,0)
    const ground=new T.Mesh(new T.PlaneGeometry(80,80),new T.MeshStandardMaterial({color:0x353f47,roughness:1}))
    ground.rotation.x=-Math.PI/2
    const grid=new T.GridHelper(20,40,0x404c57,0x374450)
    grid.position.y=.001
    const key=new T.DirectionalLight(0xffe2c5,2.4)
    key.position.set(2,5,3)
    const rim=new T.DirectionalLight(0xa2cbff,2.8)
    rim.position.set(-4,2,-2)
    const crew=createCrew(0)
    stage.add(ground,grid,key,rim,new T.HemisphereLight(0xb4c8df,0x797885,1.65),crew)
    renderer.setSize(width,height)
    renderer.setClearColor(0x000000,1)
    function crewRows(index,title,sideIndex,times,notes,pose){
      const put=row(index,title)
      const putSide=row(sideIndex,`${title}  /  Side view`)
      return times.map((time,column)=>{
        pose(time)
        renderer.render(stage,camera)
        const frame=pixels()
        put(column,notes[column],time,frame)
        renderer.render(stage,sideCamera)
        putSide(column,notes[column],time,pixels())
        return frame
      })
    }
    const gait=crewRows(0,'Crew walk',5,[0,.25,.5,.75,1],['Push off','Reach','Pass','Swing','Reach'],
      time=>crew.userData.animate(time,1))
    for(let i=1;i<gait.length;i++)change(`Crew stride ${i}`,gait[i-1],gait[i],130)
    const fallDuration=1.18
    const fall=crewRows(1,'Crew collapse',6,[0,.233,.467,.7,1.167],['Hit','Buckle','Drop','Contact','Settle'],
      time=>crew.userData.collapse(time/fallDuration,{x:0,z:-1}))
    for(let i=1;i<fall.length;i++)change(`Crew collapse ${i}`,fall[i-1],fall[i],130)
    const attackRow=row(7,'Crew attack  /  Side view')
    const attackNotes=['Ready','Draw back','Loaded','Drive forward','Full reach']
    const attack=[0,.25,.5,.75,1].map((windup,column)=>{
      const time=windup*strikeDuration
      crew.userData.animate(time,0,windup)
      renderer.render(stage,sideCamera)
      const frame=pixels()
      attackRow(column,attackNotes[column],time,frame)
      return frame
    })
    for(let i=1;i<attack.length;i++)change(`Crew attack ${i}`,attack[i-1],attack[i],85)

    // The game owns movement and jump timing. Emulate pointer lock so the
    // fixed 60 Hz simulation runs independently of browser focus and RAF.
    const elements={}
    const el=id=>elements[id]??=document.createElement('div')
    const controllerCanvas={requestPointerLock(){
      Object.defineProperty(document,'pointerLockElement',{configurable:true,value:controllerCanvas})
      document.dispatchEvent(new Event('pointerlockchange'))
    }}
    const audio=new Proxy({},{get:()=>()=>{}})
    const run=game(new T.Scene(),new T.PerspectiveCamera(),controllerCanvas,el,{audio})
    function input(code,down=true){
      dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code,cancelable:true}))
    }
    const dt=1/60
    renderer.setSize(640,360)
    renderer.setClearAlpha(0)
    // Keep native game framing and enlarge the lower right of the viewport.
    source=[302,170,338,190]
    background=document.createElement('canvas')
    background.width=width
    background.height=height
    const backdrop=background.getContext('2d')
    backdrop.fillStyle='#354754'
    backdrop.fillRect(0,0,width,height)
    backdrop.strokeStyle='#435764'
    backdrop.beginPath()
    for(const y of [55,69,88,115,153]){
      backdrop.moveTo(0,y+.5)
      backdrop.lineTo(width,y+.5)
    }
    for(const x of [-470,-300,-130,40,210,380,550,720]){
      backdrop.moveTo(100+(x-100)*.18,55)
      backdrop.lineTo(x,height)
    }
    backdrop.stroke()
    backdrop.strokeStyle='#687c88'
    backdrop.strokeRect(31.5,21.5,23,33)
    const advance={getSize:size=>renderer.getSize(size),clearDepth(){},render(){}}
    function viewmodel(draw,state){
      renderer.clear()
      draw(renderer,state)
      return pixels()
    }
    const drawSprint=createEquipment()
    const drawWalk=createEquipment()
    const sprintRow=row(2,'First person  /  Sprint')
    const sprintFrames=[0,9,18,27,36]
    const sprint=[]
    await el('play').onclick()
    if(!run.active)throw Error('Could not start the motion scenario')
    for(let frame=0;frame<=sprintFrames.at(-1);frame++){
      if(frame===1){input('KeyW');input('ShiftLeft')}
      if(frame)run.update(dt)
      const state=run.equipment
      const walk={...state,sprinting:false}
      const column=sprintFrames.indexOf(frame)
      if(column<0){drawSprint(advance,state);drawWalk(advance,walk);continue}
      if(frame&&(!state.sprinting||!state.moving))throw Error('Sprint input did not move the player')
      const image=viewmodel(drawSprint,state)
      sprint.push(image)
      sprintRow(column,frame?'Stride':'Ready',frame*dt,image)
      if(column>=2)change(`Sprint against matched walk ${column}`,image,viewmodel(drawWalk,walk),250)
      else drawWalk(advance,walk)
    }
    for(let i=1;i<sprint.length;i++)change(`Sprint motion ${i}`,sprint[i-1],sprint[i],140)

    // Restart from standing so sprint sway cannot account for jump or contact.
    run.reset()
    await el('play').onclick()
    const drawJump=createEquipment()
    const drawGround=createEquipment()
    const drawNoImpact=createEquipment()
    const jumpRow=row(3,'First person  /  Jump')
    const landRow=row(4,'First person  /  Landing')
    const jumpFrames=[0,6,21,29,39]
    const jumpLabels=['Ready','Rising','Near apex','Descending','Approach']
    const landingFrames=[0,3,7,14,30]
    let apex
    let touchdown,lastAir,impact,highest=0
    for(let frame=0;frame<=120;frame++){
      if(frame===1)input('Space')
      if(frame)run.update(dt)
      const state=run.equipment
      const groundState={gunId:state.gunId,time:state.time}
      highest=Math.max(highest,state.jumpHeight)
      if(frame&&!state.airborne&&touchdown===undefined){
        if(!lastAir)throw Error('Jump never left the deck')
        touchdown=frame
      }
      if(touchdown===undefined)drawNoImpact(advance,state)
      const jumpColumn=jumpFrames.indexOf(frame)
      const landColumn=landingFrames.indexOf(frame-touchdown)
      const lastAirSample=state.airborne&&state.verticalSpeed<0&&state.jumpHeight<-state.verticalSpeed*dt+.01
      if(jumpColumn<0&&landColumn<0&&!lastAirSample){
        drawJump(advance,state)
        drawGround(advance,groundState)
        continue
      }
      const image=viewmodel(drawJump,state)
      const reference=viewmodel(drawGround,groundState)
      if(lastAirSample)lastAir=image
      if(jumpColumn>=0){
        jumpRow(jumpColumn,jumpLabels[jumpColumn],frame*dt,image)
        if(frame&&!state.airborne)throw Error(`Jump sample ${frame} was grounded`)
        if(jumpColumn===1||jumpColumn===3)change(`Jump against matched idle ${jumpColumn}`,image,reference,175)
        if(jumpColumn===2)apex=image
        if(jumpColumn===3)change('Jump apex against descent',apex,image,5000)
      }
      if(landColumn>=0){
        landRow(landColumn,['Contact','Rebound','Rebound','Recovery','Rest'][landColumn],(frame-touchdown)*dt,image)
        if(landColumn===0){
          impact=image
          change('Landing impact against last airborne frame',image,lastAir,300)
          const noImpact=viewmodel(drawNoImpact,{...state,airborne:true})
          change('Landing impact against continued airborne pose',image,noImpact,300)
        }
        if(landColumn===2)change('Landing rebound',image,impact,250)
        if(landColumn===4){
          change('Landing recovery',image,impact,250)
          break
        }
      }
    }
    if(highest<.5||checks['Landing recovery']===undefined)throw Error('Jump and landing sequence did not complete')
    const melee=row(8,'First person  /  Melee')
    const drawMelee=createEquipment()
    let previous
    for(const [column,age] of [0,.17,.22,.27,.56].entries()){
      const frame=viewmodel(drawMelee,{gunId:0,time:1,meleeAge:age})
      melee(column,['Ready','Wind-up','Swing','Contact','Rest'][column],age,frame)
      if(previous)change('Melee pose '+column,frame,previous,250)
      previous=frame
    }
    renderer.dispose()
    return {sheet:canvas.toDataURL().split(',')[1],checks}
  })
  assert.deepEqual(errors,[])
  await mkdir('review',{recursive:true})
  await writeFile('review/Motion.png',Buffer.from(sheet,'base64'))
  console.log(`Motion passed ${Object.keys(checks).length} rendered pose comparisons. See review/Motion.png`)
  console.log(`Jump apex vs. descent: ${checks['Jump apex against descent']} changed pixels`)
}finally{
  await browser?.close()
  await server.close()
}
