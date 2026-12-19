import fs from 'node:fs'
import path from 'node:path'
import {promisify} from 'node:util'
import {execFile} from 'node:child_process'
import {destination} from './project.mjs'

const execute=promisify(execFile)
async function git(cwd,...args) {
  const env={...process.env,GIT_TERMINAL_PROMPT:'0',GCM_INTERACTIVE:'never'}
  for(const key of ['GIT_DIR','GIT_WORK_TREE','GIT_INDEX_FILE','GIT_COMMON_DIR']) delete env[key]
  try {
    return (await execute('git',['-c','core.autocrlf=false','-c','http.followRedirects=false',...args],
      {cwd,env,timeout:90000,windowsHide:true})).stdout.trim()
  } catch(e) { throw Error(e.stderr?.trim() || 'Git failed. Check Git installation and credentials.') }
}
export async function checkGit() {
  try {
    const version=await git(undefined,'--version')
    await git(undefined,'var','GIT_AUTHOR_IDENT')
    await git(undefined,'var','GIT_COMMITTER_IDENT')
    return {ok:true,message:version}
  } catch {return {ok:false,message:'Install Git and configure git config --global user.name and user.email.'}}
}
function directoryId(folder) {
  const stat=fs.lstatSync(folder,{bigint:true})
  if(!stat.isDirectory()) throw Error('The project directory was replaced.')
  return [stat.dev,stat.ino,stat.birthtimeNs].join('-')
}
export function verifyDirectory(r) {
  if (!r.owned || destination(r.brief,true)!==r.folder || directoryId(r.folder)!==r.owned) throw Error('Workspace ownership could not be verified.')
  const meta=fs.lstatSync(path.join(r.folder,'.git'),{throwIfNoEntry:false})
  if (meta && (!meta.isDirectory() || meta.isSymbolicLink())) throw Error('Unexpected Git directory.')
}
export async function initialize(r,checkpoint) {
  if(!r.owned){
    await checkpoint('Creating the project folder')
    fs.mkdirSync(destination(r.brief))
    r.owned=directoryId(r.folder)
  }
  await checkpoint('Writing reviewed files')
  verifyDirectory(r)
  for (const [file,content] of Object.entries(r.preview.files)){
    let dir=r.folder
    for (const part of file.split('/').slice(0,-1)){
      dir=path.join(dir,part)
      if (!fs.existsSync(dir)) fs.mkdirSync(dir)
      if(!fs.lstatSync(dir).isDirectory()) throw Error('Unexpected directory at '+part)
    }
    const dest=path.join(r.folder,file)
    if(fs.existsSync(dest)){
      if(!fs.lstatSync(dest).isFile() || fs.readFileSync(dest,'utf8')!==content) throw Error('Local changes detected in '+file+'. Restore the reviewed content to retry.')
    } else fs.writeFileSync(dest,content,{flag:'wx'})
  }
  await checkpoint('Preparing the initial commit')
  if(!fs.existsSync(path.join(r.folder,'.git','HEAD'))) await git(r.folder,'init','-b','main')
  if(await git(r.folder,'symbolic-ref','--short','HEAD')!=='main') throw Error('Expected branch main.')
  const files=Object.keys(r.preview.files)
  await git(r.folder,'add','-f','--',...files)
  if((await git(r.folder,'ls-files')).split('\n').sort().join('\n')!==files.sort().join('\n')) throw Error('Unreviewed files in the Git index.')
  const subject='Initialize project workspace'
  if(!await git(r.folder,'rev-parse','--verify','--quiet','HEAD').catch(()=>'')) {
    await checkpoint('Committing reviewed files')
    await git(r.folder,'commit','-m',subject)
  }
  const commit=await git(r.folder,'rev-parse','HEAD')
  if(await git(r.folder,'rev-list','--count','HEAD')!=='1' || await git(r.folder,'log','-1','--format=%s')!==subject ||
    await git(r.folder,'status','--porcelain','--untracked-files=no')) throw Error('Unexpected Git history or changes. Check the workspace before continuing.')
  return commit
}
export async function checkRemote(url,commit){
  const resolved=await git(undefined,'ls-remote','--get-url',url)
  if(resolved!==url) throw Error('Git URL rewrite detected. Check your Git settings.')
  const refs=await git(undefined,'ls-remote','--refs',url)
  if(refs && (!commit || refs!==commit+'\trefs/heads/main')) throw Error('The remote is not empty. Create a new GitHub repository without a README, license or .gitignore.')
}
export async function push(r,checkpoint) {
  verifyDirectory(r)
  const cmd=(...args)=>git(r.folder,...args)
  if (await cmd('rev-parse','refs/heads/main')!==r.commit) throw Error('Local main changed since review.')
  if (!(await cmd('remote')).split('\n').includes('origin')) {
    await checkpoint('Connecting origin')
    await cmd('remote','add','origin',r.cloneUrl)
  }
  for(const flags of [[],['--push']]) if(await cmd('remote','get-url',...flags,'--all','origin')!==r.cloneUrl) throw Error('Unexpected origin. Check Git URL overrides.')
  await checkpoint('Pushing main and verifying the remote commit')
  const head=()=>cmd('ls-remote','origin','refs/heads/main')
  await checkRemote(r.cloneUrl,r.commit)
  await cmd('push','--no-follow-tags','--set-upstream','origin','refs/heads/main:refs/heads/main')
  if ((await head()).split(/\s/)[0]!==r.commit) throw Error('Remote main could not be verified.')
}
