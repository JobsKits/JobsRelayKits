import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { copyFile, mkdir, mkdtemp, readFile, readdir, rm, writeFile, statfs } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { laboratory, ports } from '../../测试/平台验收/runtime.mjs'
import { platformIdentity } from '../../测试/平台验收/artifacts.mjs'
import { archive, targets } from './targets.mjs'
import { digest } from './release.mjs'

const root = fileURLToPath(new URL('../../', import.meta.url))
const { TARGET_ID: id, RUNNER_TEMP: temp, GITHUB_SHA: commit } = process.env
assert.ok(temp && targets.some(item => item.id === id))
assert.match(commit, /^[a-f0-9]{40}$/)
const host = await platformIdentity()
const [system, cpu] = id.split('-')
const distributions = { MacOS: 'macos', Windows: 'windows', Debian: 'debian', Ubuntu: 'ubuntu',
  RockyLinux: 'rocky', AlibabaCloudLinux: 'alinux' }
assert.equal(host.distribution.id, distributions[system])
assert.equal(host.cpu, cpu === 'x86_64' ? 'x64' : 'arm64')
assert.equal(host.translationDetected, false)
const work = resolve(temp)
const target = join(work, 'rust-build')
const evidence = join(work, 'evidence')
const exe = process.platform === 'win32' ? '.exe' : ''
const binaries = ['jobs-relay' + exe, 'jobs-mesh' + exe]
const full = process.env.FULL === 'true'
process.env.CARGO_TARGET_DIR = target
const cargo = (...args) => execFileSync('cargo', args, { cwd: root, stdio: 'inherit' })
const runNode = (...args) => execFileSync(process.execPath, args, { cwd: root, stdio: 'inherit' })

async function disk() {
  const space = await statfs(work)
  const mib = Math.floor(space.bavail * space.bsize / 1048576)
  console.log(id, host, 'free MiB', mib)
  assert.ok(mib >= 512, 'Not enough space to complete the current stage')
}

async function compile() {
  execFileSync('rustc', ['-vV'], { stdio: 'inherit' })
  cargo('--version')
  const relay = '代码/项目代码/relay/Cargo.toml'
  const mesh = '代码/项目代码/mesh/Cargo.toml'
  const routes = '测试/路径联调/Cargo.toml'
  for (const manifest of [relay, mesh, routes]) {
    const from = ['--manifest-path', manifest]
    cargo('fmt', ...from, '--all', '--', '--check')
    cargo('clippy', '--locked', ...from, '--all-targets', '--', '-D', 'warnings')
    if (manifest === routes) {
      cargo('build', '--locked', ...from)
    } else {
      const flags = manifest === relay ? ['--include-ignored'] : []
      cargo('test', '--locked', ...from, '--', '--test-threads=1', ...flags)
      cargo('build', '--release', '--locked', ...from)
    }
  }
}

async function traffic(bundle, scratch) {
  const lab = laboratory(scratch)
  const server = join(bundle, binaries[0])
  const config = join(scratch, 'node.json')
  const clients = full ? 8 : 4
  const packets = full ? 1000 : 120
  const stop = () => lab.interrupt()
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, stop)
  try {
    const { poolPort: _, ...settings } = await ports()
    await lab.run(server, ['init', '--config', config], settings)
    await lab.serve(server, config)
    const output = await lab.run(server, ['stress', '--config', config,
      '--clients', String(clients), '--packets', String(packets)])
    const results = output.split('\n').map(line => JSON.parse(line))
    assert.deepEqual(results.map(item => item.mode).sort(), ['tcp', 'udp'])
    for (const value of results) {
      assert.equal(value.failed, 0)
      assert.equal(value.completed, clients)
      assert.equal(value.channelRoundTripsPerPair, packets)
      assert.equal(value.scope, 'loopback')
    }
    const status = JSON.parse(await lab.run(server, ['status', '--config', config]))
    assert.equal(status.stats.drops, 0)
    assert.equal(status.stats.io_errors, 0)
    assert.equal(status.stats.allocated, clients * 4)
    assert.equal(status.stats.released, status.stats.allocated)
    assert.deepEqual([status.active, status.grants, status.reserved], [0, 0, 0])
    const route = JSON.parse(await lab.run(join(target, 'debug', 'jobs-route-lab' + exe), [config]))
    assert.ok(route.ok && route.revoked && route.echoes === 6 && route.allocationsClosed === 2)
    const report = { commit, id, results, route }
    await writeFile(join(evidence, 'traffic.json'), JSON.stringify(report, null, 2))
    console.log(id, results, 'route passed')
  } finally {
    await lab.cleanup()
    for (const signal of ['SIGINT', 'SIGTERM']) process.off(signal, stop)
  }
}

async function pack() {
  await mkdir(evidence, { recursive: true })
  const scratch = await mkdtemp(join(work, 'accept-'))
  try {
    const bundle = join(scratch, 'bundle')
    await mkdir(bundle)
    const entries = [...binaries, 'SHA256SUMS', 'BUILD.json']
    let checksums = ''
    for (const name of binaries) {
      const file = join(bundle, name)
      await copyFile(join(target, 'release', name), file)
      checksums += await digest(file) + '  ' + name + '\n'
    }
    await writeFile(join(bundle, 'SHA256SUMS'), checksums)
    const check = join(evidence, 'host.json')
    runNode('测试/平台验收/verify.mjs', bundle, '--out', check)
    const result = JSON.parse(await readFile(check, 'utf8'))
    assert.ok(result.ok && Object.values(result.checks).every(c => c.state === 'pass'))
    await traffic(bundle, scratch)
    const versions = Object.fromEntries(binaries.map(name => [name, result.artifacts[name].version]))
    const metadata = { commit, id, versions, builtAt: new Date().toISOString(), host, signedForDistribution: false }
    await writeFile(join(bundle, 'BUILD.json'), JSON.stringify(metadata, null, 2) + '\n')
    assert.deepEqual((await readdir(bundle)).sort(), [...entries].sort())
    const output = join(work, 'packages')
    await mkdir(output, { recursive: true })
    assert.deepEqual(await readdir(output), [], 'Expected a fresh output directory')
    const file = join(output, archive(id))
    const options = { cwd: bundle, stdio: 'inherit' }
    if (process.platform === 'darwin') execFileSync('zip', ['-q', '-X', file, ...entries], options)
    else execFileSync('tar', [exe ? '-acf' : '-czf', file, ...entries], options)
    const unpacked = join(scratch, 'extracted')
    await mkdir(unpacked)
    execFileSync('tar', ['-xf', file, '-C', unpacked])
    assert.deepEqual((await readdir(unpacked)).sort(), [...entries].sort())
    for (const name of entries) {
      assert.equal(await digest(join(unpacked, name)), await digest(join(bundle, name)))
    }
    console.log(archive(id), await digest(file))
  } finally {
    await rm(scratch, { recursive: true, force: true })
  }
}

await disk()
const mode = process.argv[2]
assert.ok(['compile', 'package', 'all'].includes(mode))
if (mode !== 'package') await compile()
if (mode !== 'compile') await pack()
await disk()
