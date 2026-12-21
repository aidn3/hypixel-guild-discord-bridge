/* eslint-disable @typescript-eslint/consistent-type-definitions */
import assert from 'node:assert'
import * as stream from 'node:stream/promises'
import NodeThreads from 'node:worker_threads'

import type { Remote } from 'comlink'
import { expose, wrap } from 'comlink'
import type { Client, ClientOptions } from 'minecraft-protocol'
import type { Cache, CacheFactory } from 'prismarine-auth'

import type { ProxyConfig } from '../../core/minecraft/sessions-manager.js'
import Duration from '../../utility/duration.js'
import type { LoggerTypes } from '../../workers-manager.js'
import { forwardError, nodeEndpoint, WorkersManagerInstance } from '../../workers-manager.js'

import ClientSession from './client-session.js'
import { resolveProxyIfExist } from './common/proxy-handler.js'

export type MinecraftEvents = {
  onLogin: () => Promise<void>
  onLoginOrRespawn: () => Promise<void>
  onEnd: (end: { reason: string; silentQuit: boolean }) => Promise<void>
  // extract 'kick_disconnect' and 'disconnect'
  onDisconnect: (reason: string) => Promise<void>
  onError: (error: Error) => Promise<void>
  // extract 'systemChat' and 'playerChat'
  onChat: (chat: { clean: string; formatted: string; jsonMessage: unknown }) => Promise<void>

  onMsaCode: (link: string) => Promise<void>
}

export type MinecraftConnection = MinecraftEvents & MinecraftServer & MinecraftDatabase & LoggerTypes

export type MinecraftServer = {
  getConfigurations: () => { username: string; proxyConfig: ProxyConfig | undefined }
  initiated: () => void
}

export type MinecraftDatabase = {
  setInstanceAutoConnect: (enabled: boolean) => void
  getInstanceAutoConnect: () => void
  resetSession: (cacheName: string) => void
  getSession: (cacheName: string) => Record<string, unknown>
  setSession: (cacheName: string, value: Record<string, unknown>) => void
  setPartialSession: (cacheName: string, value: Record<string, unknown>) => void
}

export type MinecraftActions = {
  end: (reason: string, silentQuit: boolean) => Promise<void>
  getState: () => Client['state'] | undefined
  chat: (message: string) => void
  username: () => string | undefined
  uuid: () => string | undefined
}

class MinecraftThread implements MinecraftActions {
  private session: ClientSession

  constructor(
    private connection: Remote<MinecraftConnection>,
    name: string,
    proxyConfig: ProxyConfig | undefined
  ) {
    const logger = forwardError(connection)

    const cacheFactory: CacheFactory = ({ username, cacheName }): Cache => {
      assert.strictEqual(username, name)
      return {
        getCached: () => connection.getSession(cacheName),
        setCached: (value: Record<string, unknown>) => connection.setSession(cacheName, value),
        setCachedPartial: (value: Record<string, unknown>) => connection.setPartialSession(cacheName, value),
        reset: () => connection.resetSession(cacheName)
      }
    }

    const hostConfigurations = { host: 'mc.hypixel.net', port: 25_565 }

    const authenticationConfigurations: ClientOptions & { username: string } = {
      username: name,
      auth: 'microsoft',
      // @ts-expect-error profilesFolder is directly passed to 'prismarine-auth' .Authflow, which that library also allow a factory function
      profilesFolder: cacheFactory,
      ...resolveProxyIfExist(logger, proxyConfig, hostConfigurations)
    }
    this.session = new ClientSession(connection, logger, authenticationConfigurations, hostConfigurations)
  }
  getState() {
    return this.session.client.state
  }
  chat(message: string): void {
    this.session.client.chat(message)
  }
  username() {
    return this.session.client.username
  }
  uuid() {
    return this.session.client.uuid
  }

  public async end(reason: string, silentQuit: boolean): Promise<void> {
    if (silentQuit) this.session.silentQuit = true
    this.session.client.end(reason)

    const socket = this.session.client.socket
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
    if (socket != undefined) {
      const timeout = setTimeout(() => socket.destroy(new Error('timed out')), Duration.seconds(60).toMilliseconds())
      timeout.unref()
      await stream
        .finished(socket)
        .catch((error: unknown) => this.connection.error('stream flushing did not complete', error))

      clearTimeout(timeout)
    }

    this.session.destroy()
    await this.session.tasks.allSettled()
  }
}

export const MinecraftClientCodename = 'minecraft-client'
WorkersManagerInstance.register(MinecraftClientCodename)
if (!NodeThreads.isMainThread && (NodeThreads as { workerData: string }).workerData === MinecraftClientCodename) {
  const port = NodeThreads.parentPort
  assert.ok(port != undefined)
  const parent = wrap<MinecraftConnection>(nodeEndpoint(port))

  const configurations = await parent.getConfigurations()
  const instance = new MinecraftThread(parent, configurations.username, configurations.proxyConfig)

  expose(instance, port)
  await parent.initiated()
}
