import type { ChatCommandContext } from '../../../common/commands.js'
import { ChatCommandGroup, ChatCommandHandler } from '../../../common/commands.js'
import {
  getSelectedSkyblockProfile,
  getUuidIfExists,
  hypixelApiNotSet,
  playerNeverPlayedSkyblock,
  usernameNotExists
} from '../common/utility.js'

export default class Eggs extends ChatCommandHandler {
  /** Numeric entries inside the rabbits object that are not actual rabbits */
  private static readonly NonRabbitKeys = new Set(['faction_level'])
  private static readonly DivineEggs = ['vega', 'starfire', 'orion', 'aurora', 'celestia']
  private static readonly MythicEggs = [
    'dante',
    'einstein',
    'king',
    'galaxy',
    'zorro',
    'mu',
    'napoleon',
    'sigma',
    'omega',
    'zest_zephyr',
    'zeta'
  ]
  constructor() {
    super({
      type: ChatCommandGroup.General,
      id: 'eggs',
      triggers: ['eggs', 'egg'],
      description: "Returns a player's SkyBlock easter eggs stats",
      example: `eggs %s`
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

    const easter = selectedProfile.events?.easter
    const totalChocolate = easter?.total_chocolate ?? 0
    if (totalChocolate === 0) return context.app.i18n.t(($) => $['commands.eggs.none'], { username: givenUsername })

    let totalEggs = 0
    let uniqueEggs = 0
    let mythicEggs = 0
    let divineEggs = 0
    if (easter?.rabbits !== undefined) {
      for (const [rabbitName, RabbitEggCount] of Object.entries(easter.rabbits)) {
        if (Eggs.NonRabbitKeys.has(rabbitName)) continue
        if (typeof RabbitEggCount === 'number') {
          totalEggs += RabbitEggCount
          uniqueEggs++
        }
      }

      for (const mythicEgg of Eggs.MythicEggs) {
        const count = easter.rabbits[mythicEgg] as undefined | number
        if ((count ?? 0) > 0) {
          mythicEggs++
        }
      }
      for (const divineEgg of Eggs.DivineEggs) {
        if (((easter.rabbits[divineEgg] as undefined | number) ?? 0) > 0) {
          divineEggs++
        }
      }
    }

    return context.app.i18n.t(($) => $['commands.eggs.response'], {
      username: givenUsername,
      totalEggs,
      mythicEggs,
      divineEggs,
      uniqueEggs
    })
  }
}
