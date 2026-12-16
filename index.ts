import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import process from 'node:process'
import { isMainThread } from 'node:worker_threads'

createRequire(import.meta.filename)

import DefaultAxios from 'axios'
import type { i18n } from 'i18next'
import type { Logger } from 'log4js'
import Logger4js from 'log4js'

import PackageJson from './package.json' with { type: 'json' }
import type Application from './src/application.js'
import type { MinecraftRendererType } from './src/application.js'
import { loadI18 } from './src/i18next.js'
import type { ApplicationOptionsTypes } from './src/load-options.js'
import { ApplicationOptions } from './src/load-options.js'
import {
  assertValidVersion,
  createEmptyApplication,
  hookProcessSignals,
  loadLoggerConfigurations,
  parseAndValidateProcessArguments,
  startApplication,
  startSetupAndReturnAfter
} from './src/process-utilities.js'
import Duration from './src/utility/duration.js'
import { newNativeRenderer, newThreadedRenderer } from './src/utility/minecraft-renderer.js'
import { gracefullyExitProcess } from './src/utility/shared-utility.js'

assertValidVersion()

if (isMainThread) {
  process.title = PackageJson.name
  const parsedOptions = await parseAndValidateProcessArguments()

  if (parsedOptions.help) {
    // eslint-disable-next-line no-restricted-syntax
    console.log(ApplicationOptions.generateHelp())
    await gracefullyExitProcess(0)
  }

  Logger4js.configure(await loadLoggerConfigurations(parsedOptions))
  const logger = Logger4js.getLogger('Main')

  await startAsMainThread(logger, parsedOptions)
}

async function startAsMainThread(logger: Logger, parsedOptions: ApplicationOptionsTypes): Promise<void> {
  DefaultAxios.defaults.headers.common['User-Agent'] =
    `${PackageJson.name}/${PackageJson.version} (${PackageJson.repository.url})`
  DefaultAxios.defaults.timeout = Duration.seconds(30).toMilliseconds()
  DefaultAxios.defaults.maxRedirects = 10

  logger.debug('Setting up process...')

  const rootDirectory = import.meta.dirname
  let configsDirectory: string | undefined
  const context: { application: Application | undefined } = { application: undefined }
  process.on('uncaughtException', function (error) {
    logger.fatal(error)
    process.exitCode = 1
  })

  if (!parsedOptions.test && !parsedOptions.inMemory) {
    configsDirectory = path.resolve('config')
    fs.mkdirSync(configsDirectory, { recursive: true, mode: 0o700 })
    fs.chmodSync(configsDirectory, 0o700)
  }

  if (!fs.existsSync(parsedOptions.configFile) && !parsedOptions.test) {
    await startSetupAndReturnAfter(logger, parsedOptions.configFile)
  }

  hookProcessSignals(logger, context)

  logger.debug('Loading modules')
  let modules: { i18n: i18n; minecraftRenderer: MinecraftRendererType | undefined }
  if (parsedOptions.multiThread || parsedOptions.test) {
    logger.debug('Multi-Threading option enabled. Preparing...')
    modules = { i18n: await loadI18(), minecraftRenderer: await newThreadedRenderer() }
  } else {
    modules = { i18n: await loadI18(), minecraftRenderer: await newNativeRenderer() }
  }

  if (parsedOptions.test) {
    logger.warn('Argument passed to run in testing mode')
    const testApplication = createEmptyApplication(modules)
    await testApplication.shutdown()

    logger.warn('Test Loading finished.')
    logger.warn('Returning from program with exit code 0')
    await gracefullyExitProcess(0)
  }

  await startApplication(logger, modules, rootDirectory, configsDirectory, parsedOptions.configFile, context)
}
