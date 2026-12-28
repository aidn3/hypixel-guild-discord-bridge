import type Emittery from 'emittery'
import type { Logger } from 'log4js'

import type Application from '../../../application.js'
import type EventHelper from '../../../common/event-helper.js'
import SubInstance from '../../../common/sub-instance.js'
import type UnexpectedErrorHandler from '../../../common/unexpected-error-handler.js'
import type MinecraftInstance from '../minecraft-instance.js'
import type { MinecraftEvents } from '../minecraft-thread.js'

export default class SelfbroadcastHandler extends SubInstance<MinecraftInstance> {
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
        await this.onSpawn().catch(this.errorHandler.promiseCatch('handling selfbroadcast'))
      },
      { signal: this.abortSignal }
    )
  }

  private async onSpawn(): Promise<void> {
    const username = await this.clientInstance.username()
    const uuid = await this.clientInstance.uuid()

    if (username != undefined && uuid != undefined) {
      await this.application.emit('minecraftSelfBroadcast', {
        ...this.eventHelper.fillBaseEvent(),

        uuid,
        username
      })
    }
  }
}
