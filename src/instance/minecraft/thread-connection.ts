import assert from 'node:assert'
import type { Worker } from 'node:worker_threads'

import type { Remote } from 'comlink'
import { expose, releaseProxy, wrap } from 'comlink'
import type Emittery from 'emittery'
import type { Logger } from 'log4js'

import { InstanceMessageType } from '../../common/application-event.js'
import type UnexpectedErrorHandler from '../../common/unexpected-error-handler.js'
import type { ProxyConfig, SessionsManager } from '../../core/minecraft/sessions-manager.js'
import Duration from '../../utility/duration.js'
import { nodeEndpoint, WorkersManagerInstance } from '../../workers-manager.js'

import type MinecraftInstance from './minecraft-instance.js'
import type { MinecraftActions, MinecraftConnection, MinecraftEvents } from './minecraft-thread.js'
import { MinecraftClientCodename } from './minecraft-thread.js'

export class ThreadConnection implements MinecraftConnection {
  private readonly readyWorker: Promise<Remote<MinecraftActions>>
  private worker: Worker | undefined
  private server: Remote<MinecraftActions> | undefined

  private initiatedSignalReceived = false
  private initiatedListener: (() => void) | undefined = undefined
  private abortSignalListener: (() => void) | undefined = undefined

  constructor(
    private readonly sessionManager: SessionsManager,
    private readonly instance: MinecraftInstance,
    private readonly clientEvents: Emittery<FromFunctions<MinecraftEvents>>,
    private readonly errorHandler: UnexpectedErrorHandler,
    private readonly logger: Logger,
    private readonly abortSignal: AbortSignal,
    private readonly name: string
  ) {
    assert.ok(!abortSignal.aborted)

    this.readyWorker = new Promise((resolve: (server: Remote<MinecraftActions>) => void, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error('failed initiating new thread for Minecraft'))
      }, Duration.seconds(60).toMilliseconds())
      timeout.unref()

      const worker = WorkersManagerInstance.createUnrefWorker(import.meta.filename, MinecraftClientCodename)
      this.worker = worker
      const server = wrap<MinecraftActions>(nodeEndpoint(worker))
      this.server = server
      expose(this, nodeEndpoint(worker))

      const resolved = () => {
        clearTimeout(timeout)
        if (this.abortSignalListener) this.abortSignal.removeEventListener('abort', this.abortSignalListener)

        if (abortSignal.aborted) {
          const reason = (abortSignal as { reason: string | undefined }).reason
          reject(new Error(reason ?? 'abort signal received'))
        } else {
          resolve(server)
        }
      }

      const abortSignalListener = () => {
        resolved()
      }
      this.abortSignalListener = abortSignalListener
      abortSignal.addEventListener('abort', abortSignalListener)

      if (this.initiatedSignalReceived) {
        resolved()
      } else {
        this.initiatedListener = () => {
          resolved()
        }
      }
    }).catch(async (error: unknown) => {
      await this.destroy()
      throw error
    })
  }

  public getWorker(): Remote<MinecraftActions> | undefined {
    return this.server
  }

  public getReadyWorker(): Promise<Remote<MinecraftActions>> {
    return this.readyWorker
  }

  public async destroy(): Promise<void> {
    if (this.worker != undefined) await this.worker.terminate()
    if (this.server != undefined) this.server[releaseProxy]()
    if (this.abortSignalListener) this.abortSignal.removeEventListener('abort', this.abortSignalListener)
  }

  getConfigurations(): { username: string; proxyConfig: ProxyConfig | undefined } {
    const config = this.sessionManager.getInstance(this.name)
    assert.ok(config != undefined)
    return { proxyConfig: config.proxy, username: config.name }
  }

  getInstanceAutoConnect(): boolean {
    return this.sessionManager.getInstanceAutoConnect(this.name)
  }

  setInstanceAutoConnect(enabled: boolean): void {
    this.sessionManager.setInstanceAutoConnect(this.name, enabled)
  }

  initiated(): void {
    this.initiatedSignalReceived = true
    if (this.initiatedListener) this.initiatedListener()
  }

  async onMsaCode(link: string) {
    await this.instance
      .broadcastInstanceMessage({
        type: InstanceMessageType.MinecraftAuthenticationCode,
        value: link
      })
      .catch(this.errorHandler.promiseCatch('broadcasting authentication code'))
  }

  async onChat(chat: Parameters<MinecraftEvents['onChat']>[0]) {
    await this.clientEvents.emit('onChat', chat).catch(this.errorHandler.promiseCatch('processing chat event'))
  }

  async onLogin() {
    await this.clientEvents.emit('onLogin', undefined).catch(this.errorHandler.promiseCatch('processing login packet'))
  }

  async onDisconnect(reason: string) {
    await this.clientEvents
      .emit('onDisconnect', reason)
      .catch(this.errorHandler.promiseCatch('processing disconnect packet'))
  }

  async onEnd(end: { reason: string; silentQuit: boolean }) {
    await this.clientEvents.emit('onEnd', end).catch(this.errorHandler.promiseCatch('processing end packet'))
  }

  async onError(error: Error) {
    await this.clientEvents.emit('onError', error).catch(this.errorHandler.promiseCatch('processing error packet'))
  }

  async onLoginOrRespawn() {
    await this.clientEvents
      .emit('onLoginOrRespawn', undefined)
      .catch(this.errorHandler.promiseCatch('broadcasting respawn packet'))
  }

  getSession(cacheName: string): Record<string, unknown> {
    return this.sessionManager.getSession(this.name, cacheName)
  }

  resetSession(cacheName: string): void {
    this.sessionManager.resetSession(this.name, cacheName)
  }

  setPartialSession(cacheName: string, value: Record<string, unknown>): void {
    this.sessionManager.setPartialSession(this.name, cacheName, value)
  }

  setSession(cacheName: string, value: Record<string, unknown>): void {
    this.sessionManager.setSession(this.name, cacheName, value)
  }

  trace(message: unknown, ...logArguments: unknown[]): void {
    this.logger.trace(message, ...logArguments)
  }

  debug(message: unknown, ...logArguments: unknown[]): void {
    this.logger.debug(message, ...logArguments)
  }

  info(message: unknown, ...logArguments: unknown[]): void {
    this.logger.info(message, ...logArguments)
  }

  warn(message: unknown, ...logArguments: unknown[]): void {
    this.logger.warn(message, ...logArguments)
  }

  error(message: unknown, ...logArguments: unknown[]): void {
    this.logger.error(message, ...logArguments)
  }

  fatal(message: unknown, ...logArguments: unknown[]): void {
    this.logger.fatal(message, ...logArguments)
  }
}
