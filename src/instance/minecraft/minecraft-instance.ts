import assert from 'node:assert'

import Emittery from 'emittery'
import { states } from 'minecraft-protocol'

import type Application from '../../application.js'
import type { ChannelType } from '../../common/application-event.js'
import {
  InstanceMessageType,
  InstanceReactiveType,
  InstanceSignalType,
  MinecraftSendChatPriority
} from '../../common/application-event.js'
import { ConnectableInstance, Status } from '../../common/connectable-instance.js'
import type { DisplayableInstance } from '../../common/instance.js'
import type { Timeout } from '../../utility/timeout.js'

import ChatManager from './chat-manager.js'
import MessageAssociation from './common/message-association.js'
import { CommandType, SendQueue } from './common/send-queue.js'
import { GuildManager } from './guild-manager.js'
import GameTogglesHandler from './handlers/game-toggles-handler.js'
import LimboHandler from './handlers/limbo-handler.js'
import PlayerMuted from './handlers/player-muted.js'
import PunishmentHandler from './handlers/punishment-handler.js'
import Reaction from './handlers/reaction.js'
import SelfbroadcastHandler from './handlers/selfbroadcast-handler.js'
import StateHandler, { QuitOwnVolition } from './handlers/state-handler.js'
import MinecraftBridge from './minecraft-bridge.js'
import type { MinecraftEvents } from './minecraft-thread.js'
import { ThreadConnection } from './thread-connection.js'

export default class MinecraftInstance extends ConnectableInstance implements DisplayableInstance {
  public readonly guildManager: GuildManager

  private readonly clientEvents = new Emittery<FromFunctions<MinecraftEvents>>()
  private connection: ThreadConnection | undefined

  private stateHandler: StateHandler

  private selfbroadcastHandler: SelfbroadcastHandler
  private chatManager: ChatManager
  private punishmentHandler: PunishmentHandler
  private gameToggle: GameTogglesHandler
  private reactionHandler: Reaction
  private playerMuted: PlayerMuted
  private limboHandler: LimboHandler
  private readonly messageAssociation: MessageAssociation

  private readonly bridge: MinecraftBridge
  private readonly sendQueue: SendQueue

  private readonly name: string

  constructor(app: Application, name: string) {
    super(app, `minecraft/${name}`)

    this.name = name

    this.messageAssociation = new MessageAssociation()
    this.bridge = new MinecraftBridge(
      app,
      this,
      this.logger,
      this.errorHandler,
      this.abortController.signal,
      this.messageAssociation
    )
    this.sendQueue = new SendQueue(this.abortController.signal, this.errorHandler, async (command) => {
      await this.sendNow(command).catch(this.errorHandler.promiseCatch('sending chat message'))
    })

    this.stateHandler = new StateHandler(
      this.application,
      this,
      this.eventHelper,
      this.logger,
      this.errorHandler,
      this.abortController.signal,
      this.clientEvents
    )
    this.selfbroadcastHandler = new SelfbroadcastHandler(
      this.application,
      this,
      this.eventHelper,
      this.logger,
      this.errorHandler,
      this.abortController.signal,
      this.clientEvents
    )
    this.chatManager = new ChatManager(
      this.application,
      this,
      this.eventHelper,
      this.logger,
      this.errorHandler,
      this.abortController.signal,
      this.messageAssociation,
      this.clientEvents
    )
    this.gameToggle = new GameTogglesHandler(
      this.application,
      this,
      this.eventHelper,
      this.logger,
      this.errorHandler,
      this.abortController.signal,
      this.clientEvents
    )
    this.punishmentHandler = new PunishmentHandler(
      this.application,
      this,
      this.eventHelper,
      this.logger,
      this.errorHandler,
      this.abortController.signal
    )
    this.limboHandler = new LimboHandler(
      this.application,
      this,
      this.eventHelper,
      this.logger,
      this.errorHandler,
      this.abortController.signal,
      this.clientEvents
    )
    this.guildManager = new GuildManager(
      this.application,
      this,
      this.eventHelper,
      this.logger,
      this.errorHandler,
      this.abortController.signal
    )
    this.reactionHandler = new Reaction(
      this.application,
      this,
      this.eventHelper,
      this.logger,
      this.errorHandler,
      this.abortController.signal
    )
    this.playerMuted = new PlayerMuted(
      this.application,
      this,
      this.eventHelper,
      this.logger,
      this.errorHandler,
      this.abortController.signal
    )
  }

  async displayName(): Promise<string> {
    const defaultName = this.name
    if (this.currentStatus() !== Status.Connected) return defaultName

    return await this.guildManager
      .list()
      .then((guild) => guild.name)
      .catch(() => defaultName)
  }

  override async signal(type: InstanceSignalType): Promise<void> {
    const connected = this.currentStatus() === Status.Connected

    if (type === InstanceSignalType.Restart) {
      this.application.core.minecraftSessions.setInstanceAutoConnect(this.name, true)

      if (connected) {
        await this.send(`/gc @Instance restarting...`, MinecraftSendChatPriority.High, undefined)
      }

      // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
    } else if (type === InstanceSignalType.Shutdown) {
      this.application.core.minecraftSessions.setInstanceAutoConnect(this.name, false)

      if (connected) {
        await this.send(`/gc @Instance shutting down...`, MinecraftSendChatPriority.High, undefined)
      }
    }

    return super.signal(type)
  }

  public async acquireLimbo(): Promise<Timeout<void>> {
    return this.limboHandler.acquire()
  }

  public getConfigName(): string {
    return this.name
  }

  public hasProxy(): boolean {
    return this.application.core.minecraftSessions.getInstance(this.name)?.proxy !== undefined
  }

  public override async destroy(reason?: string): Promise<void> {
    if (this.connection !== undefined) {
      await this.connection.destroy()
      this.connection = undefined
    }

    await super.destroy(reason)
  }

  async connect(): Promise<void> {
    await this.justDisconnectAnyConnection()

    this.stateHandler.resetLoginAttempts()
    await this.automaticReconnect()
  }

  public async automaticReconnect(): Promise<void> {
    await this.justDisconnectAnyConnection()
    assert.ok(!this.abortController.signal.aborted)
    assert.strictEqual(this.connection, undefined)

    const autoConnect = this.application.core.minecraftSessions.getInstanceAutoConnect(this.name)
    if (!autoConnect) {
      this.logger.debug(
        `instance is attempting to connect automatically but configured to not auto-connect. Attempt stopped.`
      )

      await this.broadcastInstanceMessage({
        type: InstanceMessageType.MinecraftInstanceNotAutoConnect,
        value: undefined
      })
      return
    }

    this.connection = new ThreadConnection(
      this.application.core.minecraftSessions,
      this,
      this.clientEvents,
      this.errorHandler,
      this.logger,
      this.abortController.signal,
      this.name
    )

    await this.setAndBroadcastNewStatus(Status.Connecting)
  }

  async disconnect(): Promise<void> {
    await this.justDisconnectAnyConnection()
    await this.setAndBroadcastNewStatus(Status.Ended)
  }

  private async justDisconnectAnyConnection(): Promise<void> {
    if (this.connection !== undefined) {
      const worker = this.connection.getWorker()
      if (worker !== undefined) {
        await worker.end(QuitOwnVolition, true)
      }

      await this.connection.destroy()
      this.connection = undefined
    }
  }

  public async username(): Promise<string | undefined> {
    if (this.connection === undefined) return undefined
    const worker = await this.connection.getReadyWorker()
    return worker.username()
  }

  public async uuid(): Promise<string | undefined> {
    if (this.connection === undefined) return undefined
    const worker = await this.connection.getReadyWorker()
    const uuid = await worker.uuid()
    return uuid == undefined ? undefined : uuid.replaceAll('-', '')
  }

  notifyChatEvent(channel: ChannelType, message: string): void {
    this.sendQueue.notifyChatEvent(channel, message)
  }

  /**
   * returns {@link BaseEvent#eventId} of the last **MESSAGE** sent via {@link #send}.
   * Sent commands that aren't messages will NOT change this value.
   */
  getLastEventIdForSentChatMessage(): string | undefined {
    return this.sendQueue.lastId.get(CommandType.ChatMessage)
  }

  /**
   * returns {@link BaseEvent#eventId} of the last **GUILD ACTION** sent via {@link #send}.
   * Sent commands that aren't the type will NOT change this value.
   * commands the type are: guild chat message, guild change settings, guild info, etc.
   */
  getLastEventIdForSentGuildAction(): string | undefined {
    return this.sendQueue.lastId.get(CommandType.GuildCommand)
  }

  /**
   * Send a message/command via minecraft client.
   * The command will be queued to be sent in the future.
   *
   * @param message the message/command to send
   * @param priority when to handle the command
   * @param originEventId {@link BaseEvent#eventId} that resulted in this send. <code>undefined</code> if none.
   */
  async send(message: string, priority: MinecraftSendChatPriority, originEventId: string | undefined): Promise<void> {
    message = this.application.minecraftManager.sanitizer.sanitizeGenericCommand(message)

    if (Buffer.byteLength(message, 'utf8') > 256) {
      let truncated = ''

      for (const char of message) {
        if (Buffer.byteLength(truncated + char + '...', 'utf8') > 256) break
        truncated += char
      }

      message = truncated + '...'

      if (originEventId !== undefined) {
        await this.application.emit('instanceReactive', {
          ...this.eventHelper.fillBaseEvent(),

          originEventId: originEventId,
          type: InstanceReactiveType.MessageTruncated,
          message: `Message is too long! It has been shortened to fit minecraft message`
        })
      }
    }

    this.logger.debug(`Queuing message to send: ${message}`)
    await this.sendQueue.queue(message, priority, originEventId)
  }

  private async sendNow(message: string) {
    let sent = false
    if (this.connection !== undefined) {
      const worker = await this.connection.getReadyWorker()
      const clientState = await worker.getState()

      if (clientState === states.PLAY) {
        this.logger.debug(`Sending message now: ${message}`)
        await worker.chat(message)
        sent = true
      }
    }

    if (!sent) {
      this.logger.warn(`Dropping message due to client not being connected and ready: ${message}`)
    }
  }
}
