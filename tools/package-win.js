import {packager} from '@electron/packager'
import {cp,mkdir,mkdtemp,readFile,writeFile,realpath,rm} from 'node:fs/promises'
import {resolve,dirname,basename} from 'node:path'
const pkg=JSON.parse(await readFile('package.json','utf8'))
const candidate=process.argv.includes('--candidate')
const out=resolve('release',candidate?'candidate':'')
await mkdir(out,{recursive:true})
const root=await realpath('.')
if(await realpath(out)!==resolve(root,'release',candidate?'candidate':''))throw Error('Unexpected release directory')
const dir=await mkdtemp(resolve(out,'stage-'))
try{
  const {name,productName,version,main}=pkg
  await writeFile(resolve(dir,'package.json'),JSON.stringify({name,productName,version,main}))
  await mkdir(resolve(dir,'desktop'))
  await cp(main,resolve(dir,main))
  await cp('dist',resolve(dir,'dist'),{recursive:true})
  const paths=await packager({dir,out,name:productName,platform:'win32',arch:'x64',
    electronVersion:pkg.devDependencies.electron,asar:true,overwrite:true,prune:false,
    icon:resolve('desktop/Himmelsturz.ico'),
    win32metadata:{ProductName:productName,FileDescription:productName}})
  console.log('Playtest executable',resolve(paths[0],productName+'.exe'))
}finally{
  const stage=await realpath(dir)
  if(dirname(stage)===resolve(root,'release') && /^stage-[a-z0-9]{6}$/i.test(basename(stage))){
    await rm(stage,{recursive:true})
  }
}
