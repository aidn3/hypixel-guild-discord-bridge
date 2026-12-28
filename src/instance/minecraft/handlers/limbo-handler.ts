import type Emittery from 'emittery'
import type { Logger } from 'log4js'
import PromiseQueue from 'promise-queue'

import type Application from '../../../application.js'
import { MinecraftSendChatPriority } from '../../../common/application-event.js'
import type EventHelper from '../../../common/event-helper.js'
import SubInstance from '../../../common/sub-instance.js'
import type UnexpectedErrorHandler from '../../../common/unexpected-error-handler.js'
import { Timeout } from '../../../utility/timeout.js'
import type MinecraftInstance from '../minecraft-instance.js'
import type { MinecraftEvents } from '../minecraft-thread.js'

export default class LimboHandler extends SubInstance<MinecraftInstance> {
  private static readonly DefaultTimeout = 5 * 60 * 1000
  private static readonly DefaultAcquire = 10 * 60 * 1000

  private queue = new PromiseQueue(1)

  constructor(
    application: Application,
    clientInstance: MinecraftInstance,
    eventHelper: EventHelper<MinecraftInstance>,
    logger: Logger,
    errorHandler: UnexpectedErrorHandler,
    abortSignal: AbortSignal,
    clientEvents: Emittery<FromFunctions<MinecraftEvents>>
  ) {
    super(application, clientInstance, eventHelper, logger, errorHandler, abortSignal)

    clientEvents.on(
      'onLoginOrRespawn',
      async () => {
        if (this.empty()) {
          await this.triggerLimbo().catch(this.errorHandler.promiseCatch('handling /limbo command'))
        }
      },
      { signal: this.abortSignal }
    )
  }

  public async acquire(
    timeout: number = LimboHandler.DefaultTimeout,
    maxAcquire: number = LimboHandler.DefaultAcquire
  ): Promise<Timeout<void>> {
    const queueHandler = new Timeout<Timeout<void>>(timeout)

    void this.queue
      .add(() => {
        if (queueHandler.finished()) return Promise.resolve()

        const acquireHandler = new Timeout<void>(maxAcquire)
        queueHandler.resolve(acquireHandler)

        return acquireHandler.wait()
      })
      .finally(() => {
        if (this.empty()) {
          void this.limbo().catch(this.errorHandler.promiseCatch('handling /limbo command'))
        }
      })
      .catch(this.errorHandler.promiseCatch('queued acquire() LimboHandler'))

    const result = await queueHandler.wait()
    if (result === undefined) throw new Error('Timed out before acquiring the LimboHandler')
    return result
  }

  private empty(): boolean {
    return this.queue.getQueueLength() === 0 && this.queue.getPendingLength() === 0
  }

  private async triggerLimbo(): Promise<void> {
    this.logger.debug(`Spawn event triggered. sending to limbo...`)
    await this.limbo()
  }

  private async limbo(): Promise<void> {
    await this.clientInstance.send('/limbo', MinecraftSendChatPriority.Default, undefined)
  }
}
