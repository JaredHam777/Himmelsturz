const {app,BrowserWindow,Menu,protocol,session,dialog}=require('electron')
const {readFile}=require('node:fs/promises')
const path=require('node:path')

const origin='himmel://game'
const files=path.join(__dirname,'..','dist')
const types={'.bin':'application/octet-stream','.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8',
  '.css':'text/css; charset=utf-8','.ogg':'audio/ogg','.png':'image/png','.svg':'image/svg+xml','.glb':'model/gltf-binary'}
protocol.registerSchemesAsPrivileged([{scheme:'himmel',privileges:{
  standard:true,secure:true,supportFetchAPI:true,corsEnabled:true
}}])
app.setName('Himmelsturz')
app.setAppUserModelId('com.jaredham777.himmelsturz')

async function localFile(request){
  const url=new URL(request.url)
  const name=url.pathname==='/'?'index.html':url.pathname.slice(1)
  const type=types[path.extname(name)]
  if(url.host!=='game'||request.method!=='GET'||!type||!/^(assets\/)?[a-zA-Z0-9_.-]+$/.test(name)){
    return new Response(null,{status:404})
  }
  try{
    const bytes=await readFile(path.join(files,name))
    return new Response(bytes,{headers:{
      'Content-Type':type,
      'Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self' data: blob:; object-src 'none'; base-uri 'none'"
    }})
  }catch{return new Response(null,{status:404})}
}

const backgroundCheck=process.argv.includes('--background-check')
let window
if(!app.requestSingleInstanceLock())app.quit()
else{
  app.on('second-instance',()=>{
    if(!window||window.isDestroyed())return
    if(window.isMinimized())window.restore()
    window.focus()
  })
  app.on('window-all-closed',()=>app.quit())
  app.whenReady().then(async()=>{
    protocol.handle('himmel',localFile)
    Menu.setApplicationMenu(null)
    const allowed=(web,permission)=>web===window?.webContents &&
      web.getURL().startsWith(origin+'/') && ['pointerLock','fullscreen'].includes(permission)
    session.defaultSession.setPermissionRequestHandler((web,permission,reply)=>reply(allowed(web,permission)))
    session.defaultSession.setPermissionCheckHandler(allowed)
    window=new BrowserWindow({
      title:'Himmelsturz',show:false,width:1440,height:900,minWidth:860,minHeight:560,
      backgroundColor:'#060912',webPreferences:{backgroundThrottling:!backgroundCheck,sandbox:true,contextIsolation:true,nodeIntegration:false}
    })
    window.webContents.setWindowOpenHandler(()=>({action:'deny'}))
    window.webContents.on('will-navigate',event=>event.preventDefault())
    window.webContents.on('before-input-event',(event,key)=>{
      if(key.type==='keyDown'&&!key.isAutoRepeat&&(key.key==='F11'||(key.alt&&key.key==='Enter'))){
        event.preventDefault()
        window.setFullScreen(!window.isFullScreen())
      }
    })
    if(!backgroundCheck)window.once('ready-to-show',()=>{window.maximize();window.show()})
    await window.loadURL(origin+'/')
  }).catch(error=>{
    dialog.showErrorBox('Himmelsturz could not start',error.message)
    app.quit()
  })
}
