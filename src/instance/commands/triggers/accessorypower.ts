import type { ChatCommandContext } from '../../../common/commands.js'
import { ChatCommandGroup, ChatCommandHandler } from '../../../common/commands.js'
import { getCurrentAccessoryPower } from '../../../core/hypixel/skyblock-accessory-power.js'
import {
  getSelectedSkyblockProfile,
  getUuidIfExists,
  hypixelApiNotSet,
  playerNeverPlayedSkyblock,
  usernameNotExists
} from '../common/utility.js'

export default class AccessoryPower extends ChatCommandHandler {
  constructor() {
    super({
      type: ChatCommandGroup.General,
      id: 'magical-power',
      triggers: ['accessorypower', 'ap', 'power', 'accessories', 'acc', 'talisman', 'talismans', 'talismen', 'mp'],
      description: "Returns a player's SkyBlock accessory power",
      example: `mp %s`
    })
  }

  async handler(context: ChatCommandContext): Promise<string> {
    const givenUsername = context.args[0] ?? context.username

    const uuid = await getUuidIfExists(context.app.mojangApi, givenUsername)
    if (uuid == undefined) return usernameNotExists(context, givenUsername)

    const hypixel = context.app.hypixel()
    if (hypixel === undefined) return hypixelApiNotSet(context)
    const selectedProfile = await getSelectedSkyblockProfile(hypixel, uuid)
    if (!selectedProfile) return playerNeverPlayedSkyblock(context, givenUsername)

    const noValue = '(none)'

    const currentAccessoryPower = await getCurrentAccessoryPower(selectedProfile, context.logger)
    const highestAccessoryPower = selectedProfile.accessory_bag_storage?.highest_magical_power ?? 0
    const stone = selectedProfile.accessory_bag_storage?.selected_power ?? noValue
    const tuning = selectedProfile.accessory_bag_storage?.tuning.slot_0

    let result = `${givenUsername}:`
    if (currentAccessoryPower === undefined) {
      result += ` Highest AP ${highestAccessoryPower.toLocaleString('en-US')}`
    } else if (highestAccessoryPower > currentAccessoryPower) {
      result += ` AP ${currentAccessoryPower.toLocaleString('en-US')} (Highest ${highestAccessoryPower.toLocaleString('en-US')})`
    } else {
      result += ` AP ${currentAccessoryPower.toLocaleString('en-US')}`
    }
    result += ` - Stone: ${stone}`
    result += ` - Tuning: `

    if (tuning) {
      const entries = Object.entries(tuning).filter(([, value]) => value > 0)

      if (entries.length === 0) {
        result += noValue
      } else {
        entries.sort(([, a], [, b]) => b - a)
        for (const [key, value] of entries) {
          result += `${value.toLocaleString('en-US')}${this.translatePower(key)}`
        }
      }
    } else {
      result += noValue
    }

    return result
  }

  private translatePower(power: string): string {
    return power
      .split('_')
      .map((name) => name.slice(0, 1))
      .join('')
  }
}
