import { readFile, appendFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { targets, archive } from './targets.mjs'
import { inventory } from './release.mjs'

const expected = inventory(JSON.parse(await readFile(new URL('assets.json', import.meta.url), 'utf8')))
assert.deepEqual(inventory(targets.map(t => archive(t.id))), expected)
const full = process.env.FULL === 'true'
const selected = targets.filter(target => full || target.basic)
assert.ok(selected.length >= 3)
if (full) {
  assert.equal(selected.length, 11)
  const tag = process.env.GITHUB_REF_TYPE === 'tag' ? process.env.GITHUB_REF_NAME : JSON.parse(await readFile(process.env.GITHUB_EVENT_PATH, 'utf8')).inputs?.tag
  for (const crate of ['mesh', 'relay']) {
    const source = await readFile(new URL('../../代码/项目代码/' + crate + '/Cargo.toml', import.meta.url), 'utf8')
    const version = source.match(/^version\s*=\s*"([^"]+)"/m)?.[1]
    assert.ok(version && tag && (tag === 'v' + version || tag.startsWith('v' + version + '-')), 'Tag does not match ' + crate)
  }
}
await appendFile(process.env.GITHUB_OUTPUT, 'targets=' + JSON.stringify(selected) + '\n')
