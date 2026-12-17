import assert from 'node:assert'
import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'

import { satisfies } from 'compare-versions'
import type { Configuration, Logger } from 'log4js'

import PackageJson from '../package.json' with { type: 'json' }
import { startCreateConfigurations } from '../setup.js'

import type Application from './application.js'
import type { ApplicationOptionsTypes } from './load-options.js'
import { ApplicationOptions } from './load-options.js'
import { gracefullyExitProcess } from './utility/shared-utility.js'

export function assertValidVersion(): void {
  const requiredNodeVersion = PackageJson.engines.node
  const actualNodeVersion = process.versions.node
  if (!satisfies(actualNodeVersion, requiredNodeVersion)) {
    // eslint-disable-next-line no-restricted-syntax
    console.error(
      `Application can not start due to Node.js being outdated.\n` +
        `This application depends on Node.js to work.\n` +
        `Please update Node.js before trying to launch the application again.\n` +
        'You can download Node.js latest version here: https://nodejs.org/en/download\n' +
        `Current version: ${actualNodeVersion}, Required version: ${requiredNodeVersion}`
    )
    process.exit(1)
  }
}

export async function startSetupAndReturnAfter(logger: Logger, configFile: string): Promise<void> {
  logger.warn(`File ${configFile} does not exist.`)
  logger.warn(`You can rename config_example.yaml to config.yaml and use it as the configuration file.`)
  logger.warn(`If this is the first time running the application, please read README.md before proceeding.`)
  logger.warn('A wizard guide will be started to create the configuration file...')

  //await setImmediate() // wait for logs flush
  try {
    await startCreateConfigurations(logger)
  } catch (error: unknown) {
    if (error instanceof Error && error.name === 'AbortError') logger.error(error.message)
    else logger.error(error)

    await gracefullyExitProcess(1)
  }

  logger.info('Wizard guide has finished. Back to starting up the application...')
}

export async function parseAndValidateProcessArguments(): Promise<ApplicationOptionsTypes> {
  try {
    return ApplicationOptions.parseArgv(process.argv)
  } catch (error: unknown) {
    if (Error.isError(error)) {
      // eslint-disable-next-line no-restricted-syntax
      console.error(error.message) // show parsing message
      await gracefullyExitProcess(1)
    }

    throw error
  }
}

export function hookProcessSignals(logger: Logger, liveComponents: { application: Application | undefined }) {
  const MaxShutdownSignals = 5
  let shutdownSignals = 0

  function startShutdown(signal: string) {
    const application = liveComponents.application
    shutdownSignals++

    if (shutdownSignals >= MaxShutdownSignals) {
      process.exit(1)
    } else if (shutdownSignals >= 2) {
      logger.warn(`Process has caught ${signal} signal. Already shutting down. Wait!!`)
      return
    } else {
      logger.info(`Process has caught ${signal} signal.`)
      if (application === undefined) {
        void gracefullyExitProcess(0).catch(() => {
          process.exit(1)
        })
      } else {
        logger.debug('Shutting down application')
        void application
          .shutdown()
          .then(() => {
            logger.info('Finished shutting down application. Good bye.')
            return gracefullyExitProcess(0)
          })
          .catch(() => {
            process.exit(1)
          })
      }
    }
  }

  process.on('SIGTERM', (signal) => {
    startShutdown(signal)
  })
  process.on('SIGINT', (signal) => {
    startShutdown(signal)
  })
}

export async function loadLoggerConfigurations(options: ApplicationOptionsTypes): Promise<Configuration> {
  if (options.loggerOptionsPath) {
    if (!fs.existsSync(options.loggerOptionsPath)) {
      showBig(
        ['Invalid logging configuration file path', `given: ${options.loggerOptionsPath}`, 'file must exist!'],
        (message) => {
          // eslint-disable-next-line no-restricted-syntax
          console.error(message)
        }
      )
      await gracefullyExitProcess(1)
    }

    const fileStats = fs.statSync(options.loggerOptionsPath)
    if (!fileStats.isFile()) {
      showBig(
        ['Invalid logging configuration file path', `given: ${options.loggerOptionsPath}`, 'path must be a file!'],
        (message) => {
          // eslint-disable-next-line no-restricted-syntax
          console.error(message)
        }
      )
      await gracefullyExitProcess(1)
    }

    const configurationRaw = fs.readFileSync(options.loggerOptionsPath, 'utf8')
    return JSON.parse(configurationRaw) as Configuration
  }

  const configuration = {
    appenders: {
      logs: { type: 'dateFile', filename: './logs/logs.log', pattern: 'yyyy-MM-dd', compress: true, numBackups: 365 },
      out: { type: 'stdout' },
      controlledOut: { type: 'logLevelFilter', appender: 'out', level: 'error' }
    },
    categories: {
      default: { level: 'trace', appenders: ['controlledOut'] }
    }
  } satisfies Configuration

  if (!options.noLogFiles && !options.test) {
    const LogsDirectory = path.resolve('logs')
    fs.mkdirSync(LogsDirectory, { recursive: true, mode: 0o700 })
    fs.chmodSync(LogsDirectory, 0o700)

    configuration.categories.default.appenders.push('logs')
  }

  switch (options.log) {
    case 'verbose': {
      configuration.appenders.controlledOut.level = 'trace'
      break
    }
    case 'warn': {
      configuration.appenders.controlledOut.level = 'warn'
      break
    }
    default: {
      options.log satisfies never
      // eslint-disable-next-line @typescript-eslint/restrict-template-expressions
      assert.fail(`unknown log option: ${options.log}`)
    }
  }

  return configuration
}

export function showBig(messages: string[], loggerLevel: (message: string) => void) {
  const longestMessage = Math.max(...messages.map((part) => part.length))
  const title = messages.shift()
  assert.ok(title !== undefined)

  loggerLevel('='.repeat(longestMessage + 4))
  const freeSpace = longestMessage - title.length
  loggerLevel('| ' + ' '.repeat(Math.ceil(freeSpace / 2)) + title + ' '.repeat(Math.floor(freeSpace / 2)) + ' |')
  loggerLevel('| ' + ' '.repeat(longestMessage) + ' |')

  for (const message of messages) {
    loggerLevel('| ' + message + ' '.repeat(longestMessage - message.length) + ' |')
  }
  loggerLevel('='.repeat(longestMessage + 4))
}
