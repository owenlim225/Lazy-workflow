'use strict'
const $ = id => document.getElementById(id)
const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[ch])
const icons = {
  folder: 'M3 6q0-2 2-2h5l2 3h7q2 0 2 2v9q0 2-2 2H5q-2 0-2-2zM3 10h18',
  git: 'M6 3v12m0 0a3 3 0 1 0 .01 0M18 9a3 3 0 1 0-.01 0M18 9q0 9-9 9',
  board: 'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2M8 8v8m4-8v4m4-4v6',
  codex: 'm4 6 6 6-6 6m8 0h8',
  arrow: 'M4 12h16m-7-7 7 7-7 7',
  sync: 'M21 4v6h-6M3 20v-6h6m12-4a9 9 0 0 0-17-2m-1 6a9 9 0 0 0 17 2',
  check: 'm4 12 5 5L20 6',
  save: 'M6 18a5 5 0 0 1-1-10 7 7 0 0 1 13 0 5 5 0 0 1 0 10M9 15l2 2 4-5',
  spark: 'm10 4 2 6 6 2-6 2-2 6-2-6-6-2 6-2zM19 2v6m-3-3h6'
}
const icon = key => `<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="${icons[key]}"/></svg>`
const btn = (action, label, cls = '') => `<button type="button" data-action="${action}" class="${cls}">${label}</button>`
const primary = label => `<button class="primary">${label} ${icon('arrow')}</button>`
const link = (url, title) => /^https:\/\/github\.com\//i.test(url)
  ? `<a target="_blank" rel="noopener noreferrer" href="${esc(url)}">${esc(title)}</a>` : ''
const pages = ['Brief', 'Destinations', 'Plan', 'Review', 'Setup']
const tools = {git:'Git',codex:'Codex'}
let checks = {}, runs = [], parentFolder, brief, plan, preview, run, step
let checking = false, busy = false, autoSlug, saveTimer, pollTimer
let lastSave = '', writing = Promise.resolve()

async function api(route, data) {
  const response = await fetch('/api/' + route, data === undefined ? {cache:'no-store'} : {
    method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(data)
  })
  const body = await response.json()
  if (!response.ok) throw new Error(body.error || 'Request failed')
  return body
}
function error(e) {
  $('error').textContent = e?.message || ''
  $('error').hidden = !e
  if (e) $('error').focus()
}
function slug(name) {
  return (name || '').toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,80)
}
function init(draft) {
  brief = {parent:parentFolder, remote:'', type:'Software & web', ...draft?.brief}
  autoSlug = !brief.slug || slug(brief.name) === brief.slug
  plan = draft?.plan
  preview = draft?.preview
  lastSave = draft?.brief ? snapshot() : ''
}
function snapshot() { return JSON.stringify({brief,plan}) }
function saved(text) {
  if ($('saved')) $('saved').innerHTML = icon('save') + esc(text)
}
async function save() {
  clearTimeout(saveTimer)
  const data = snapshot()
  writing = writing.catch(() => {}).then(async () => {
    if (lastSave !== data) {
      await api('draft',JSON.parse(data))
      lastSave = data
    }
    if (data === snapshot()) saved('Saved locally')
  })
  return writing
}
function dirty() {
  preview = null
  saved('Saving…')
  clearTimeout(saveTimer)
  saveTimer = setTimeout(() => save().catch(error),300)
}
function summary() {
  const b = step === 4 ? run.brief : brief
  const name = b.slug || 'project-name'
  const resources = [
    ['folder','Project folder', b.slug ? name : 'Local files and project docs'],
    ['git','GitHub repository', b.remote || 'Connect an empty repository'],
    ['board','Local Kanban','Six columns with starter tasks'],
    ['codex','Codex session','Read-only discovery task']
  ]
  $('summary').innerHTML = '<h2>Setup overview</h2>' + resources.map(([key,title,desc]) =>
    `<div class="resource">${icon(key)}<div>${title}<small>${esc(desc)}</small></div></div>`).join('')
}
function connections() {
  $('connections').innerHTML = `<div class="row"><h2>Connections</h2>
    <button type="button" aria-label="Recheck connections" title="Recheck connections" class="flat" data-action="check" ${checking?'disabled':''}>${icon('sync')}</button></div>` +
    Object.entries(tools).map(([key,title]) => {
      const c = checks[key]
      const status = c?.ok ? c.login || 'Connected' : c ? 'Needs attention' : 'Unknown'
      return `<div class="connection" title="${esc(c?.message)}">${title}<span class="${!checking && !c?.ok?'bad':''}">${checking?'Checking…':`<i></i> ${esc(status)}`}</span></div>
      ${!checking && !c?.ok && c?.message ? `<small class="wrap">${esc(c.message)}</small>`:''}`
    }).join('')
}
async function check() {
  checking = true
  connections()
  try {
    checks = await api('check',{})
  } finally { checking = false; connections() }
}
function field(key,label,placeholder='',type='text',value=brief[key],required=true) {
  const attrs = `id="${key}" name="${key}" placeholder="${esc(placeholder)}" ${required?'required':''}`
  return `<label>${label}${type === 'area'
    ? `<textarea rows="2" ${attrs}>${esc(value)}</textarea>`
    : `<input type="${type}" ${attrs} value="${esc(value)}">`}</label>`
}
function select(key,label,values,value=brief[key]) {
  return `<label>${label}<select id="${key}" name="${key}">${values.map(v =>
    `<option value="${esc(v)}" ${v===value?'selected':''}>${esc(v[0].toUpperCase()+v.slice(1))}</option>`).join('')}</select></label>`
}
const title = (heading,desc) => `<h1 tabindex="-1">${esc(heading)}</h1><p>${esc(desc)}</p>`
const saveStatus = () => `<span id="saved" role="status">${icon('save')} ${lastSave?'Saved locally':'Autosave on'}</span>`
function intake() {
  return title('Project brief','Tell Codex what you’re building and who it’s for.') + `
  <form id="brief">
    <div class="pair name">
      ${field('name','Project name','e.g. Workshop Studio')}
      ${select('type','Project type',['Software & web','Game','Creative & marketing','Video','Data & automation','Broadcast','Education','Other'])}
    </div>
    ${field('problem','Problem','What’s difficult or missing today?','area')}
    ${field('audience','Target audience','Who will use this project?')}
    ${field('outcome','Desired outcome','What would success look like?','area')}
    <details><summary>Additional context <small>Optional</small></summary>
      <div>
        ${[['journey','Primary user journey'],['constraints','Constraints, systems and devices'],['references','References'],['nonGoals','Out of scope'],['acceptance','Acceptance criteria'],['boundaries','Approval boundaries'],['budget','Budget'],['deadline','Deadline']].map(([key,label]) => field(key,label,'',key==='deadline'?'date':'text',brief[key],false)).join('')}
      </div>
    </details>
    <div class="actions">${saveStatus()}${primary('Continue')}</div>
  </form>`
}
function destinations() {
  return title('Destinations','Choose a local folder and connect your own empty GitHub repository.') + `
  <form id="destinations">
    <label for="parent">Parent folder</label>
    <div class="inputRow"><input id="parent" name="parent" required value="${esc(brief.parent)}">${btn('browse',icon('folder')+' Browse')}</div>
    ${field('slug','Local folder name','project-name')}
    <p><a href="https://github.com/new" target="_blank" rel="noopener noreferrer">Create an empty repository on GitHub ↗</a><br>Choose its visibility there. Leave README, license and .gitignore unchecked.</p>
    ${field('remote','GitHub HTTPS URL','https://github.com/owner/project.git','url')}
    <small>You can paste GitHub’s setup commands here. Only the origin URL is used. No commands are executed.</small>
    <p class="note">${plan?'Your edited plan will be kept. Regenerate it on the next screen if the brief changed.':'Generating a plan sends your brief to Codex, including reference text. Referenced files stay on your computer. Leave out credentials and private data.'} Setup only begins after review.</p>
    <div class="actions">${btn('back','Back')}${plan?'':btn('manual','Plan manually','flat')}${primary(plan?'Continue to plan':'Generate plan')}</div>
  </form>`
}

function manualPlan() {
  return {
    mission:brief.outcome, proof:'Show one representative example to '+brief.audience+' and record whether they can achieve the desired outcome.',
    assumptions:'Verify the problem and constraints with the intended audience.',
    decisions:'Confirm scope and the representative proof before production.',
    tasks:[{key:'D1',title:'Investigate the primary user journey',objective:brief.problem,
      acceptance:'Identify the riskiest assumption and how to test it.',
      evidence:'List available evidence, unknowns and the next decision.',dependencies:[]}]
  }
}
function editor() {
  return title('Project plan','Edit the proposal before reviewing the exact files and tasks.') + `
    <form id="plan">
    ${[['mission','Mission'],['proof','Representative proof'],['assumptions','Assumptions'],['decisions','Proposed decisions']].map(([key,label])=>field(key,label,'','area',plan[key])).join('')}
    <h2>Starter tasks</h2>
    <p>Codex starts with the first task in read-only mode.</p>
    ${plan.tasks.map((task,i)=>`<details><summary>${esc(task.key)} · ${esc(task.title)}</summary><div>
      ${['title','objective','acceptance','evidence','dependencies'].map(k=>
        field('task-'+i+'-'+k,k==='dependencies'?'Earlier task keys, comma-separated':k[0].toUpperCase()+k.slice(1),'',
          k==='title'||k==='dependencies'?'text':'area',k==='dependencies'?task[k].join(', '):task[k],k!=='dependencies')).join('')}
    </div></details>`).join('')}
    ${saveStatus()}
    <div class="actions">${btn('back','Back')}${btn('regenerate','Regenerate','flat')}${primary('Review setup')}</div>
    </form>`
}
const detail = (label,text) => `<details><summary>${esc(label)}</summary><pre>${esc(text)}</pre></details>`
function review() {
  return title('Review setup',brief.name) + `
  <h2>Local folder</h2><p>${esc(preview.folder)}</p>
  <h2>Existing GitHub repository</h2><p>${link(preview.remote.slice(0,-4),preview.remote)}<br>Local Kanban · Initial tasks included in TASKS.md</p>
  <h2>First Codex assignment</h2><p>Read-only · ${esc(preview.issues[0].title)}</p>
  <h2>Initial commit</h2>
  ${Object.entries(preview.files).map(([path,text])=>detail(path,text || 'Empty file')).join('')}
  <h2>Kanban tasks (${preview.issues.length})</h2>
  ${preview.issues.map(i=>detail(i.status+' · '+i.title,i.body)).join('')}
  <p class="note">Run setup pushes the files above to this existing repository on main and starts Codex. Check visibility on GitHub first. A public repository exposes the brief and tasks to everyone.</p>
  <form id="review" class="actions">${btn('back','Edit plan')}${primary('Run setup')}</form>`
}
const gates = ['Opportunity','Requirements','Proof','Dependencies','Verification','Release','Outcome']
function progress() {
  const complete = run.status==='complete'
  const running = run.status==='running'
  const headings = {running:'Setting up',paused:'Setup paused',attention:'Setup needs attention',complete:'Setup complete'}
  return title(headings[run.status],run.brief.name) + `
  <ol class="progress">${run.steps.map((name,i)=>{
    const done = complete || i<run.step
    return `<li class="${done?'done':i===run.step?'active':''}">${done?icon('check'):i+1} ${esc(name)}</li>`
  }).join('')}</ol>
  <p role="status">${esc(run.detail)}</p>
  ${run.error?`<p role="alert" class="note">${esc(run.error)}</p>`:''}
  <div class="actions">
    ${btn('new','New project')}
    ${running ? btn('pause','Pause setup') : complete ? btn('open','Open project','primary') : btn('resume','Resume setup','primary')}
  </div>
  ${run.next?`<p class="note">${esc(run.next)}</p>`:''}
  <h2>Resources</h2>
  <p>${esc(run.folder)}</p>
  ${run.commit?`<p>Commit · ${esc(run.commit)}</p>${btn('open',icon('folder')+' Open folder','flat')}`:''}
  <p>${[link(run.repoUrl,'Repository'),link(run.boardUrl,'Board'),link(run.issueUrl,'First issue')].filter(Boolean).join(' · ')}</p>
  <div id="boardItems">${boardItems()}</div>
  ${run.sessionId?`<h2>Codex session</h2><p>${esc(run.sessionId)}</p>`:''}
  ${run.result?`<pre>${esc(run.result)}</pre>`:''}
  ${complete ? `<h2>Decision log</h2>
    <p>Record an owner decision locally. This does not trigger deployment or publication.</p>
    ${(run.decisions||[]).map(d=>detail([d.date,d.gate,d.decision].join(' · '),d.reason)).join('')}
    <form id="decision">
    ${select('gate','Gate',gates,gates[0])}
    ${field('decisionText','Decision','Accept, revise, narrow or archive')}
    ${field('reason','Reason and evidence','','area')}
    ${primary('Record decision')}</form>`:''}`
}
function show(n,focus=true) {
  step=n
  error()
  clearTimeout(pollTimer)
  $('steps').innerHTML = pages.map((label,i)=>`<li ${i===n?'aria-current="step"':''} class="${i<n?'done':''}"><span>${i<n?icon('check'):i+1}</span>${label}</li>`).join('')
  $('page').innerHTML = [intake,destinations,editor,review,progress][n]()
  summary()
  if (focus) {
    document.querySelector('h1').focus({preventScroll:true})
    window.scrollTo(0,0)
  }
  if (n===4 && run.status==='running') pollTimer=setTimeout(poll,1600)
}
function remember(r) {
  run = r
  runs = [r,...runs.filter(x=>x.id!==r.id)]
  sessionStorage.setItem('run',r.id)
}
const columns=['Backlog','Ready','In progress','Blocked','Review','Done']
function boardItems() {
  if (!run.items?.length) return ''
  return '<h2>Local Kanban</h2><p>Changes stay on this computer.</p><div class="kanban">'+columns.map(status=>{
    const cards=run.items.filter(item=>item.status===status)
    return '<section><h3>'+status+' · '+cards.length+'</h3>'+cards.map(item=>
      detail(item.title||item.key,item.body||'')+
      '<select aria-label="Status for '+esc(item.key)+'" data-task="'+esc(item.key)+'" '+(run.status==='complete'?'':'disabled')+'>'+
      columns.map(c=>'<option '+(c===status?'selected':'')+'>'+c+'</option>').join('')+'</select>'
    ).join('')+'</section>'
  }).join('')+'</div>'
}
async function poll() {
  const current = run
  try {
    const list = await api('runs')
    if (step!==4 || current!==run || busy) return
    runs = list
    const latest = list.find(r=>r.id===run.id)
    if (!latest) throw Error('Run unavailable. Reload to reconnect.')
    if (JSON.stringify(latest)!==JSON.stringify(run)) {
      run=latest
      show(4,false)
      return
    }
  } catch(e) { if(step===4) error(e) }
  if (step===4 && run.status==='running') pollTimer=setTimeout(poll,2500)
}
function historyDialog() {
  $('modalBody').innerHTML = btn('draft','Current draft', 'flat') +
    runs.map(r=>btn('run-'+r.id,esc(r.brief.name)+' <small>'+esc(r.status)+'</small>')).join('') +
    (runs.length?'':'<p>No setup runs yet.</p>')
  $('modal').showModal()
}
function change(e) {
  const {name,value} = e.target
  if (!name || step>2) return
  e.target.setCustomValidity('')
  if (step<2) {
    brief[name]=value
    if (name==='slug') autoSlug=false
    if (name==='name' && autoSlug) brief.slug=slug(value)
    summary()
  } else if (name.startsWith('task-')) {
    const [,i,k]=name.split('-')
    plan.tasks[i][k]=k==='dependencies'?value.split(',').map(s=>s.trim()).filter(Boolean):value
  } else plan[name]=value
  dirty()
}
async function perform(action) {
  if(action==='check') return check()
  if(action==='browse') {
    const result = await api('browse',{})
    if(result.parent) {
      $('parent').value=result.parent
      change({target:$('parent')})
    }
    return
  }
  if(step<3) await save()
  if(action==='history') {
    runs=await api('runs')
    historyDialog()
    return
  }
  if(action.startsWith('run-')) {
    $('modal').close()
    remember(runs.find(r=>r.id===action.slice(4)))
    show(4)
    return
  }
  if(action==='draft'||action==='new') {
    $('modal').close()
    if(action==='new') {
      if (brief.name && preview?.id!==run.id && !confirm('Replace your current draft? Previous setup runs will remain available in History.')) return
      await api('draft',{})
      init()
    }
    sessionStorage.removeItem('run')
    show(preview?3:plan?2:0)
    return
  }
  if(action==='back') return show(step-1)
  if(action==='brief') return show(1)
  if(['manual','destinations','regenerate'].includes(action)) {
    if(plan && action!=='regenerate') return show(2)
    if(plan && !confirm('Replace the edited plan with a new Codex proposal?')) return
    plan=action==='manual'?manualPlan():await api('plan',{brief})
    preview=null
    await save()
    return show(2)
  }
  if(action==='plan') {
    if(!preview) {
      preview=await api('preview',{brief,plan})
    }
    return show(3)
  }
  if(action==='review') remember(await api('run',{id:preview.id}))
  else if(action==='decision') remember(await api('decision',{id:run.id,gate:$('gate').value,
    decision:$('decisionText').value,reason:$('reason').value}))
  else remember(await api(action,{id:run.id}))
  show(4,false)
  if(action==='review') window.scrollTo(0,0)
}
async function execute(action,button) {
  if(busy) return
  if(action==='manual' && !$('destinations').reportValidity()) return
  if(['manual','destinations'].includes(action) && !/^https:\/\/github\.com\/[a-z0-9-]+\/[a-z0-9_.-]+\/?$/i.test(brief.remote.trim())) return error(new Error('Paste the HTTPS repository URL from GitHub.'))
  busy=true
  error()
  const original=button.innerHTML
  const pending={destinations:'Preparing plan…',regenerate:'Generating…',review:'Starting…',browse:'Selecting…'}
  button.textContent=pending[action] || 'Working…'
  const page=$('page')
  for (const el of page.children) el.inert=true
  button.disabled=true
  try { await perform(action) }
  catch(e) { error(e) }
  finally {
    for (const el of page.children) el.inert=false
    button.disabled=false
    button.innerHTML=original
    busy=false
    if(step===4 && run.status==='running') {
      clearTimeout(pollTimer)
      pollTimer=setTimeout(poll,1600)
    }
  }
}
$('close').onclick=()=>$('modal').close()
$('history').onclick=e=>execute('history',e.currentTarget)
document.addEventListener('click',e=>{
  const b=e.target.closest('button[data-action]')
  if(b) execute(b.dataset.action,b)
})
$('page').addEventListener('paste',e=>{
  if(e.target.name!=='remote') return
  e.preventDefault()
  const text=e.clipboardData.getData('text').trim().replace(/\\([:.])/g,'$1')
  const lines=text.split(/\r?\n/).map(line=>line.trim().replace(/\\$/,'').trim())
  const matches=lines.map(line=>line.match(/^(?:git remote add origin\s+)?(https:\/\/github\.com\/[a-z0-9-]+\/[a-z0-9_.-]+\/?)$/i)).filter(Boolean)
  e.target.value=matches.length===1?matches[0][1]:''
  change(e)
  error(matches.length===1?null:new Error('Paste one HTTPS repository URL or one GitHub setup block.'))
})
$('page').addEventListener('change',async e=>{
  const key=e.target.dataset.task
  if (!key || busy) return
  const current=run
  busy=true
  try {
    remember(await api('move',{id:current.id,key,status:e.target.value}))
    error()
  } catch(err){error(err)}
  finally {
    busy=false
    $('boardItems').innerHTML=boardItems()
    document.querySelector('[data-task="'+CSS.escape(key)+'"]')?.focus()
  }
})
$('page').addEventListener('input',change)
$('page').addEventListener('submit',e=>{
  e.preventDefault()
  execute(e.target.id,e.submitter || e.target.querySelector('.primary'))
})
document.addEventListener('visibilitychange',()=>{
  if(document.hidden && saveTimer && step<3) save().catch(error)
})
async function start() {
  const state = await api('state')
  parentFolder = state.parent
  checks = state.checks || {}
  runs = state.runs
  init(state.draft)
  run = runs.find(r=>r.id===sessionStorage.getItem('run')) || runs.find(r=>r.id===preview?.id)
  $('history').disabled=false
  show(run?4:preview?3:plan?2:0,false)
  await check()
}
start().catch(error)
