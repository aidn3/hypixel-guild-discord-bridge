import assert from 'node:assert'

import type { Client, Guild, GuildMemberEditOptions } from 'discord.js'
import { DiscordAPIError, userMention } from 'discord.js'
import type { Logger } from 'log4js'

import type Application from '../../../application.js'
import type EventHelper from '../../../common/event-helper.js'
import SubInstance from '../../../common/sub-instance.js'
import type UnexpectedErrorHandler from '../../../common/unexpected-error-handler.js'
import type {
  ConditionHandler,
  ConditionOption,
  ConditionResult,
  ConditionValue
} from '../../../core/conditions/common.js'
import { ConditionResultType, OnUnmet } from '../../../core/conditions/common.js'
import type { NicknameCondition, RoleCondition } from '../../../core/discord/user-conditions.js'
import { CanNotResolve } from '../../../core/placeholder/common.js'
import type DiscordInstance from '../discord-instance.js'

import type { UpdateContext, UpdateGuildContext, UpdateMemberContext } from './common.js'

export default class ConditionsManager extends SubInstance<DiscordInstance, Client> {
  constructor(
    application: Application,
    clientInstance: DiscordInstance,
    eventHelper: EventHelper<DiscordInstance>,
    logger: Logger,
    errorHandler: UnexpectedErrorHandler,
    abortSignal: AbortSignal
  ) {
    super(application, clientInstance, eventHelper, logger, errorHandler, abortSignal)

    const client = clientInstance.getClient()
    client.on('guildDelete', (guild) => {
      if (!guild.available) return
      this.application.core.discordUserConditions.purgeGuildId(guild.id)
    })

    client.on('guildMemberRemove', (member) => {
      this.application.core.discordUserConditions.purgeDeletedUsers(member.guild.id, [member.user.id])
    })
  }

  public async updateGuild(context: UpdateContext, guild: Guild): Promise<void> {
    if (context.abortSignal.aborted) return

    const conditions = context.application.core.discordUserConditions.getAllConditions(guild.id)
    const guildContext = {
      ...context,
      conditionsRegistry: context.application.core.conditonsRegistry,
      placeholderManager: context.application.core.placeHolder,
      rolesConditions: conditions.roles,
      nicknameConditions: conditions.nicknames
    } satisfies UpdateGuildContext

    const allMembers = await guild.members.fetch()
    context.progress.totalUsers += allMembers.size

    for (const guildMember of allMembers.values()) {
      // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
      if (context.abortSignal.aborted) return

      if (guildMember.user.bot) continue

      const user = await this.application.core.initializeDiscordUser(
        this.clientInstance.profileByUser(guildMember.user, guildMember)
      )

      const memberContext = { guildMember, user }
      const result = await this.resolveMemberUpdate(guildContext, memberContext)
      // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
      if (context.abortSignal.aborted) return
      if (result === undefined) continue

      try {
        if (result.payload) await this.updateMemberViaCache(guildContext, memberContext, result.payload)
      } catch (error: unknown) {
        if (error instanceof DiscordAPIError && error.code === 50_013) {
          context.progress.errors.push(`Failed updating user ${guildMember.id} due to missing permissions`)
        }
      }
    }

    context.progress.processedGuilds++
  }

  public async updateMember(context: UpdateContext, member: UpdateMemberContext): Promise<UpdateResult> {
    assert.ok(!member.guildMember.user.bot)

    if (context.abortSignal.aborted) return { payload: undefined, roles: [], nicknames: [] }

    const conditions = context.application.core.discordUserConditions.getAllConditions(member.guildMember.guild.id)
    const guildContext = {
      ...context,
      conditionsRegistry: context.application.core.conditonsRegistry,
      placeholderManager: context.application.core.placeHolder,
      rolesConditions: conditions.roles,
      nicknameConditions: conditions.nicknames
    } satisfies UpdateGuildContext

    const result = await this.resolveMemberUpdate(guildContext, member)
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
    if (context.abortSignal.aborted || result === undefined) return { payload: undefined, roles: [], nicknames: [] }

    try {
      if (result.payload) await this.updateMemberViaCache(guildContext, member, result.payload)
    } catch (error: unknown) {
      if (error instanceof DiscordAPIError && error.code === 50_013) {
        context.progress.errors.push(
          `Failed updating user ${userMention(member.guildMember.id)} due to missing permissions`
        )
      } else {
        throw error
      }
    }

    return result
  }

  private async updateMemberViaCache(
    context: UpdateGuildContext,
    memberContext: UpdateMemberContext,
    editOptions: GuildMemberEditOptions
  ): Promise<void> {
    if (context.abortSignal.aborted) return

    const guildMember = memberContext.guildMember
    this.logger.debug(`Updating member ${guildMember.user.id} for guild ${guildMember.guild.id}`)

    this.logger.debug(
      `Updating member ${guildMember.user.id} for guild ${userMention(guildMember.guild.id)} with reason: ${editOptions.reason}`
    )
    await guildMember.edit(editOptions)
    context.application.core.discordUserConditions.userUpdated(guildMember.guild.id, guildMember.user.id)

    context.progress.processedUsers++
    return
  }

  /**
   * Resolve what to update in a guild member.
   * Note if {@link context#abortSignal} is aborted, <code>undefined</code> is returned.
   */
  private async resolveMemberUpdate(
    context: UpdateGuildContext,
    memberContext: UpdateMemberContext
  ): Promise<UpdateResult | undefined> {
    if (context.abortSignal.aborted) return undefined

    const editOptions: GuildMemberEditOptions = {}
    const roles = await this.updateRoles(context, memberContext, editOptions)
    const nicknames = await this.updateMemberNicknames(context, memberContext, editOptions)

    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
    if (context.abortSignal.aborted) return undefined

    const payload = Object.keys(editOptions).length > 0 ? editOptions : undefined
    if (payload !== undefined) editOptions.reason = context.updateReason

    return {
      payload: payload,
      roles: roles,
      nicknames: nicknames
    }
  }

  private async updateRoles(
    context: Readonly<UpdateGuildContext>,
    memberContext: UpdateMemberContext,
    editPayload: GuildMemberEditOptions
  ): Promise<ConditionUpdateResult<RoleCondition>[]> {
    const result: ConditionUpdateResult<RoleCondition>[] = []
    const assignedRoles = new Set<string>(memberContext.guildMember.roles.cache.keys())
    const roleAlreadyGiven = new Set<string>()
    let changed = false

    for (const condition of context.rolesConditions) {
      if (context.abortSignal.aborted) return result
      context.progress.processedRoles++

      const handler = context.conditionsRegistry.get(condition.typeId)
      if (handler === undefined) {
        result.push({ result: undefined, condition: condition, handler: undefined })
        continue
      }

      let meetsCondition: boolean
      try {
        const conditionResult = await handler.meetsCondition(context, memberContext, condition.options)
        result.push({ result: conditionResult, condition: condition, handler: handler })
        meetsCondition = conditionResult.type === ConditionResultType.Pass
      } catch {
        meetsCondition = false
      }

      const assignedRolesSize = assignedRoles.size
      if (meetsCondition) {
        assignedRoles.add(condition.roleId)
        roleAlreadyGiven.add(condition.roleId)
      } else if (condition.onUnmet === OnUnmet.Remove) {
        // Don't remove the role since another condition already added it
        if (!roleAlreadyGiven.has(condition.roleId)) {
          assignedRoles.delete(condition.roleId)
        }
        // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
      } else if (condition.onUnmet === OnUnmet.Keep) {
        // do nothing
      } else {
        condition.onUnmet satisfies never
      }

      if (assignedRolesSize !== assignedRoles.size) {
        changed = true
      }
    }

    if (changed) editPayload.roles = [...assignedRoles]
    return result
  }

  private async updateMemberNicknames(
    context: Readonly<UpdateGuildContext>,
    memberContext: UpdateMemberContext,
    editPayload: GuildMemberEditOptions
  ): Promise<ConditionUpdateResult<NicknameCondition>[]> {
    const result: ConditionUpdateResult<NicknameCondition>[] = []

    const cache = new Map<string, string>()
    const custom = {}
    for (const condition of context.nicknameConditions) {
      if (context.abortSignal.aborted) return result
      context.progress.processedNicknames++

      const handler = context.conditionsRegistry.get(condition.typeId)
      if (handler === undefined) {
        result.push({ result: undefined, condition: condition, handler: undefined })
        continue
      }

      let meetsCondition: boolean
      try {
        const conditionResult = await handler.meetsCondition(context, memberContext, condition.options)
        result.push({ result: conditionResult, condition: condition, handler: handler })
        meetsCondition = conditionResult.type === ConditionResultType.Pass
      } catch {
        meetsCondition = false
      }

      if (meetsCondition) {
        try {
          editPayload.nick = await context.placeholderManager.resolvePlaceholder(
            {
              cachedPlaceholders: cache,
              customPlaceholders: custom,
              throwOnAnyFail: false,
              user: memberContext.user,
              application: context.application,
              startTime: context.startTime
            },
            condition.nickname
          )
        } catch (error: unknown) {
          if (!(error instanceof CanNotResolve)) {
            // TODO: show an error maybe?
          }
        }
      }
    }

    return result
  }
}

export interface ConditionUpdateResult<T> {
  condition: T
  handler: ConditionHandler<ConditionOption, ConditionValue> | undefined
  result: ConditionResult<ConditionValue> | undefined
}

export interface UpdateResult {
  payload: GuildMemberEditOptions | undefined
  roles: ConditionUpdateResult<RoleCondition>[]
  nicknames: ConditionUpdateResult<NicknameCondition>[]
}
