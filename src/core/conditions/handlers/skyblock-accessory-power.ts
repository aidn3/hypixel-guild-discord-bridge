import Logger from 'log4js'

// eslint-disable-next-line import/no-restricted-paths
import type { ModalOption } from '../../../instance/discord/utility/modal-options.js'
// eslint-disable-next-line import/no-restricted-paths
import { InputStyle, OptionType } from '../../../instance/discord/utility/options-handler.js'
import { parseNumberWithSuffice } from '../../../utility/shared-utility.js'
import type { SkyblockMember } from '../../hypixel/hypixel-skyblock.js'
import { getCurrentAccessoryPower } from '../../hypixel/skyblock-accessory-power.js'
import type {
  ConditionOption,
  ConditionResult,
  HandlerContext,
  HandlerOperationContext,
  HandlerUser,
  SkyblockProfileOptionType
} from '../common.js'
import {
  ConditionHandler,
  ConditionResultType,
  SkyblockProfileOption,
  translateSkyblockProfileTypes
} from '../common.js'
import { formatPrimitiveValue, getSkyblockUserProfiles, noHypixelKey } from '../utilities.js'

export class SkyblockAccessoryPower extends ConditionHandler<ConditionOptions, number> {
  private static readonly MaxPower = 10_000
  private readonly logger = Logger.getLogger('Accessory-Power-Condition')

  override getId(): string {
    return 'reached-hypixel-skyblock-accessory-power'
  }
  override getDisplayName(context: HandlerContext): string {
    return context.application.i18n.t(($) => $['discord.conditions.handler.skyblock-accessory-power.title'])
  }

  override displayCondition(context: HandlerContext, options: ConditionOptions): string {
    const values = {
      from: options.from,
      to: options.to,
      profileTypes: translateSkyblockProfileTypes(options.profileTypes)
    }

    switch (options.powerType) {
      case 'current': {
        return context.application.i18n.t(
          ($) => $['discord.conditions.handler.skyblock-accessory-power.formatted-current'],
          values
        )
      }
      case 'highest': {
        return context.application.i18n.t(
          ($) => $['discord.conditions.handler.skyblock-accessory-power.formatted-highest'],
          values
        )
      }
      default: {
        options.powerType satisfies never
        return this.getDisplayName(context)
      }
    }
  }

  override async meetsCondition(
    context: HandlerOperationContext,
    handlerUser: HandlerUser,
    condition: ConditionOptions
  ): Promise<ConditionResult<number>> {
    const mojangProfile = handlerUser.user.mojangProfile()
    if (mojangProfile === undefined) {
      return {
        type: ConditionResultType.Error,
        reason: context.application.i18n.t(($) => $['conditions.format.not-linked'])
      }
    }

    const hypixel = context.application.hypixel()
    if (hypixel === undefined) return noHypixelKey(context.application.i18n.t).meetsCondition
    const profiles = await getSkyblockUserProfiles(context, hypixel, mojangProfile, condition.profileTypes)
    if (profiles.length === 0) {
      return {
        type: ConditionResultType.Error,
        reason: context.application.i18n.t(($) => $['conditions.format.never-played-skyblock'])
      }
    }

    const powers =
      condition.powerType === 'current'
        ? await this.getCurrentPowers(profiles)
        : profiles.map((profile) => profile.accessory_bag_storage?.highest_magical_power ?? 0)
    if (powers.length === 0) {
      return {
        type: ConditionResultType.Error,
        reason: context.application.i18n.t(($) => $['conditions.format.accessory-bag-unavailable'])
      }
    }

    const bestPower = Math.max(...powers)
    return {
      type:
        bestPower >= condition.from && bestPower <= condition.to ? ConditionResultType.Pass : ConditionResultType.Fail,
      value: bestPower,
      valueFormatted: formatPrimitiveValue(context.application.i18n.t, bestPower)
    }
  }

  /**
   * Profiles with the Inventory API disabled are skipped.
   * @throws Error if a profile has accessory bag data, but its power can't be calculated.
   */
  private async getCurrentPowers(profiles: SkyblockMember[]): Promise<number[]> {
    const powers: number[] = []
    for (const profile of profiles) {
      if (profile.inventory?.bag_contents?.talisman_bag?.data === undefined) {
        // The Inventory API is enabled, but the player never used their accessory bag.
        if (profile.inventory?.inv_contents !== undefined) powers.push(0)
        continue
      }

      const power = await getCurrentAccessoryPower(profile, this.logger)
      // Throw instead of failing the condition, so an outage doesn't get guild members purged or demoted.
      if (power === undefined) throw new Error('Could not calculate the current Accessory Power')
      powers.push(power)
    }

    return powers
  }

  override createCondition(context: HandlerContext, rawOptions: ConditionOption): ConditionOptions | string {
    const range = this.parseRange(rawOptions.range as string)
    if (range === undefined) {
      return context.application.i18n.t(($) => $['conditions.error.invalid-range'], {
        min: 0,
        max: SkyblockAccessoryPower.MaxPower
      })
    }

    const { from, to } = range
    if (from > to) return context.application.i18n.t(($) => $['conditions.format.from-greater-than-to'], { from, to })

    return {
      profileTypes: rawOptions.profileTypes as ConditionOptions['profileTypes'],
      powerType: (rawOptions.powerType as ConditionOptions['powerType'][])[0],
      from,
      to
    }
  }

  private parseRange(range: string): { from: number; to: number } | undefined {
    const parts = range.replaceAll(/[\s,]/g, '').toLowerCase().split('-')
    if (parts.length !== 2) return undefined

    try {
      const [from, to] = parts.map((part) => parseNumberWithSuffice(part))
      if (Math.max(from, to) > SkyblockAccessoryPower.MaxPower) return undefined
      return { from, to }
    } catch {
      return undefined
    }
  }

  public override createOptions(): ModalOption[] {
    return [
      SkyblockProfileOption,
      {
        type: OptionType.PresetList,
        name: 'Accessory Power Type',
        description: 'Which Accessory Power to check.',
        key: 'powerType',
        min: 1,
        max: 1,
        options: [
          {
            label: 'Current',
            value: 'current',
            description: 'From the accessories they have now. Requires their Inventory API to be enabled.'
          },
          { label: 'Highest', value: 'highest', description: 'The highest they have ever reached.' }
        ]
      },
      // One field instead of separate "from" and "to" ones, since Discord allows at most 5 fields
      // and role conditions already add 2 of their own.
      {
        type: OptionType.Text,
        style: InputStyle.Short,
        name: 'Accessory Power Range',
        description: 'The lowest and highest Accessory Power allowed.',
        placeholder: '1000 - 2000',
        key: 'range',
        min: 3,
        max: 30
      }
    ]
  }
}

export type ConditionOptions = SkyblockProfileOptionType & {
  powerType: 'current' | 'highest'
  from: number
  to: number
}
