import assert from 'node:assert'
import { createReadStream, createWriteStream } from 'node:fs'
import { copyFile as copyFileAsync, mkdir, readdir } from 'node:fs/promises'
import path from 'node:path'
import { pipeline } from 'node:stream/promises'

export async function copyDirectory(source: string, destination: string) {
  const stack: [string, string][] = [[source, destination]]

  while (stack.length > 0) {
    const entry = stack.pop()
    assert.ok(entry)
    const [from, to] = entry

    await mkdir(to, { recursive: true })

    for (const entry of await readdir(from, { withFileTypes: true })) {
      const fromPath = path.join(from, entry.name)
      const toPath = path.join(to, entry.name)

      if (entry.isDirectory()) {
        stack.push([fromPath, toPath])
      } else if (entry.isFile()) {
        await copyFileSafe(fromPath, toPath)
      }
      // optionally handle entry.isSymbolicLink() with readlink/symlink
    }
  }
}

async function copyFileSafe(source: string, destination: string) {
  try {
    await copyFileAsync(source, destination)
  } catch {
    await pipeline(createReadStream(source), createWriteStream(destination))
  }
}
