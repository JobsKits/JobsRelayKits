import { execFileSync } from 'node:child_process'
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { targets } from './targets.mjs'

const images = {
  Debian: 'debian:bookworm-slim@sha256:8fc23199a66929a35c183c2592c022cd5a99f07fd512fc0e1b9cee4b7329fe2c',
  RockyLinux: 'rockylinux:9@sha256:03303863808e9cd79f0c58c833db3e5f9cde9f2abe16804a267b05dc54af86e4',
  AlibabaCloudLinux: 'alibaba-cloud-linux-3-registry.cn-hangzhou.cr.aliyuncs.com/alinux3/alinux3:3.14.1@sha256:36089366479c8e6ea40797bc527fa1bc1e3e9ebd10365e778c08ef407c9c35bd'
}

const { TARGET_ID: id, RUNNER_TEMP: temp } = process.env
assert.ok(targets.find(t => t.id === id)?.container)
const [system, cpu] = id.split('-')
assert.equal(process.platform, 'linux')
assert.equal(process.arch, cpu === 'arm64' ? 'arm64' : 'x64')
const source = fileURLToPath(new URL('../../', import.meta.url))
const sysroot = execFileSync('rustc', ['--print', 'sysroot'], { encoding: 'utf8' }).trim()
const bins = ['packages', 'evidence']
for (const dir of bins) await mkdir(join(temp, dir))
const mount = (src, dst) => ['--mount', 'type=bind,source=' + src + ',target=' + dst]
const read = (src, dst) => ['--mount', mount(src, dst)[1] + ',readonly']
// Only the two output directories are writable on the host. Cargo and test state die with the container.
execFileSync('docker', [
  'run', '--rm', '--init', '--sysctl', 'net.ipv6.conf.all.disable_ipv6=0',
  '--sysctl', 'net.ipv6.conf.lo.disable_ipv6=0',
  ...read(source, '/source'), ...read(sysroot, '/opt/rust'),
  ...read(process.execPath, '/usr/local/bin/node'),
  ...bins.flatMap(dir => mount(join(temp, dir), '/work/' + dir)),
  '-w', '/source', '-e', 'RUNNER_TEMP=/work', '-e', 'GITHUB_SHA', '-e', 'TARGET_ID', '-e', 'FULL',
  '-e', 'CARGO_INCREMENTAL=0', '-e', 'CARGO_PROFILE_TEST_DEBUG=0',
  images[system], '/bin/bash', '-euo', 'pipefail', '-c', [
    'export PATH="/opt/rust/bin:/usr/local/bin:$PATH"',
    'if command -v apt-get >/dev/null; then',
    '  apt-get update',
    '  DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends ca-certificates build-essential pkg-config git tar gzip',
    'else',
    '  if [[ $TARGET_ID == AlibabaCloudLinux-* ]]; then',
    '    sed -i -E "s#(mirrors|mirrors-[a-z0-9-]+)(-vpc)?\\.aliyun(cs)?\\.com/alinux/#mirrors.aliyun.com/alinux/#g; s#http://mirrors.aliyun.com/#https://mirrors.aliyun.com/#g" /etc/yum.repos.d/*.repo',
    '  fi',
    '  dnf -y --setopt=gpgcheck=1 install ca-certificates gcc gcc-c++ make pkgconf-pkg-config git tar gzip findutils',
    'fi',
    'node .github/Distribution/build.mjs all'
  ].join('\n')
], { stdio: 'inherit' })
