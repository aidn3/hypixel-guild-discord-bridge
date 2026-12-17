import assert from 'node:assert'
import { rm, stat } from 'node:fs/promises'
import * as os from 'node:os'
import path from 'node:path'
import { isSea } from 'node:sea'
import { isMainThread, Worker } from 'node:worker_threads'

import type { Endpoint, Remote } from 'comlink'
// @ts-expect-error the compiled file exists but not exists in default path
import warpNodeEndpoint from 'comlink/dist/esm/node-adapter.mjs'
import type Logger4js from 'log4js'

import PackageJson from '../package.json' with { type: 'json' }

import { showBig } from './process-utilities.js'
import { copyDirectory } from './utility/files.js'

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

  try {
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
    assert.ok(alternativePath !== undefined)

    const temporaryDirectory = path.join(os.tmpdir(), `${PackageJson.name}-workers`)
    const executionPath = path.join(temporaryDirectory, alternativePath)

    if (!isMainThread) {
      const fileStats = await stat(executionPath)
      assert.ok(fileStats.isFile(), JSON.stringify(fileStats))
      return executionPath
    }

    await rm(temporaryDirectory, { recursive: true, force: true })

    const internalPath = path.join(import.meta.dirname)
    await copyDirectory(internalPath, temporaryDirectory)

    const executionStats = await stat(executionPath)
    assert.ok(executionStats.isFile())

    return executionPath
  } catch (error: unknown) {
    // eslint-disable-next-line no-restricted-syntax
    console.error(error)
    showBig(
      [
        'Failed Extracting Executable',
        'This is a fatal error that has not been accounted for.',
        'Possible reasons:',
        '- Operating system or the hardware not supported',
        '- Executable is corrupted',
        '- Executable was not packed correctly',
        '- Unique settings in the system is preventing the executable from extracting itself',
        'Contact the developers with the error above this message for more help.'
      ],
      (message) => {
        // eslint-disable-next-line no-restricted-syntax
        console.log(message)
      }
    )
  }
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
