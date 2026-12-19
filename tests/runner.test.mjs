import {test} from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {fixture} from './fixture.mjs'
import {protect,destination} from '../project.mjs'

test('rejects local paths and credentials while accepting web references',()=>{
  protect({references:'https://example.org/Users/demo/test'})
  for(const value of ['C:\\Users\\private','O:/Project','\\\\share\\data','ghp_1234567890123','password=1234567']){
    assert.throws(()=>protect({references:value}))
  }
})
async function session(t){
  const f=await fixture()
  t.after(()=>f.close())
  const start=await fetch(f.url,{redirect:'manual'})
  const cookie=start.headers.get('set-cookie').split(';')[0]
  const origin=new URL(f.url).origin
  const api=async (route,body,headers={})=>{
    const res=await fetch(origin+'/api/'+route,{method:body?'POST':'GET',headers:{origin,cookie,'content-type':'application/json',...headers},body:JSON.stringify(body)})
    const result=await res.json()
    if(!res.ok) throw Error(result.error)
    return result
  }
  const brief={name:'Demo',problem:'Example',outcome:'One exercise',audience:'Students',parent:f.root,slug:'demo',remote:'https://github.com/fixture-user/demo.git'}
  const plan=await api('plan',{brief})
  await api('check',{})
  return {f,api,brief,plan}
}
test('auth, preview invalidation and folder collision checks precede writes',async t=>{
  const {api,brief,plan,f}=await session(t)
  await assert.rejects(api('state',undefined,{cookie:''}),/launcher/)
  await assert.rejects(api('draft',{brief},{origin:'https://example.org'}),/launcher/)
  for(const slug of ['..','../x','x\\y','CON','a.git','docs.']) assert.throws(()=>destination({...brief,slug}))
  const {id}=await api('preview',{brief,plan})
  await api('draft',{brief,plan:{...plan,proof:'Changed'}})
  await assert.rejects(api('run',{id}),/expired/)
  const second=await api('preview',{brief,plan})
  fs.mkdirSync(second.folder)
  await assert.rejects(api('run',{id:second.id}),/exists/)
  assert.deepEqual(fs.readdirSync(second.folder),[])
  assert.equal(f.counts.sessions,0)
})
test('double submit, overlapping previews and missing permissions do not create projects',async t=>{
  const {api,brief,plan,f}=await session(t)
  const blocked=Promise.withResolvers()
  f.controls.check=async()=>{await blocked.promise;throw Error('Access denied')}
  const {id}=await api('preview',{brief,plan})
  await Promise.all([api('run',{id}),api('run',{id})])
  const conflict=await api('preview',{brief,plan})
  await assert.rejects(api('run',{id:conflict.id}),/existing run/)
  blocked.resolve()
  let runs
  for(let i=0;i<100;i++){
    runs=await api('runs')
    if(runs[0].status==='attention')break
    await new Promise(done=>setTimeout(done,25))
  }
  assert.equal(runs.length,1)
  assert.equal(runs[0].error,'Access denied')
  assert.equal(fs.existsSync(path.join(f.root,'demo')),false)
  assert.equal(f.counts.sessions,0)
})

import {repositoryUrl} from '../project.mjs'
import {checkRemote} from '../workspace.mjs'
import {execFileSync} from 'node:child_process'

test('accepts GitHub HTTPS repositories only, without credentials or pasted commands',()=>{
  assert.equal(repositoryUrl('https://github.com/owner/Example/'),'https://github.com/owner/Example.git')
  for(const url of ['https://example.org/owner/test','https://token@github.com/owner/test','https://github.com/owner/..','git remote add origin https://github.com/owner/test','https://github.com/user/test.git && echo nope']){
    assert.throws(()=>repositoryUrl(url))
  }
})
test('refuses existing history except the recorded commit on main during recovery',async t=>{
  const f=await fixture()
  t.after(()=>f.close())
  const remote=f.remote.replaceAll('\\','/')
  const git=(...args)=>execFileSync('git',args,{cwd:f.root,windowsHide:true}).toString().trim()
  await checkRemote(remote)
  git('init','-b','main')
  git('commit','--allow-empty','-m','Existing history')
  git('push',remote,'main')
  await assert.rejects(checkRemote(remote),/not empty/)
  await checkRemote(remote,git('rev-parse','HEAD'))
  git('push',remote,'main:another')
  await assert.rejects(checkRemote(remote,git('rev-parse','HEAD')),/not empty/)
})
