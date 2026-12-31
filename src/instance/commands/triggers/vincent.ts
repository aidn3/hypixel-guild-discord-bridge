/*
 CREDIT: Dye prediction algorithm by outin1337 (originally written in Kotlin)
 Reddit: https://www.reddit.com/user/outin1337/
 Post: https://www.reddit.com/r/HypixelSkyblock/s/TTHabBKke7

 Rewritten in TypeScript by Fusionist_
*/
import type { ChatCommandContext } from '../../../common/commands.js'
import { ChatCommandGroup, ChatCommandHandler } from '../../../common/commands.js'
import { JavaRandom } from '../../../utility/java-random.js'
import { SkyblockInstant } from '../../../utility/skyblock-instant.js'

/**
 * WARNING: Do not add, remove, or reorder dyes unless you know what you are doing.
 * The prediction splits this list by position (even/odd) and shuffles each half with a seed based on the year.
 * Any change to the list or its order changes the predictions for every year.
 * It must match the dye list and order the game uses. Renaming a dye in place is safe.
 */
const Dyes: readonly string[] = [
  'Celeste',
  'Periwinkle',
  'Holly',
  'Brick Red',
  'Secret',
  'Sangria',
  'Celadon',
  'Pearlescent',
  'Midnight',
  'Necron',
  'Matcha',
  'Archfiend',
  'Bone',
  'Pelt',
  'Nadeshiko',
  'Frostbitten',
  'Iceberg',
  'Brass',
  'Dark Purple',
  'Treasure',
  'Flame',
  'Fossil',
  'Nyanza',
  'Wild Strawberry',
  'Livid',
  'Emerald',
  'Mythological',
  'Mocha',
  'Byzantium',
  'Jade',
  'Aquamarine',
  'Tentacle',
  'Cyclamen',
  'Dung',
  'Mango',
  'Carmine'
]

/**
 * The prediction only matches the game's dye rotation since SkyBlock year 488.
 * Earlier years would give inaccurate results, so they are rejected.
 */
const MinimumYear = 488

interface BoostedDyes {
  doubleDyes: [string, string]
  tripleDye: string
}

export default class Vincent extends ChatCommandHandler {
  constructor() {
    super({
      type: ChatCommandGroup.General,
      id: 'vincent',
      triggers: ['vincent'],
      description: "Predict Vincent's dyes for a SkyBlock year",
      example: `vincent [year]`
    })
  }

  handler(context: ChatCommandContext): string {
    const year = this.parseYear(context.args.at(0))

    if (!Number.isSafeInteger(year) || year < MinimumYear) {
      return context.app.i18n.t(($) => $['commands.vincent.invalid-year'], {
        username: context.username,
        minimumYear: MinimumYear
      })
    }

    const { doubleDyes, tripleDye } = this.predictBoostedDyes(year)
    return context.app.i18n.t(($) => $['commands.vincent.response'], {
      year,
      doubleDye1: doubleDyes[0],
      doubleDye2: doubleDyes[1],
      tripleDye
    })
  }

  private parseYear(argument: string | undefined): number {
    if (argument === undefined) {
      return SkyblockInstant.toSkyblockInstant(Date.now()).year
    }
    if (!/^\d+$/.test(argument)) {
      return Number.NaN
    }
    return Number(argument)
  }

  private predictBoostedDyes(year: number): BoostedDyes {
    const seedYear = year - 1
    const dyesForYear: string[] = []
    for (let index = seedYear % 2; index < Dyes.length; index += 2) {
      dyesForYear.push(Dyes[index])
    }

    new JavaRandom(BigInt(seedYear)).shuffleInPlace(dyesForYear)

    // After shuffling, positions 0 and 2 are the 2x dyes and position 1 is the 3x dye.
    return {
      doubleDyes: [dyesForYear[0], dyesForYear[2]],
      tripleDye: dyesForYear[1]
    }
  }
}
