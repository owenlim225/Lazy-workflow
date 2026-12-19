import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {execFileSync} from 'node:child_process'
import {launch} from '../server.mjs'
export async function fixture(){
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'lazy-test-'))
  const remote=path.join(root,'test.git')
  const dir=path.join(root,'journal')
  const ok={ok:true,message:'Connected'}
  const counts={sessions:0}
  execFileSync('git',['init','--bare','-b','main',remote],{windowsHide:true})
  let interrupted=false
  const controls={
    async check(url,commit){
      if(!url.startsWith('https://github.com/fixture-user/')) throw Error('Unexpected test URL')
      if(commit && !interrupted){
        interrupted=true
        throw Error('Simulated interruption before connecting the remote')
      }
      return remote.replaceAll('\\','/')
    }
  }
  const codex={
    checkCodex:async()=>ok,
    generatePlan:async()=>({mission:'Run a workshop.',proof:'One exercise',assumptions:'Devices available',decisions:'Choose a device',tasks:['Discover','Validate'].map((title,i)=>({key:'D'+(i+1),title,objective:title+' devices',acceptance:'Test one exercise',evidence:'Observations',dependencies:i?['D1']:[]}))}),
    discover:async({plan})=>{counts.sessions++;counts.proof=plan.proof;return {sessionId:'fixture-session',result:'Which devices?'}}
  }
  const start=()=>launch({port:0,dir,parent:root,services:{remoteCheck:(...args)=>controls.check(...args),codex}})
  let app=await start()
  return {root,remote,url:app.url,counts,controls,codex,async restart(){await app.close();app=await start();return app.url},async close(){await app.close();if(path.dirname(root)===os.tmpdir()&&path.basename(root).startsWith('lazy-test-')) fs.rmSync(root,{recursive:true,force:true,maxRetries:3})}}
}
