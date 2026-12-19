import fs from 'node:fs'
import path from 'node:path'
import {isDeepStrictEqual} from 'node:util'
import * as ai from './codex.mjs'
import {briefForCodex,destination,makePreview} from './project.mjs'
import {checkGit,checkRemote,initialize,push,verifyDirectory} from './workspace.mjs'

const steps=['Check destinations','Create workspace & commit','Verify existing remote','Push main','Set up local Kanban','Start Codex discovery']
const paused=Symbol('pause')
export function clean(error){
  return String(error.message||error).replace(/(https?:\/\/)[^/ ]+@/gi,'$1').replace(/(?:github_pat_|gh[opusr]_|sk-)[\w-]+/g,'[redacted]').slice(0,1200)
}
const view=({preview,plan,codex,cloneUrl,owned,...r})=>({...r,sessionId:r.sessionId||codex.sessionId})
export function createRunner(dir,parent,{remoteCheck=checkRemote,codex=ai}={}){
  fs.mkdirSync(dir,{recursive:true,mode:0o700})
  const file=path.join(dir,'projects.json')
  const db=fs.existsSync(file)? JSON.parse(fs.readFileSync(file,'utf8')) : {draft:{},runs:[]}
  if(!db.draft.preview?.remote) delete db.draft.preview
  const save=()=>{
    fs.writeFileSync(file+'.tmp',JSON.stringify(db),{mode:0o600,flush:true})
    fs.renameSync(file+'.tmp',file)
  }
  for(const r of db.runs) if(r.status==='running'){
    r.status='paused'
    r.detail='Launcher restarted. Resume to reconcile the last step.'
    save()
  }
  let checks={}
  const runs=()=>db.runs.map(view)
  const find=id=>db.runs.find(r=>r.id===id)
  const active=new Set()
  function checkLock(id,brief,folder){
    const target=b=>b.remote?.toLowerCase()
    if(db.runs.some(x=>x.id!==id && (x.step>0||active.has(x.id)) &&
      (x.folder.toLowerCase()===folder.toLowerCase() || target(x.brief)===target(brief))))
      throw Error('An existing run owns this destination. Open History to resume it.')
  }
  async function check(){
    const [git,agent]=await Promise.all([checkGit(),codex.checkCodex()])
    return {git,codex:agent}
  }
  async function execute(r){
    const checkpoint=async message=>{
      if(r.pauseRequested) throw paused
      r.detail=message
      save()
    }
    try {
      while(r.step<steps.length){
        await checkpoint(steps[r.step])
        switch(r.step){
          case 0:{
            destination(r.brief)
            const result=await check()
            for(const c of Object.values(result)) if(!c.ok) throw Error(c.message)
            r.cloneUrl=await remoteCheck(r.preview.remote) || r.preview.remote
            r.repoUrl=r.preview.remote.slice(0,-4)
            break
          }
          case 1:r.commit=await initialize(r,checkpoint);break
          case 2:
            verifyDirectory(r)
            await remoteCheck(r.preview.remote,r.commit)
            break
          case 3:await push(r,checkpoint);break
          case 4:
            r.items=r.preview.issues.map(i=>({...i}))
            break
          case 5:{
            verifyDirectory(r)
            if(r.items[0]?.status!=='Ready') throw Error('First task is not ready.')
            await checkpoint('Waiting for read-only discovery')
            const result=await codex.discover({brief:r.brief,plan:r.plan,folder:r.folder,issueUrl:r.repoUrl+'/blob/main/TASKS.md',state:r.codex,save})
            r.sessionId=result.sessionId
            r.result=result.result
            r.next='Review discovery and decide whether to proceed, narrow the scope or redirect.'
            break
          }
        }
        r.step++
        save()
      }
      r.status='complete'
      r.detail='Setup complete'
    } catch(e) {
      r.status=e===paused?'paused':'attention'
      r.error=e===paused?'':clean(e)
    } finally {
      r.pauseRequested=false
      active.delete(r.id)
      save()
    }
  }
  function start(r){
    if(active.has(r.id)||r.status==='complete') return view(r)
    active.add(r.id)
    r.status='running'
    r.error=''
    r.pauseRequested=false
    save()
    execute(r).catch(e=>console.error(clean(e)))
    return view(r)
  }
  return async function request(route,data={}){
    const {brief,plan,id}=data
    if(route==='state') return {parent,checks,draft:db.draft,runs:runs()}
    if(route==='runs') return runs()
    if(route==='check') return checks=await check()
    if(route==='draft'){
      if(!isDeepStrictEqual(brief,db.draft.brief)||!isDeepStrictEqual(plan,db.draft.plan)){
        db.draft=brief?{brief,plan}:{}
        save()
      }
      return db.draft
    }
    if(route==='plan') return codex.generatePlan(briefForCodex(brief))
    if(route==='preview'){
      ai.validatePlan(plan)
      const preview=makePreview(brief,plan)
      db.draft={brief,plan,preview}
      save()
      return preview
    }
    let r=find(id)
    if(route==='run'){
      if(r) return view(r)
      const d=db.draft
      if(!id || id!==d.preview?.id) throw Error('Preview expired. Review setup again.')
      destination(d.brief)
      checkLock(id,{remote:d.preview.remote},d.preview.folder)
      r={...d,brief:{...d.brief,remote:d.preview.remote},id,steps,step:0,folder:d.preview.folder,codex:{},items:[],decisions:[],next:''}
      db.runs.unshift(r)
      return start(r)
    }
    if(!r) throw Error('Unknown run.')
    if(route==='pause' && active.has(id)){r.pauseRequested=true;r.detail='Pausing after this operation';save()}
    if(route==='resume'){
      if(!r.preview.remote) throw Error('This run predates manual remotes. Review its files and start a new project with a fresh destination.')
      checkLock(id,r.brief,r.folder)
      return start(r)
    }
    if(route==='move'){
      const item=r.items.find(i=>i.key===data.key)
      if(!item || r.status!=='complete'||!['Backlog','Ready','In progress','Blocked','Review','Done'].includes(data.status)) throw Error('Invalid board update.')
      item.status=data.status
      save()
    }
    if(route==='decision'){
      const {gate,decision,reason}=data
      if(r.status!=='complete'||[gate,decision,reason].some(v=>typeof v!=='string'||!v.trim()||v.length>6000)) throw Error('Specify a gate, decision and reason on a completed setup.')
      r.decisions.push({gate,decision,reason,date:new Date().toISOString()})
      r.next=gate+' · '+decision+' · '+reason
      save()
    }
    if(route==='open') verifyDirectory(r)
    return view(r)
  }
}
