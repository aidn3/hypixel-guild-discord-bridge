import { ChannelType, Color, GuildPlayerEventType, Platform } from '../../../common/application-event.js'
import type { MinecraftUser, MojangProfile } from '../../../common/user.js'
import type { MinecraftChatContext, MinecraftChatMessage } from '../common/chat-interface.js'

export default {
  onChat: async function (context: MinecraftChatContext): Promise<void> {
    const regex = /^(?:\[[+A-Z]{1,10}] ){0,3}(\w{3,32}) has unmuted (?:\[[+A-Z]{1,10}] ){0,3}(the guild chat|\w{3,32})/g

    const match = regex.exec(context.message)
    if (match != undefined) {
      const responsible = match[1]
      const target = match[2]

      let targetProfile: MojangProfile | undefined
      let targetUser: MinecraftUser | undefined
      if (target !== 'the guild chat') {
        targetProfile = await context.application.mojangApi.profileByUsername(target)
        targetUser = await context.application.core.initializeMinecraftUser(
          {
            id: targetProfile.id,
            name: target
          },
          {}
        )
      }

      const responsibleProfile = await context.application.mojangApi.profileByUsername(responsible)
      const responsibleUser = await context.application.core.initializeMinecraftUser(
        { id: responsibleProfile.id, name: responsible },
        {}
      )

      if (responsible !== (await context.clientInstance.username()) && targetUser !== undefined) {
        await targetUser.forgiveMute(context.eventHelper.fillBaseEvent())
      }

      await context.application.emit('guildPlayer', {
        ...context.eventHelper.fillBaseEvent(),
        platform: Platform.Minecraft,

        color: Color.Good,
        channels: [ChannelType.Officer],

        type: GuildPlayerEventType.Unmute,
        user: targetUser,
        responsible: responsibleUser,

        message: context.message,
        rawMessage: context.rawMessage
      })
    }
  }
} satisfies MinecraftChatMessage
