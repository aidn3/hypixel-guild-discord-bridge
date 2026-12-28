/* eslint-disable @typescript-eslint/naming-convention */
import assert from 'node:assert'
import { createWriteStream, existsSync, writeFileSync, type WriteStream } from 'node:fs'
import { mkdir } from 'node:fs/promises'
import path from 'node:path'
import * as stream from 'node:stream'
import { promisify } from 'node:util'

const finished = promisify(stream.finished)

import AdmZip from 'adm-zip'
import axios from 'axios'
import picomatch from 'picomatch'
import Shelljs from 'shelljs'
import { list } from 'tar'

import PackageJson from '../package.json' with { type: 'json' }

Shelljs.cd('/workspaces/hypixel-guild-discord-bridge')

Shelljs.echo('deleting old cache')
Shelljs.rm('-rf', 'build/src')
Shelljs.rm('-rf', 'build/dist')
Shelljs.rm('-rf', 'build/tmp')
Shelljs.rm('-f', 'build/vfs.zip')

await mkdir('build/src', { recursive: true })
await mkdir('build/node', { recursive: true })
await mkdir('build/dist', { recursive: true })
await mkdir('build/tmp', { recursive: true })

Shelljs.echo('compiling and rolling up the source code')
Shelljs.exec('npx rollup --config rollup.config.js --validate --failAfterWarnings --logLevel debug')

Shelljs.cd(`build/src`)
Shelljs.echo('creating bundle artifact')
await createZip(`../dist/${PackageJson.name}-${PackageJson.version}.zip`, '.', ['./node_modules/!*'])

Shelljs.echo('downloading dependencies')
Shelljs.exec('npm ci --omit=dev --ignore-scripts --verbose')

Shelljs.echo('creating virtual file system')
await createZip('../vfs.zip', '.', ['vfs.zip'])

Shelljs.cd('..')

const NodeVersion = '26.15.0'

const targets: {
  os: string
  arch: string
  downloadExtension: 'zip' | 'tar.gz'
  executable: string
  suffix: string
}[] = [
  { os: 'win', arch: 'x64', downloadExtension: 'zip', executable: 'node.exe', suffix: '.exe' },
  { os: 'linux', arch: 'x64', downloadExtension: 'tar.gz', executable: 'bin/node', suffix: '' }
]
for (const target of targets) {
  Shelljs.echo(`downloading executable for ${target.os}-${target.arch}`)

  const executablePath = await downloadAndExtractNode(
    NodeVersion,
    target.os,
    target.arch,
    target.downloadExtension,
    target.executable,
    'node',
    'tmp'
  )

  Shelljs.echo(`creating artifact for ${target.os}-${target.arch}`)
  const fullName = `${PackageJson.name}-${PackageJson.version}-${target.os}-${target.arch}${target.suffix}`

  const seaConfig = {
    main: './src/main.mjs',
    mainFormat: 'module',
    useVfs: true,
    vfsArchive: 'vfs.zip',
    disableExperimentalSEAWarning: true,
    execArgv: ['--no-warnings', '--no-deprecation'],
    executable: executablePath,
    output: path.join('dist', fullName)
  }
  const seaPath = path.join(path.dirname(executablePath), path.basename(executablePath) + '.json')
  writeFileSync(seaPath, JSON.stringify(seaConfig, undefined, 2))

  Shelljs.exec(`node --build-sea ${seaPath}`)
}

Shelljs.echo('done')

async function createZip(destination: string, include: string, exclude: string[]) {
  const excludePatterns = exclude.map((pattern) => picomatch(pattern))
  const zip = new AdmZip()

  zip.addLocalFolder(include, '', (entry) => !excludePatterns.some((pattern) => pattern(entry)))
  await zip.writeZipPromise(destination, { overwrite: true })
}

async function downloadAndExtractNode(
  version: string,
  os: string,
  arch: string,
  downloadExtension: 'zip' | 'tar.gz',
  executable: string,
  downloadDirectory: string,
  extractDirectory: string
): Promise<string> {
  const fullName = `node-v${version}-${os}-${arch}`
  const fullNameWithExtension = `${fullName}.${downloadExtension}`
  const downloadUrl = `https://nodejs.org/download/release/v${version}/${fullNameWithExtension}`
  const downloadTarget = path.join(downloadDirectory, fullNameWithExtension)
  const executableExtension = executable.split('.').slice(1).join('.')
  const effectiveExecutableExtension = executableExtension.length > 0 ? `.${executableExtension}` : ''
  const executableName = `${fullName}${effectiveExecutableExtension}`

  await downloadFile(downloadUrl, downloadTarget)

  const executablePath = path.join(fullName, executable)
  const targetPath = path.join(extractDirectory, executableName)
  switch (downloadExtension) {
    case 'zip': {
      const zip = new AdmZip(downloadTarget)
      zip.extractEntryTo(executablePath, extractDirectory, false, true, false, executableName)
      break
    }
    case 'tar.gz': {
      await list({
        file: downloadTarget,
        onEntry: async (entry) => {
          if (entry.path !== executablePath) return
          const bytes = await entry.bytes()
          writeFileSync(targetPath, bytes)
        }
      })
      break
    }
    default: {
      downloadExtension satisfies never
      assert.fail(`unknown download extension ${executableExtension}`)
    }
  }

  return targetPath
}

async function downloadFile(url: string, destination: string) {
  if (existsSync(destination)) {
    Shelljs.echo('file already exists. skipping downloading')
    return
  }

  Shelljs.echo(`[download] downloading ${url}`)
  const response = await axios<{ pipe: (stream: WriteStream) => Promise<unknown> }>({
    method: 'GET',
    url: url,
    responseType: 'stream',
    onDownloadProgress: (event) => {
      const progress = event.progress
      const total = event.total
      const rate = event.rate
      const downloaded = event.loaded
      if (progress != undefined && total != undefined && rate != undefined) {
        Shelljs.echo(`[download] ${downloaded}/${total} ${(progress * 100).toFixed(2)}% ${rate}/s`)
      }
    }
  })

  const writer = createWriteStream(destination)
  await response.data.pipe(writer)

  return finished(writer)
}
