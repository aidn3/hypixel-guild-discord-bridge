import type Emittery from 'emittery'
import type { Logger } from 'log4js'
import PromiseQueue from 'promise-queue'

import type Application from '../../application.js'
import type EventHelper from '../../common/event-helper.js'
import SubInstance from '../../common/sub-instance.js'
import type UnexpectedErrorHandler from '../../common/unexpected-error-handler.js'

import AdvertiseChat from './chat/advertise.js'
import BlockChat from './chat/block.js'
import DemoteChat from './chat/demote.js'
import GuildInvite from './chat/guild-invite.js'
import GuildInvited from './chat/guild-invited.js'
import GuildKick from './chat/guild-kick.js'
import GuildMute from './chat/guild-mute.js'
import GuildMuted from './chat/guild-muted.js'
import GuildUnmute from './chat/guild-unmute.js'
import JoinChat from './chat/join.js'
import JoinedChat from './chat/joined.js'
import KickChat from './chat/kick.js'
import LeaveChat from './chat/leave.js'
import LevelChat from './chat/level.js'
import MuteChat from './chat/mute.js'
import MutedChat from './chat/muted.js'
import NoOfficerChat from './chat/no-officer.js'
import OfficerChat from './chat/officer.js'
import OfflineChat from './chat/offline.js'
import OnlineChat from './chat/online.js'
import PrivateChat from './chat/private.js'
import PromoteChat from './chat/promote.js'
import PublicChat from './chat/public.js'
import QuestChat from './chat/quest.js'
import RankGiftChat from './chat/rank-gift.js'
import RepeatChat from './chat/repeat.js'
import RequestChat from './chat/request.js'
import RequireGuildChat from './chat/require-guild.js'
import ThrottleDisabledChat from './chat/throttle-disabled.js'
import ThrottleEnabledChat from './chat/throttle-enabled.js'
import UnmuteChat from './chat/unmute.js'
import type { MinecraftChatMessage } from './common/chat-interface.js'
import type MessageAssociation from './common/message-association.js'
import { stufDecode } from './common/stuf.js'
import type MinecraftInstance from './minecraft-instance.js'
import type { MinecraftEvents } from './minecraft-thread.js'

export default class ChatManager extends SubInstance<MinecraftInstance> {
  /*
   * It is well known race condition may happen
   * letting some messages arrive earlier than others if they take longer to process.
   *
   * However, forcing them to run in row will create a deadlock
   * if an event expects more messages to be received
   * while holding the older message from finishing its execution.
   *
   * For that reason, the bug is kept as is accepting the problem IF it ever happens.
   */
  private readonly singleton = new PromiseQueue(/* 1 */)
  private readonly chatModules: MinecraftChatMessage[]

  constructor(
    application: Application,
    clientInstance: MinecraftInstance,
    eventHelper: EventHelper<MinecraftInstance>,
    logger: Logger,
    errorHandler: UnexpectedErrorHandler,
    abortSignal: AbortSignal,
    private readonly messageAssociation: MessageAssociation,
    clientEvents: Emittery<FromFunctions<MinecraftEvents>>
  ) {
    super(application, clientInstance, eventHelper, logger, errorHandler, abortSignal)

    clientEvents.on('onChat', async (chat) => {
      await this.onMessage(chat.clean, chat.formatted, chat.jsonMessage).catch(
        this.errorHandler.promiseCatch('processing chat module')
      )
    })

    this.chatModules = [
      AdvertiseChat,
      BlockChat,
      DemoteChat,
      GuildInvite,
      GuildInvited,
      GuildKick,
      GuildMute,
      GuildMuted,
      GuildUnmute,
      JoinChat,
      JoinedChat,
      KickChat,
      LeaveChat,
      LevelChat,
      MuteChat,
      MutedChat,
      NoOfficerChat,
      OfficerChat,
      OfflineChat,
      OnlineChat,
      PrivateChat,
      PromoteChat,
      QuestChat,
      PublicChat,
      RankGiftChat,
      RepeatChat,
      RequestChat,
      RequireGuildChat,
      ThrottleDisabledChat,
      ThrottleEnabledChat,
      UnmuteChat
    ]
  }

  private async onMessage(message: string, rawMessage: string, jsonMessage: unknown): Promise<void> {
    message = stufDecode(message)

    for (const module of this.chatModules) {
      await Promise.resolve(
        module.onChat({
          application: this.application,

          clientInstance: this.clientInstance,
          eventHelper: this.eventHelper,

          logger: this.logger,
          errorHandler: this.errorHandler,
          messageAssociation: this.messageAssociation,

          message: message,
          rawMessage: rawMessage,
          jsonMessage: jsonMessage
        })
      ).catch(this.errorHandler.promiseCatch('handling chat trigger'))
    }

    await this.application.emit('minecraftChat', {
      ...this.eventHelper.fillBaseEvent(),
      message: message,
      rawMessage: rawMessage
    })
  }
}
