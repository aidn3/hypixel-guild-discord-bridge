/* eslint @typescript-eslint/explicit-member-accessibility: "error" */
// @typescript-eslint/explicit-member-accessibility needed since this is part of the public api

import assert from 'node:assert'
import fs from 'node:fs'
import fsAsync from 'node:fs/promises'
import path from 'node:path'
import { setImmediate } from 'node:timers/promises'

import type { Remote } from 'comlink'
import Emittery from 'emittery'
import type { i18n } from 'i18next'
import type { Logger } from 'log4js'
import Logger4js from 'log4js'

import type { ApplicationConfig } from './application-config.js'
import type { ApplicationEvents, MinecraftSendChatPriority } from './common/application-event.js'
import { InstanceSignalType } from './common/application-event.js'
import type { ChatCommandHandler, DiscordCommandHandler } from './common/commands.js'
import { ConnectableInstance, Status } from './common/connectable-instance.js'
import PluginInstance from './common/plugin-instance.js'
import UnexpectedErrorHandler from './common/unexpected-error-handler.js'
import { Core } from './core/core.js'
import type { Hypixel } from './core/hypixel/hypixel.js'
import { ApplicationLanguages, LanguageConfigurations } from './core/language-configurations.js'
import type { Urchin } from './core/urchin/urchin.js'
import type { MojangApi } from './core/users/mojang.js'
import { DiscordRoles } from './features/discord-roles/discord-roles.js'
import { Economy } from './features/economy/economy.js'
import { History } from './features/history/history.js'
import { MinecraftActionButtons } from './features/minecraft-actions/minecraft-action-buttons.js'
import { MinecraftGuildsManager } from './features/minecraft-guilds/minecraft-guilds-manager.js'
import { MinecraftStatus } from './features/minecraft-status/minecraft-status.js'
import { SpontaneousEvents } from './features/spontaneous-events/spontaneous-events.js'
import AutoRestart from './instance/auto-restart.js'
import { CommandsInstance } from './instance/commands/commands-instance.js'
import DiscordInstance from './instance/discord/discord-instance.js'
import { PluginsManager } from './instance/features/plugins-manager.js'
import MetricsInstance from './instance/metrics/metrics-instance.js'
import MinecraftInstance from './instance/minecraft/minecraft-instance.js'
import { MinecraftManager } from './instance/minecraft/minecraft-manager.js'
import PrometheusInstance from './instance/prometheus/prometheus-instance.js'
import { SkyblockReminders } from './instance/skyblock-reminders.js'
import Duration from './utility/duration.js'
import type { IMinecraftRenderer } from './utility/minecraft-renderer.js'
import { setIntervalAsync } from './utility/scheduling.js'
import { gracefullyExitProcess, sleep } from './utility/shared-utility.js'

export default class Application extends Emittery<ApplicationEvents> {
  private static readonly BackupMaxLife = Duration.days(60)

  private readonly hypixelApi: Hypixel
  public readonly mojangApi: MojangApi
  public readonly urchinApi: Urchin | undefined
  public readonly i18n: i18n
  public readonly minecraftRenderer: MinecraftRendererType

  private readonly logger: Logger
  private readonly errorHandler: UnexpectedErrorHandler
  private readonly shutdownListeners: (() => void)[] = []

  private readonly rootDirectory
  private readonly configsDirectory: string | undefined
  private readonly backupDirectory
  private readonly config: Readonly<ApplicationConfig>

  public readonly discordInstance: DiscordInstance
  public readonly minecraftManager: MinecraftManager
  public readonly pluginsManager: PluginsManager
  public readonly commandsInstance: CommandsInstance
  public readonly core: Core
  private readonly prometheusInstance: PrometheusInstance | undefined
  private readonly metricsInstance: MetricsInstance

  public readonly history: History
  public readonly minecraftGuildsManager: MinecraftGuildsManager
  public readonly minecraftActionButtons: MinecraftActionButtons
  public readonly minecraftStatus: MinecraftStatus
  private readonly discordRoles: DiscordRoles
  public readonly economy: Economy
  private readonly skyblockReminders: SkyblockReminders
  private readonly spontaneousEvents: SpontaneousEvents
  private readonly autoRestart: AutoRestart

  private lastInstanceId = 0

  public constructor(
    config: ApplicationConfig,
    rootDirectory: string | undefined,
    configsDirectory: string | undefined,
    modules: { i18n: i18n; minecraftRenderer: MinecraftRendererType }
  ) {
    super()

    this.logger = Logger4js.getLogger('Application')
    this.errorHandler = new UnexpectedErrorHandler(this.logger)
    this.logger.trace('Application initiating')

    this.config = config
    this.configsDirectory = configsDirectory
    this.rootDirectory = rootDirectory

    this.i18n = modules.i18n
    this.minecraftRenderer = modules.minecraftRenderer

    if (configsDirectory === undefined) {
      this.backupDirectory = undefined
    } else {
      this.backupDirectory = path.join(configsDirectory, 'backup')
      fs.mkdirSync(this.backupDirectory, { recursive: true })
    }

    this.core = new Core(this, config.general.hypixelApiKey, config.general.urchinApiKey)
    this.hypixelApi = this.core.hypixelApi
    this.mojangApi = this.core.mojangApi
    this.urchinApi = this.core.urchinApi

    let selectedLanguage = this.core.languageConfigurations.getLanguage()
    if (!Object.values(ApplicationLanguages).includes(selectedLanguage)) {
      this.logger.warn(`Saved language '${selectedLanguage}' is not supported.`)
      this.logger.info(`Switching to default language '${LanguageConfigurations.DefaultLanguage}'.`)

      selectedLanguage = LanguageConfigurations.DefaultLanguage
    }
    this.changeLanguage(selectedLanguage)

    this.discordInstance = new DiscordInstance(this, this.config.discord)

    this.minecraftManager = new MinecraftManager(this)
    this.minecraftManager.loadInstances()

    this.pluginsManager = new PluginsManager(this)

    this.prometheusInstance = this.config.prometheus.enabled
      ? new PrometheusInstance(this, this.config.prometheus)
      : undefined
    this.metricsInstance = new MetricsInstance(this)
    this.commandsInstance = new CommandsInstance(this)

    this.history = new History(this)
    this.economy = new Economy(this)
    this.minecraftGuildsManager = new MinecraftGuildsManager(this, this.core.getSqliteManager())
    this.minecraftActionButtons = new MinecraftActionButtons(this, this.core.getSqliteManager())
    this.minecraftStatus = new MinecraftStatus(this, this.core.getSqliteManager())
    this.discordRoles = new DiscordRoles(this)
    this.skyblockReminders = new SkyblockReminders(this)
    this.spontaneousEvents = new SpontaneousEvents(this)
    this.autoRestart = new AutoRestart(this)

    void this.cleanBackup().catch(this.errorHandler.promiseCatch('cleaning old backups'))
    setIntervalAsync(() => this.cleanBackup(), {
      errorHandler: this.errorHandler.promiseCatch('cleaning old backups'),
      delay: Duration.days(1),
      abortSignal: undefined
    })
  }

  private async cleanBackup(): Promise<void> {
    if (this.backupDirectory === undefined) return

    const files = await fsAsync.readdir(this.backupDirectory, { withFileTypes: true })
    const oldestTime = Date.now() - Application.BackupMaxLife.toMilliseconds()

    for (const file of files) {
      if (!file.isFile()) continue
      const filePath = path.join(this.backupDirectory, file.name)
      const fileStats = await fsAsync.stat(filePath)
      if (fileStats.mtimeMs < oldestTime) {
        this.logger.debug(`Deleting old backup file: ${filePath}`)
        await fsAsync.rm(filePath)
      }
    }
  }

  public hypixel(): Hypixel | undefined {
    return this.hypixelApi.valid() ? this.hypixelApi : undefined
  }

  public getConfigFilePath(filename: string): string | undefined {
    if (this.configsDirectory === undefined) return undefined
    return path.resolve(this.configsDirectory, path.basename(filename))
  }

  public getBackupPath(name: string): string | undefined {
    assert.ok(name.length > 0, "'name' must not be empty")
    if (this.backupDirectory === undefined) return

    const MaxTries = 3
    for (let tryCount = 0; tryCount < MaxTries; tryCount++) {
      const currentTime = Date.now()

      const basename = path.basename(name)
      const extension = path.extname(basename)
      const fileName = basename.slice(0, basename.length - extension.length)
      const fullName = `${fileName}-${currentTime}${extension}`

      const fullPath = path.join(this.backupDirectory, fullName)
      if (fs.existsSync(fullPath)) continue
      return fullPath
    }

    throw new Error(`could not find viable backup path for '${name}'.`)
  }

  public registerChatCommand(command: ChatCommandHandler): void {
    this.commandsInstance.addCommand(command)
  }

  public registerDiscordCommand(command: DiscordCommandHandler): void {
    this.discordInstance.commandsManager.commands.set(command.getCommandBuilder().name, command)
  }

  public addShutdownListener(listener: () => void): void {
    this.shutdownListeners.push(listener)
  }

  public changeLanguage(language: ApplicationLanguages): void {
    assert.ok(language)
    assert.ok(Object.values(ApplicationLanguages).includes(language), `Language not supported: ${language}`)
    const languageName = Object.entries(ApplicationLanguages).find(([, value]) => value === language)?.[0]
    assert.ok(languageName !== undefined, `Language ${languageName} is somehow not defined??`)

    this.core.languageConfigurations.setLanguage(language)
    void this.i18n
      .changeLanguage(language)
      .then(() => {
        this.logger.info(`Language changed successfully to ${languageName}.`)
      })
      .catch(this.errorHandler.promiseCatch(`changing language to ${languageName}`))
  }

  public async start(): Promise<void> {
    this.core.awaitReady()
    if (this.rootDirectory !== undefined) await this.pluginsManager.loadPlugins(this.rootDirectory)

    for (const instance of this.getAllInstances()) {
      // must cast first before using due to typescript limitation
      // https://github.com/microsoft/TypeScript/issues/30650#issuecomment-486680485
      const checkedInstance = instance

      if (checkedInstance instanceof MetricsInstance) {
        if (this.config.general.shareMetrics) {
          await checkedInstance.connect()
        }
      } else if (checkedInstance instanceof MinecraftInstance) {
        this.logger.debug(`Connecting Minecraft instance ${checkedInstance.getLogName()}`)
        await checkedInstance.connect()
      } else if (checkedInstance instanceof ConnectableInstance) {
        this.logger.debug(`Connecting instance id=${checkedInstance.instanceId}`)
        await checkedInstance.connect()
      } else if (instance instanceof PluginInstance) {
        this.logger.debug(`Signaling plugin instance ${instance.getLogName()}`)
        await instance.onReady()
      }
    }
  }

  public async shutdown(): Promise<void> {
    for (const instance of this.getAllInstances().toReversed()) {
      // reversed to go backward of `start()`
      if (instance instanceof ConnectableInstance && instance.currentStatus() !== Status.Fresh) {
        this.logger.debug(`Disconnecting instance ${instance.getLogName()}`)
        await instance.disconnect()
      }
    }

    // wait till next cycle to let all events flush out
    // This might not be needed if events can be sent with async/await
    await setImmediate()

    for (const shutdownListener of this.shutdownListeners.toReversed()) {
      shutdownListener()
    }
  }

  /**
   * Send chat/command via Minecraft instance
   *
   * @param instances The instance names to send the command through.
   * @param priority See {@link MinecraftSendChatPriority}
   * @param eventId
   * @param command The command to send
   */
  public async sendMinecraft(
    instances: MinecraftInstance[],
    priority: MinecraftSendChatPriority,
    eventId: string | undefined,
    command: string
  ): Promise<void> {
    const tasks = []
    for (const instance of instances) {
      tasks.push(instance.send(command, priority, eventId))
    }
    await Promise.all(tasks)
  }

  public async signalApplication(type: InstanceSignalType): Promise<void> {
    this.logger.info('Shutdown signal has been received. Shutting down this node.')

    if (type === InstanceSignalType.Restart) {
      this.logger.info('Node should auto restart if a process monitor service is used.')
    }

    this.logger.info('Waiting 5 seconds for other nodes to receive the signal before shutting down.')
    await sleep(5000)
      .then(() => {
        this.logger.debug('shutting down application')
        return this.shutdown()
      })
      .then(() => gracefullyExitProcess(2))
      .catch(this.errorHandler.promiseCatch('shutting down application with instanceSignal'))
  }

  public generateNewInstanceId() {
    return this.lastInstanceId++
  }

  private getAllInstances() {
    return [
      ...this.pluginsManager.getAllInstances(),
      this.core,

      this.discordInstance, // discord second to send any notification about connecting

      this.history,
      this.economy,
      this.minecraftGuildsManager,
      this.minecraftActionButtons,
      this.prometheusInstance,
      this.metricsInstance,
      this.commandsInstance,
      ...this.minecraftManager.getAllInstances(),
      this.discordRoles,
      this.skyblockReminders,
      this.spontaneousEvents,
      this.autoRestart
    ].filter((instance) => instance != undefined)
  }
}

export type MinecraftRendererType = Remote<IMinecraftRenderer> | IMinecraftRenderer | undefined
