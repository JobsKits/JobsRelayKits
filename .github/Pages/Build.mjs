import { lstatSync, readdirSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../../', import.meta.url))
const site = join(root, 'Build/Website')
const output = resolve(process.argv[2])
// 从空目录开始，只有公开资源可以进入 Pages 制品。
mkdirSync(output)
const files = [
  'index.html',
  'icon.svg',
  'licenses.txt',
]

const generated = readdirSync(site)
for (const pattern of [
  /^app-[A-Z0-9]{8}\.js$/, /^scene-[A-Z0-9]{8}\.js$/, /^style-[A-Z0-9]{8}\.css$/,
  /^diagram-\d+\.mmd$/, /^\d{4}-\d{2}-\d{2}\.json$/,
]) {
  const matches = generated.filter(name => pattern.test(name))
  if (!matches.length) throw new Error('Missing site asset matching ' + pattern)
  files.push(...matches)
}
files.push(...generated.filter(name => /^chunk-[A-Z0-9]{8}\.js$/.test(name)))

for (const file of files) {
  const path = join(site, file)
  if (realpathSync(path) !== path || !lstatSync(path).isFile()) throw new Error('Invalid site file ' + file)
  const destination = join(output, file)
  mkdirSync(dirname(destination), { recursive: true })
  const data = readFileSync(path)
  if (!data.length) throw new Error('Empty site file ' + file)
  writeFileSync(destination, data, { flag: 'wx' })
}
