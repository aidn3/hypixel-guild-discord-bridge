import assert from 'node:assert'
import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'

import { satisfies } from 'compare-versions'
import { DiscordjsError, DiscordjsErrorCodes } from 'discord.js'
import type { i18n as I18n } from 'i18next'
import type { Configuration, Logger } from 'log4js'

import PackageJson from '../package.json' with { type: 'json' }
import { startCreateConfigurations } from '../setup.js'

import type { MinecraftRendererType } from './application.js'
import Application from './application.js'
import { loadApplicationConfig } from './configuration-parser.js'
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

export function createEmptyApplication(modules: { i18n: I18n; minecraftRenderer: MinecraftRendererType }): Application {
  return new Application(
    {
      version: 2,
      general: { hypixelApiKey: '', shareMetrics: false },
      discord: { key: '', adminIds: [] },
      prometheus: { enabled: false, port: 0, prefix: '' }
    },
    undefined,
    undefined,
    modules
  )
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

export function parseApplicationError(
  logger: Logger,
  error: unknown
): { messages: string[]; loggerLevel: (message: string) => void } | undefined {
  if (error instanceof DiscordjsError && error.code === DiscordjsErrorCodes.TokenInvalid) {
    return {
      messages: [
        'Invalid Discord Token',
        '- Go to https://discord.com/developers/applications',
        '- Create new Discord bot by pressing "New Application" ',
        '- On the left menu, choose "Bot"',
        '- Go to "Privileged Gateway Intents" section',
        '- Enable the following intents: "Server Members Intent", "Message Content Intent"',
        '- After that, go to "Token" section on the page and press "Reset Token".',
        '  A token will be generated, treat it like a password!',
        '- Copy the token and put it inside "config.yaml" file here.',
        '  The token goes in "discord" section "key" field. ',
        '  Make sure the token is surrounded by double quotes "like this"!',
        '- Then restart the application to try again'
      ],
      loggerLevel: (message) => {
        logger.error(message)
      }
    }
  } else if (error instanceof Error && error.message.includes('Used disallowed intents')) {
    return {
      messages: [
        'Missing Discord Bot Intents',
        '- Go to https://discord.com/developers/applications',
        '- Select the discord bot name',
        '- On the left menu, choose "Bot"',
        '- Go to "Privileged Gateway Intents" section',
        '- Enable the following intents: "Server Members Intent", "Message Content Intent"',
        '- Then restart the application to try again'
      ],
      loggerLevel: (message) => {
        logger.error(message)
      }
    }
  }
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

export async function startApplication(
  logger: Logger,
  modules: { i18n: I18n; minecraftRenderer: MinecraftRendererType },
  rootDirectory: string | undefined,
  configsDirectory: string | undefined,
  configFile: string,
  applicationReference: { application: Application | undefined }
): Promise<Application> {
  let applicationLoaded = false
  let finalMessage: { messages: string[]; loggerLevel: (message: string) => void } | undefined
  try {
    logger.debug('Loading configurations')
    const configurations = loadApplicationConfig(configFile)

    const application = new Application(configurations, rootDirectory, configsDirectory, modules)
    applicationReference.application = application
    applicationLoaded = true

    await application.start()
    logger.info('App is connected')
    return application
  } catch (error: unknown) {
    logger.fatal('Encountered an error during the application initiation phase', error)
    finalMessage = parseApplicationError(logger, error)

    if (applicationLoaded) {
      try {
        assert.ok(applicationReference.application !== undefined)
        logger.warn('Since application has already began its starting sequence, a graceful shutdown will be attempted.')
        await applicationReference.application.shutdown()
      } catch (error) {
        logger.error('Failed the shutting down sequence as well.', error)
      }
    }

    logger.fatal('stopping the process for the controller to restart this node...')
    if (finalMessage !== undefined) {
      showBig(finalMessage.messages, finalMessage.loggerLevel)
    }
    process.exit(1)
  }
}
