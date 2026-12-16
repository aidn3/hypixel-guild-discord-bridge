import assert from 'node:assert'
import { mkdtemp, readFile, writeFile } from 'node:fs/promises'
import * as os from 'node:os'
import path from 'node:path'
import { isSea } from 'node:sea'
import { Worker } from 'node:worker_threads'

import type { Endpoint, Remote } from 'comlink'
// @ts-expect-error the compiled file exists but not exists in default path
import warpNodeEndpoint from 'comlink/dist/esm/node-adapter.mjs'
import type Logger4js from 'log4js'

class WorkersManager {
  private readonly codenames = new Set<string>()

  constructor(private executionFilePath: undefined | string) {}

  /**
   * Register the codename so no conflicts happen between workers during runtime
   * @param codename unique word for the worker to be called upon by the parent thread
   */
  public register(codename: string): void {
    assert.ok(!this.codenames.has(codename), `${codename} already registered`)
    this.codenames.add(codename)
  }

  public createUnrefWorker(filename: string, codename: string): Worker {
    const executionPath = this.resolvePath(filename)
    const worker = new Worker(executionPath, { workerData: codename })
    worker.unref()
    return worker
  }

  private resolvePath(filename: string): string {
    return this.executionFilePath ?? filename
  }
}

async function getExecutionPath(): Promise<string | undefined> {
  if (!isSea()) return undefined

  // controlled by rollup.config.js
  const SeaExecutionPath: string | undefined = undefined
  const alternativePath = SeaExecutionPath
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
  assert.ok(alternativePath !== undefined)

  const internalPath = path.join(import.meta.dirname, alternativePath)

  const temporaryOsPath = path.join(os.tmpdir(), 'workers')
  const temporaryDirectory = await mkdtemp(temporaryOsPath)
  const externalPath = path.resolve(path.join(temporaryDirectory, alternativePath))
  const file = await readFile(internalPath)
  await writeFile(externalPath, file)

  return externalPath
}

export const WorkersManagerInstance = new WorkersManager(await getExecutionPath())

export type LoggerTypes = Pick<Logger4js.Logger, 'trace' | 'debug' | 'info' | 'warn' | 'error' | 'fatal'>

export function forwardError(logger: Remote<LoggerTypes>): LoggerTypes {
  return {
    /* eslint-disable no-restricted-syntax */
    trace: (...logArguments) => {
      void logger.trace(...logArguments).catch(() => {
        console.error(...logArguments)
      })
    },
    debug: (...logArguments) => {
      void logger.debug(...logArguments).catch(() => {
        console.error(...logArguments)
      })
    },
    info: (...logArguments) => {
      void logger.info(...logArguments).catch(() => {
        console.error(...logArguments)
      })
    },
    warn: (...logArguments) => {
      void logger.warn(...logArguments).catch(() => {
        console.error(...logArguments)
      })
    },
    error: (...logArguments) => {
      void logger.error(...logArguments).catch(() => {
        console.error(...logArguments)
      })
    },
    fatal: (...logArguments) => {
      void logger.fatal(...logArguments).catch(() => {
        console.error(...logArguments)
      })
    }
    /* eslint-enable no-restricted-syntax */
  }
}

export function nodeEndpoint(port: Worker | MessagePort): Endpoint {
  const typedNodeEndpoint = warpNodeEndpoint as (nep: Worker | MessagePort) => Endpoint
  return typedNodeEndpoint(port)
}
