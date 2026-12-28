import { hash } from 'node:crypto'

import type { ApplicationEmojiManager, Client } from 'discord.js'
import type { Logger } from 'log4js'

import type Application from '../../../application.js'
import type EventHelper from '../../../common/event-helper.js'
import SubInstance from '../../../common/sub-instance.js'
import type UnexpectedErrorHandler from '../../../common/unexpected-error-handler.js'
import type { EmojiConfig } from '../../../core/discord/discord-emojis.js'
import { AllEmojis } from '../common/discord-config.js'
import type DiscordInstance from '../discord-instance.js'

export default class EmojiHandler extends SubInstance<DiscordInstance> {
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

    client.on('clientReady', (readyClient) => {
      void this.registerEmojis(readyClient.application.emojis).catch(
        this.errorHandler.promiseCatch('registering emojis in guild')
      )
    })
  }

  private async registerEmojis(manager: ApplicationEmojiManager): Promise<void> {
    const registeredEmojis = await manager.fetch()
    const savedEmojis = this.application.core.discordEmojis.getAll()
    const toSaveEmojis: EmojiConfig[] = []

    for (const emoji of AllEmojis) {
      this.logger.trace(`Checking emoji ${emoji.name}`)
      const imageData = emoji.asset
      const imageHash = hash('sha256', imageData, 'hex')
      const registeredEmoji = registeredEmojis.find((existingEmoji) => existingEmoji.name === emoji.name)
      const savedEmoji = savedEmojis.find((savedEmoji) => savedEmoji.name === emoji.name)

      if (registeredEmoji !== undefined) {
        if (savedEmoji?.hash === imageHash) {
          this.logger.trace(`Emoji ${emoji.name} is registered already and matches the resource file. skipping...`)
          toSaveEmojis.push({ name: emoji.name, hash: imageHash })
          continue
        }

        if (savedEmoji === undefined) {
          this.logger.warn(
            `The emoji ${emoji.name} is registered but is somehow not saved in the configuration file. ` +
              'There is no way to prove the emoji validity. ' +
              'The registered emoji will be deleted and replaced with the emoji from the resource file ' +
              'before properly saving it in the configuration for future checking.'
          )
        } else {
          this.logger.warn('Registered emoji does not match the emoji in the resource file')
          this.logger.warn('Deleting the registered emoji before trying to register the new the new one')
        }

        await manager.delete(registeredEmoji)
      }

      this.logger.info(`Registering emoji=${imageHash} under the name ${emoji.name}`)
      await manager.create({ name: emoji.name, attachment: imageData })

      toSaveEmojis.push({ name: emoji.name, hash: imageHash })
    }

    this.application.core.discordEmojis.replaceAll(toSaveEmojis)
  }
}
