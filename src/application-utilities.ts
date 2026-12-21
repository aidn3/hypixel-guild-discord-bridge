import assert from 'node:assert'
import process from 'node:process'

import { DiscordjsError, DiscordjsErrorCodes } from 'discord.js'
import type { i18n as I18n } from 'i18next'
import type { Logger } from 'log4js'

import type { MinecraftRendererType } from './application.js'
import Application from './application.js'
import { loadApplicationConfig } from './configuration-parser.js'
import { showBig } from './process-utilities.js'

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
