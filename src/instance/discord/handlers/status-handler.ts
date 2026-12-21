import type { Client } from 'discord.js'
import { ActivityType } from 'discord.js'
import type { Logger } from 'log4js'

import type Application from '../../../application.js'
import type EventHelper from '../../../common/event-helper.js'
import SubInstance from '../../../common/sub-instance.js'
import type UnexpectedErrorHandler from '../../../common/unexpected-error-handler.js'
import type DiscordInstance from '../discord-instance.js'

export default class StatusHandler extends SubInstance<DiscordInstance> {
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
      client.user.setPresence({
        status: 'online',
        activities: [{ name: 'Connecting Hypixel guilds with Discord!', type: ActivityType.Custom }]
      })
    })
  }
}
