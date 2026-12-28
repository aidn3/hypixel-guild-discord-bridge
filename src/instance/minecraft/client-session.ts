import assert from 'node:assert'

import type { Remote } from 'comlink'
import MinecraftData from 'minecraft-data'
import type { Client, ClientOptions } from 'minecraft-protocol'
import { createClient } from 'minecraft-protocol'
import PrismarineChat from 'prismarine-chat'
import type { ChatMessage } from 'prismarine-chat'
import type { NBT } from 'prismarine-nbt'
import type { RegistryPc } from 'prismarine-registry'
import PrismarineRegistry from 'prismarine-registry'

import Duration from '../../utility/duration.js'
import type { LoggerTypes } from '../../workers-manager.js'

import type { MinecraftEvents } from './minecraft-thread.js'

export default class ClientSession {
  private readonly defaultBotConfig = {
    // increased from 30 seconds to 60 seconds to reduce connection dropouts
    checkTimeoutInterval: Duration.seconds(60).toMilliseconds(),
    version: '26.1'
  }

  tasks = new PromiseTracker()
  readonly client: Client
  private readonly registry
  private readonly prismChat
  private readonly indexedData

  silentQuit = false

  private destroyed = false

  constructor(
    private readonly eventEmitter: Remote<MinecraftEvents>,
    private readonly logger: LoggerTypes,
    authenticationOptions: ClientOptions & { username: string },
    hostConfigurations: { host: string; port: number }
  ) {
    this.client = createClient({
      ...this.defaultBotConfig,
      ...hostConfigurations,
      ...authenticationOptions,
      onMsaCode: (code) => {
        if (this.isDestroyed()) return
        this.onMsaCode(`${code.verification_uri}?otc=${code.user_code}`)
      }
    })

    this.registry = PrismarineRegistry(this.client.version) as RegistryPc
    this.prismChat = PrismarineChat(this.registry)
    this.indexedData = MinecraftData(this.client.version)

    this.listenForRegistry(this.client)
    this.listenForSettings(this.client)
    this.listenForResourcePacks(this.client)
    this.listenAndForwardChat(this.client)
    this.forwardEvents(this.client)
  }

  public onMsaCode(link: string): void {
    if (this.isDestroyed()) return
    void this.eventEmitter.onMsaCode(link).catch((error: unknown) => {
      this.logger.error(error)
    })
  }

  public isDestroyed(): boolean {
    return this.destroyed
  }

  public destroy(): void {
    this.client.removeAllListeners()
    this.destroyed = true
  }

  /*
   * Used to create special minecraft data.
   * Main purpose is to receive signed chat messages
   * and to be able to format them based on how the server decides
   */

  private listenForRegistry(client: Client): void {
    // 1.20.2+
    client.on('registry_data', (packet: { codec?: NBT; id?: string; entries?: unknown[] }) => {
      this.registry.loadDimensionCodec((packet.codec ?? packet) as NBT)
    })
    // older versions
    client.on('login', (packet: { dimensionCodec?: NBT }) => {
      if (packet.dimensionCodec) {
        this.registry.loadDimensionCodec(packet.dimensionCodec)
      }
    })
    client.on('respawn', (packet: { dimensionCodec?: NBT }) => {
      if (packet.dimensionCodec) {
        this.registry.loadDimensionCodec(packet.dimensionCodec)
      }
    })
  }

  private listenForSettings(client: Client): void {
    client.on('state', (newState: string) => {
      const supportFeature = (client as Client & Record<string, unknown>)._supportFeature as
        ((name: string) => boolean) | undefined
      if (newState !== 'configuration' || supportFeature?.('hasConfigurationState') !== true) return

      client.write('settings', {
        locale: 'en_us',
        viewDistance: 2,
        chatFlags: 0,
        chatColors: true,
        skinParts: 0,
        mainHand: 1,
        enableTextFiltering: false,
        enableServerListing: true,
        particleStatus: 2
      })
    })
  }
  // Based on https://github.com/PrismarineJS/mineflayer/blob/7368ac8e9cc8dc9800d611bd46b2548c8b8fe48d/lib/plugins/resource_pack.js

  private listenForResourcePacks(client: Client): void {
    const activeResourcePacks = new Set<string>()

    client.on('add_resource_pack', (data: { uuid: string }) => {
      activeResourcePacks.add(data.uuid)
      this.acceptResourcePackViaUuid(client, data.uuid)
    })
    client.on('resource_pack_send', (data: unknown) => {
      if (this.indexedData.supportFeature('resourcePackUsesUUID')) {
        const typedData = data as { uuid: string; url: string }
        activeResourcePacks.add(typedData.uuid)
        this.acceptResourcePackViaUuid(client, typedData.uuid)
      } else {
        const typedData = data as { hash: string; url: string }
        this.acceptResourcePackViaHash(client, typedData.hash)
      }
    })

    client.on('remove_resource_pack', (data: { uuid?: string }) => {
      if (data.uuid === undefined) {
        activeResourcePacks.clear()
      } else {
        activeResourcePacks.delete(data.uuid)
      }
    })
  }

  private acceptResourcePackViaUuid(client: Client, uuid: string) {
    client.write('resource_pack_receive', { uuid: uuid, result: ResourcePackResult.Accepted })
    client.write('resource_pack_receive', { uuid: uuid, result: ResourcePackResult.SuccessfullyLoaded })
  }
  private acceptResourcePackViaHash(client: Client, hash: string) {
    client.write('resource_pack_receive', { result: ResourcePackResult.Accepted, hash: hash })
    client.write('resource_pack_receive', { result: ResourcePackResult.SuccessfullyLoaded, hash: hash })
  }

  private listenAndForwardChat(client: Client): void {
    client.on('systemChat', (data) => {
      const chatMessage = this.prismChat.fromNotch(data.formattedMessage)
      this.onMessage(chatMessage.toString(), chatMessage.toMotd(), this.normalizeJsonMessage(chatMessage.json))
    })

    client.on('playerChat', (data: object) => {
      this.onFormattedMessage(data)
    })
  }

  private onFormattedMessage(data: object): void {
    const message = (data as { formattedMessage?: string }).formattedMessage
    let resultMessage: ChatMessage & Partial<{ unsigned: ChatMessage }>
    let jsonMessage: unknown

    if (this.indexedData.supportFeature('clientsideChatFormatting')) {
      const verifiedPacket = data as {
        senderName?: string
        targetName?: string
        plainMessage: string
        unsignedContent?: string
        type: number
      }
      const rawContent = message ?? verifiedPacket.unsignedContent
      const parameters: { content: object; sender?: object; target?: object } = {
        content: rawContent ? (JSON.parse(rawContent) as object) : { text: verifiedPacket.plainMessage }
      }
      jsonMessage = this.normalizeJsonMessage(parameters.content)

      if (verifiedPacket.senderName) {
        Object.assign(parameters, { sender: JSON.parse(verifiedPacket.senderName) as object })
      }
      if (verifiedPacket.targetName) {
        Object.assign(parameters, { target: JSON.parse(verifiedPacket.targetName) as object })
      }
      resultMessage = this.prismChat.fromNetwork(verifiedPacket.type, parameters)

      if (verifiedPacket.unsignedContent) {
        resultMessage.unsigned = this.prismChat.fromNetwork(verifiedPacket.type, {
          // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
          sender: parameters.sender!,
          // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
          target: parameters.target!,
          content: JSON.parse(verifiedPacket.unsignedContent) as object
        })
      }
    } else {
      assert.ok(message) // old packet means message exists
      resultMessage = this.prismChat.fromNotch(message)
      jsonMessage = this.normalizeJsonMessage(resultMessage.json)
    }

    this.onMessage(resultMessage.toString(), resultMessage.toMotd(), jsonMessage)
  }

  private normalizeJsonMessage(jsonMessage: unknown): unknown {
    if (Array.isArray(jsonMessage)) {
      return jsonMessage.map((entry: unknown) => this.normalizeJsonMessage(entry))
    }

    if (typeof jsonMessage !== 'object' || jsonMessage == undefined) {
      return jsonMessage
    }

    const normalized = Object.fromEntries(
      Object.entries(jsonMessage as Record<string, unknown>).map(
        ([key, value]: [string, unknown]): [string, unknown] => [key, this.normalizeJsonMessage(value)]
      )
    ) as Record<string, unknown>

    const clickEvent = normalized.click_event as
      { action?: unknown; command?: unknown; value?: { command?: { value?: unknown } } } | undefined
    const clickCommand =
      typeof clickEvent?.command === 'string'
        ? clickEvent.command
        : typeof clickEvent?.value?.command?.value === 'string'
          ? clickEvent.value.command.value
          : undefined

    if (clickCommand && normalized.clickEvent == undefined) {
      normalized.clickEvent = {
        action: typeof clickEvent?.action === 'string' ? clickEvent.action : 'run_command',
        value: clickCommand
      }
    }

    return normalized
  }

  private onMessage(clean: string, formatted: string, jsonMessage: unknown): void {
    this.tasks.track(
      this.eventEmitter.onChat({ clean, formatted, jsonMessage }).catch((error: unknown) => {
        this.logger.error(error)
      })
    )
  }

  private forwardEvents(client: Client): void {
    client.on('login', () => {
      this.tasks.track(
        this.eventEmitter.onLoginOrRespawn().catch((error: unknown) => {
          this.logger.error(error)
        })
      )
      this.tasks.track(
        this.eventEmitter.onLogin().catch((error: unknown) => {
          this.logger.error(error)
        })
      )
    })
    client.on('respawn', () => {
      this.tasks.track(
        this.eventEmitter.onLoginOrRespawn().catch((error: unknown) => {
          this.logger.error(error)
        })
      )
    })
    client.on('end', (reason) => {
      this.tasks.track(
        this.eventEmitter.onEnd({ reason, silentQuit: false }).catch((error: unknown) => {
          this.logger.error(error)
        })
      )
    })
    client.on('kick_disconnect', (packet: { reason: string }) => {
      this.tasks.track(
        this.eventEmitter.onDisconnect(packet.reason).catch((error: unknown) => {
          this.logger.error(error)
        })
      )
    })
    client.on('disconnect', (packet: { reason: string }) => {
      this.tasks.track(
        this.eventEmitter.onDisconnect(packet.reason).catch((error: unknown) => {
          this.logger.error(error)
        })
      )
    })
    client.on('error', (error: Error) => {
      this.tasks.track(
        this.eventEmitter.onError(error).catch((error: unknown) => {
          this.logger.error(error)
        })
      )
    })
  }
}

export class PromiseTracker {
  private readonly tasks = new Set<Promise<unknown>>()

  public track<T>(task: Promise<T>): void {
    this.tasks.add(task)

    task
      .finally(() => {
        this.tasks.delete(task)
      })
      .catch(() => undefined)
  }

  public async allSettled(): Promise<void> {
    await Promise.allSettled(this.tasks)
  }
}

enum ResourcePackResult {
  SuccessfullyLoaded = 0,
  Declined = 1,
  FailedDownload = 2,
  Accepted = 3
}
