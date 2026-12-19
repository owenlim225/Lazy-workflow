import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import {randomBytes} from 'node:crypto'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {createRunner,clean} from './runner.mjs'

const exec=promisify(execFile)
const types={'/':'text/html','/app.js':'text/javascript','/style.css':'text/css'}
const picker="[Console]::OutputEncoding=[Text.Encoding]::UTF8\nAdd-Type -AssemblyName System.Windows.Forms\n$dialog=New-Object System.Windows.Forms.FolderBrowserDialog\n$dialog.Description=\"Choose the parent folder for your new project\"\n$dialog.ShowNewFolderButton=$false\nif ($dialog.ShowDialog() -eq 'OK') {Write-Output $dialog.SelectedPath}\n$dialog.Dispose()"
async function browse(){
  if(process.platform!=='win32') throw Error('Enter a parent folder path manually on this system.')
  const {stdout}=await exec('powershell.exe',['-NoProfile','-STA','-Command',picker],{windowsHide:true})
  return {parent:stdout.trim()}
}

export async function launch({dir=path.join(process.env.LOCALAPPDATA||os.homedir(),'LazyWorkflow'),parent=path.dirname(import.meta.dirname),port=47321,services}={}){
  const token=randomBytes(32).toString('hex')
  let origin,request,cookie
  const server=http.createServer(async(req,res)=>{
    res.setHeader('Cache-Control','no-store')
    res.setHeader('Referrer-Policy','no-referrer')
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('Content-Security-Policy',"default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'")
    const send=(status,body)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(body))}
    const deny=()=>send(403,{error:'Open Lazy Workflow again from its launcher.'})
    try{
      if('http://'+req.headers.host!==origin) return deny()
      if(req.url==='/start/'+token && req.method==='GET'){
        res.writeHead(303,{'Set-Cookie':cookie+'; HttpOnly; SameSite=Strict; Path=/','Location':'/'})
        return res.end()
      }
      if(!req.headers.cookie?.split('; ').includes(cookie)) return deny()
      if(req.method==='GET' && Object.hasOwn(types,req.url)){
        const name=req.url==='/'?'index.html':req.url.slice(1)
        const content=fs.readFileSync(path.join(import.meta.dirname,'public',name))
        res.writeHead(200,{'Content-Type':types[req.url]+'; charset=utf-8'})
        return res.end(content)
      }
      const route=req.url.slice(5)
      if(!/^\/api\/(state|runs|check|draft|plan|preview|run|pause|resume|move|decision|open|browse)$/.test(req.url)) return send(404,{error:'Not found'})
      if(['state','runs'].includes(route)) return req.method==='GET'?send(200,await request(route)):deny()
      if(req.method!=='POST'||req.headers.origin!==origin || req.headers['content-type']?.split(';')[0]!=='application/json') return deny()
      const chunks=[]
      let bytes=0
      for await(const chunk of req){
        if((bytes+=chunk.length)>300000) return send(413,{error:'Shorten this brief.'})
        chunks.push(chunk)
      }
      const data=JSON.parse(Buffer.concat(chunks).toString())
      if(route==='browse') return send(200,await browse())
      const result=await request(route,data)
      if(route==='open') execFile('explorer.exe',[result.folder],{windowsHide:true},()=>{})
      send(200,result)
    } catch(e){send(400,{error:clean(e)})}
  })
  await new Promise((resolve,reject)=>server.once('error',reject).listen(port,'127.0.0.1',resolve))
  origin='http://127.0.0.1:'+server.address().port
  cookie='lazy'+server.address().port+'='+token
  try{request=createRunner(dir,parent,services)}catch(e){server.close();throw e}
  return {url:origin+'/start/'+token,close:()=>new Promise(resolve=>server.close(resolve))}
}

if(import.meta.main && process.argv.includes('--smoke-test')){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'lazy-smoke-'))
  const app=await launch({port:0,dir})
  try {
    const entry=await fetch(app.url,{redirect:'manual'})
    const headers={cookie:entry.headers.get('set-cookie').split(';')[0]}
    for(const route of ['/','/style.css','/app.js','/api/state']){
      const response=await fetch(new URL(route,app.url),{headers})
      if(!response.ok || !(await response.text()).length) throw Error('Launch failed at '+route)
    }
    console.log('Launcher and local browser assets verified.')
  } finally {await app.close();fs.rmdirSync(dir)}
} else if(import.meta.main){
  const dir=path.join(process.env.LOCALAPPDATA||os.homedir(),'LazyWorkflow')
  const ticket=path.join(dir,'launcher.txt')
  let url
  try{
    ;({url}=await launch({dir}))
    fs.writeFileSync(ticket,url,{mode:0o600})
    console.log('Lazy Workflow is running locally. Keep this window open. Press Ctrl+C to stop.')
  }catch(e){
    if(e.code!=='EADDRINUSE'||!fs.existsSync(ticket)) throw e
    url=fs.readFileSync(ticket,'utf8')
    if(!/^http:\/\/127\.0\.0\.1:47321\/start\/[0-9a-f]{64}$/.test(url)) throw Error('Port 47321 is occupied.')
  }
  console.log(url)
  if(process.platform==='win32' && !process.argv.includes('--no-open')) execFile('explorer.exe',[url],{windowsHide:true},()=>{})
}
