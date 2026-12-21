export const targets = [
  {
    "id": "Ubuntu-x86_64",
    "runner": "ubuntu-24.04",
    "container": false,
    "basic": true
  },
  {
    "id": "MacOS-arm64",
    "runner": "macos-15",
    "container": false,
    "basic": true
  },
  {
    "id": "Windows-x86_64",
    "runner": "windows-2025",
    "container": false,
    "basic": true
  },
  {
    "id": "MacOS-x86_64",
    "runner": "macos-15-intel",
    "container": false,
    "basic": false
  },
  {
    "id": "Ubuntu-arm64",
    "runner": "ubuntu-24.04-arm",
    "container": false,
    "basic": false
  },
  {
    "id": "Debian-x86_64",
    "runner": "ubuntu-24.04",
    "container": true,
    "basic": false
  },
  {
    "id": "Debian-arm64",
    "runner": "ubuntu-24.04-arm",
    "container": true,
    "basic": false
  },
  {
    "id": "RockyLinux-x86_64",
    "runner": "ubuntu-24.04",
    "container": true,
    "basic": false
  },
  {
    "id": "RockyLinux-arm64",
    "runner": "ubuntu-24.04-arm",
    "container": true,
    "basic": false
  },
  {
    "id": "AlibabaCloudLinux-x86_64",
    "runner": "ubuntu-24.04",
    "container": true,
    "basic": false
  },
  {
    "id": "AlibabaCloudLinux-arm64",
    "runner": "ubuntu-24.04-arm",
    "container": true,
    "basic": false
  }
]
export function archive(id) {
  return 'JobsRelayKits-' + id + (id.startsWith('MacOS-') || id.startsWith('Windows-') ? '.zip' : '.tar.gz')
}
