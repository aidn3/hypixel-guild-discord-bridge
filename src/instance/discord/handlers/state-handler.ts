import type { Client } from 'discord.js'
import type { Logger } from 'log4js'

import type Application from '../../../application.js'
import { Status } from '../../../common/connectable-instance.js'
import type EventHelper from '../../../common/event-helper.js'
import SubInstance from '../../../common/sub-instance.js'
import type UnexpectedErrorHandler from '../../../common/unexpected-error-handler.js'
import type DiscordInstance from '../discord-instance.js'

export default class StateHandler extends SubInstance<DiscordInstance> {
  public constructor(
    application: Application,
    clientInstance: DiscordInstance,
    eventHelper: EventHelper<DiscordInstance>,
    logger: Logger,
    errorHandler: UnexpectedErrorHandler,
    abortSignal: AbortSignal,
    client: Client
  ) {
    super(application, clientInstance, eventHelper, logger, errorHandler, abortSignal)

    client.on('clientReady', (client) => {
      this.logger.info('Discord client ready, logged in as ' + client.user.tag)
      void this.clientInstance
        .setAndBroadcastNewStatus(Status.Connected)
        .catch(this.errorHandler.promiseCatch('handling clientReady event from Discord'))
    })
  }
}
