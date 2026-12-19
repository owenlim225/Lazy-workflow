import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm, writeFile, appendFile, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createCodex, validatePlan } from '../codex.mjs'

const brief = { name: 'Exercise', problem: 'Check learning', audience: 'Students', outcome: 'Complete unaided', parent: 'PRIVATE_MACHINE_PATH' }
const task = { key: 'D1', title: 'Inventory', objective: 'Check prerequisites', acceptance: 'Known devices', evidence: 'List', dependencies: [] }
const plan = { mission: 'Teach', proof: 'One exercise', decisions: 'Select a venue', assumptions: 'Devices available',
  tasks: [task, { ...task, key: 'D2', dependencies: ['D1'] }] }

test('accepts ordered tasks and rejects incomplete, cyclic, duplicate or unknown inputs', () => {
  assert.equal(validatePlan(plan), plan)
  for (const bad of [
    { mission: '  ' }, { tasks: [] }, { tasks: [task, task] },
    { tasks: [{ ...task, dependencies: ['D2'] }, plan.tasks[1]] },
    { tasks: [task, { ...task, key: 'D2', dependencies: ['D3'] }] },
    { tasks: [{ ...task, acceptance: null }] }, { command: 'unreviewed' }
  ]) assert.throws(() => validatePlan({ ...plan, ...bad }))
})

async function fixture(t, paused = false) {
  const folder = await mkdtemp(join(tmpdir(), 'lazy-codex-test-'))
  t.after(() => rm(folder, { recursive: true, force: true }))
  const file = join(folder, 'fake.mjs')
  await writeFile(file, `
    import fs from 'node:fs'
    const args = process.argv.slice(2)
    if (args.includes('--help') || args.includes('login')) process.exit(0)
    const input = fs.readFileSync(0, 'utf8')
    if (input.includes('PRIVATE_MACHINE_PATH') || !input.includes('Complete unaided') ||
        args[args.indexOf('--sandbox') + 1] !== 'read-only') process.exit(1)
    if (args.includes('--output-schema')) {
      fs.writeFileSync(args[args.indexOf('--output-last-message') + 1], ${JSON.stringify(JSON.stringify(plan))})
    } else {
      fs.appendFileSync('starts', '1')
      console.log(JSON.stringify({ type: 'thread.started', thread_id: 'local-1' }))
      if (${paused}) process.exit(1)
      console.log(JSON.stringify({ type: 'item.completed', item: { type: 'agent_message', text: 'Working' } }))
      if (!input.includes('Revised proof')) process.exit(1)
      console.log(JSON.stringify({ type: 'item.completed', item: { type: 'agent_message', text: 'Which devices?' } }))
      console.log(JSON.stringify({ type: 'turn.completed' }))
    }
  `)
  const cli = createCodex([process.execPath, file])
  const args = { brief, folder, plan: { ...plan, proof: 'Revised proof' }, issueUrl: 'https://example.org/1',
    state: {}, save: async () => {} }
  return { cli, args, starts: () => readFile(join(folder, 'starts'), 'utf8') }
}

test('CLI receives only the brief and runs one read-only assignment using the edited proof', async t => {
  const { cli, args, starts } = await fixture(t)
  assert.equal((await cli.checkCodex()).ok, true)
  assert.deepEqual(await cli.generatePlan(brief), plan)
  const expected = { sessionId: 'local-1', result: 'Which devices?' }
  assert.deepEqual(await cli.discover(args), expected)
  assert.deepEqual(await cli.discover(args), expected)
  assert.equal(await starts(), '1')
})

test('restart after ambiguous launch recovers from completed events without a second launch', async t => {
  const { cli, args, starts } = await fixture(t, true)
  await assert.rejects(cli.discover(args), /local-1/)
  const state = structuredClone(args.state)
  const dir = state.dir
  t.after(() => rm(dir, { recursive: true, force: true }))
  await assert.rejects(cli.discover({ ...args, state }), /uncertain/)
  await appendFile(join(dir, 'session.jsonl'), '{"type":"item.completed","item":{"type":"agent_message","text":"Recovered"}}\n{"type":"turn.completed"}\n')
  assert.equal((await cli.discover({ ...args, state })).result, 'Recovered')
  assert.equal(await starts(), '1')
})
