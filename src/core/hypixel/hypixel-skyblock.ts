/* eslint-disable @typescript-eslint/naming-convention */
import type { HypixelSuccessResponse } from './hypixel-api.js'

export interface SkyblockProfilesResponse extends HypixelSuccessResponse {
  profiles: SkyblockProfile[] | null
}

export interface SkyblockProfile {
  profile_id: string
  members: Record<string, SkyblockMember>
  banking?: { balance: number }
  game_mode?: 'ironman' | 'bingo' | 'island'
  cute_name: string
  selected: boolean
}

export interface SkyblockMember {
  leveling?: { experience: number }
  player_id: string
  currencies?: {
    coin_purse?: number
    motes_purse?: number
    essence?: Record<
      'WITHER' | 'DRAGON' | 'UNDEAD' | 'DIAMOND' | 'SPIDER' | 'GOLD' | 'ICE' | 'CRIMSON',
      { current: number }
    >
  }
  dungeons: SkyblockDungeons | undefined
  rift?: SkyblockRift
  fairy_soul?: { total_collected: number }
  trophy_fish?: Record<string, number> & { last_caught?: string; rewards?: number[] }
  accessory_bag_storage?: {
    selected_power?: string
    highest_magical_power: number
    tuning: { slot_0?: Record<string, number> }
  }
  mining_core?: {
    powder_mithril?: number
    powder_gemstone?: number
    powder_glacite?: number
    crystals?: {
      jade_crystal: MiningCrystal
      amber_crystal: MiningCrystal
      topaz_crystal: MiningCrystal
      sapphire_crystal: MiningCrystal
      amethyst_crystal: MiningCrystal
    }
  }
  collection?: Record<string, number>
  bestiary?: {
    kills: Record<string, number> & { last_killed_mob: string }
    milestone?: { last_claimed_milestone?: number }
  }
  inventory?: {
    bag_contents?: { talisman_bag?: SkyblockInventory }
    inv_armor?: SkyblockInventory
    inv_contents?: SkyblockInventory
    equipment_contents?: SkyblockInventory
    sacks_counts: Record<string, number>
    backpack_contents?: {
      0?: SkyblockInventory
      1?: SkyblockInventory
      2?: SkyblockInventory
      3?: SkyblockInventory
      4?: SkyblockInventory
      5?: SkyblockInventory
      6?: SkyblockInventory
      7?: SkyblockInventory
      8?: SkyblockInventory
      9?: SkyblockInventory
      10?: SkyblockInventory
      11?: SkyblockInventory
      12?: SkyblockInventory
      13?: SkyblockInventory
      14?: SkyblockInventory
      15?: SkyblockInventory
      16?: SkyblockInventory
      17?: SkyblockInventory
    }
    personal_vault_contents?: SkyblockInventory
    ender_chest_contents?: SkyblockInventory
  }
  loadout?: {
    armor?: Record<string /* number as string */, ArmorLoadout> & { equipped_set: number }
  }
  profile: { bank_account?: number }
  player_stats?: {
    rift?: { lifetime_motes_earned?: number }
    mythos?: { burrows_chains_complete?: { LEGENDARY?: number; MYTHIC?: number }; kills?: number }
  }
  player_data?: {
    experience?: {
      SKILL_FISHING?: number
      SKILL_ALCHEMY?: number
      SKILL_RUNECRAFTING?: number
      SKILL_HUNTING?: number
      SKILL_MINING?: number
      SKILL_FARMING?: number
      SKILL_ENCHANTING?: number
      SKILL_TAMING?: number
      SKILL_FORAGING?: number
      SKILL_SOCIAL?: number
      SKILL_CARPENTRY?: number
      SKILL_COMBAT?: number
    }
    perks?: Record<string, number>
  }
  attributes?: {
    stacks: Record<string, number>
  }
  nether_island_player_data?: {
    abiphone?: { active_contacts?: string[] }
    selected_faction?: string
    mages_reputation?: number
    barbarians_reputation?: number

    dojo?: Partial<{
      dojo_points_mob_kb: number
      dojo_points_wall_jump: number
      dojo_points_sword_swap: number
      dojo_points_archer: number
      dojo_points_snake: number
      dojo_points_fireball: number
      dojo_points_lock_head: number
    }>

    kuudra_completed_tiers: Kuudra
  }
  slayer: SlayerProfile | undefined
  jacobs_contest?: {
    perks?: {
      farming_level_cap: number
      double_drops: number
    }
    unique_brackets: {
      platinum?: string[]
      diamond?: string[]
      gold?: string[]
      silver?: string[]
      bronze?: string[]
    }
  }
  skill_tree?: {
    experience?: {
      foraging?: number
      mining?: number
    }
    nodes: {
      foraging?: {
        center_of_the_forest?: number
      }
      mining?: {
        core_of_the_mountain?: number
        quick_forge?: number
      }
      mining_2?: {
        core_of_the_mountain?: number
        quick_forge?: number
      }
      mining_3?: {
        core_of_the_mountain?: number
        quick_forge?: number
      }
      mining_4?: {
        core_of_the_mountain?: number
        quick_forge?: number
      }
      mining_5?: {
        core_of_the_mountain?: number
        quick_forge?: number
      }
    }
    selected_skill_tree_slot?: {
      mining?: number
    }
  }
  foraging_core?: {
    whispers?: {
      forest?: { total?: number }
      desert?: { total?: number }
    }
  }
  glacite_player_data?: {
    corpses_looted?: {
      lapis?: number
      umber?: number
      tungsten?: number
      vanguard?: number
    }
    mineshafts_entered?: number
  }
  garden_player_data?: {
    copper?: number
  }
  foraging?: {
    starlyn?: {
      personal_bests?: {
        agatha?: number
        FIG_LOG?: number
        MANGROVE_LOG?: number
      }
    }
  }
  safari?: {
    biome_captures?: {
      icy?: number
      cavern?: number
      forest?: number
      haunted?: number
    }
    discovered_sparkling_critters?: string[]
    total_captured_sparkling_critters?: number
  }
  events?: SkyblockPlayerEvents
  pets_data?: Partial<{ pet_care: { pet_types_sacrificed?: string[] } }>
  essence?: SkyblockEssence
  forge?: SkyblockForge
}

export interface SkyblockInventory {
  type: 0
  data: string
}

export interface ArmorLoadout {
  id: number
  HELMET?: SkyblockInventory
  LEGGINGS?: SkyblockInventory
  BOOTS?: SkyblockInventory
  CHESTPLATE?: SkyblockInventory
}

export interface SkyblockEssence {
  perks?: SkyblockEssencePerks
}

export interface SkyblockEssencePerks {
  cold_efficiency?: number
  heart_of_gold?: number
  diamond_in_the_rough?: number
  toxophilite?: number
  unbridled_rage?: number
}

export interface Kuudra {
  none?: number
  hot?: number
  burning?: number
  fiery?: number
  infernal?: number
}

export interface SkyblockDungeons {
  dungeon_types: SkyblockDungeonsTypes
  player_classes?: Record<'healer' | 'mage' | 'berserk' | 'archer' | 'tank', SkyblockDungeonsClass | undefined>
  treasures?: { runs?: (SkyblockDungeonRun | SkyblockKuudraRun)[] }
  secrets?: number
  daily_runs?: { completed_runs_count?: number }
}

export interface SkyblockDungeonsTypes {
  catacombs: SkyblockDungeonsCatacombs
  master_catacombs?: SkyblockDungeonsMasterCatacombs
}

export type DungeonFloors = '1' | '2' | '3' | '4' | '5' | '6' | '7'
export type DungeonFloorsWithEntrance = '0' | DungeonFloors

export interface SkyblockDungeonsCatacombs {
  experience?: number
  tier_completions: Record<DungeonFloorsWithEntrance | 'total', number | undefined> | undefined
  fastest_time: Record<DungeonFloorsWithEntrance | 'best', number | undefined> | undefined
  fastest_time_s: Record<DungeonFloors | 'best', number | undefined> | undefined
  fastest_time_s_plus: Record<DungeonFloors | 'best', number | undefined> | undefined
}

export interface SkyblockDungeonsMasterCatacombs {
  tier_completions?: Record<DungeonFloors | 'total', number | undefined> | undefined
  fastest_time: Record<DungeonFloors | 'best', number | undefined> | undefined
  fastest_time_s: Record<DungeonFloors | 'best', number | undefined> | undefined
  fastest_time_s_plus: Record<DungeonFloors | 'best', number | undefined> | undefined
}

export interface SkyblockDungeonsClass {
  experience?: number
}

export interface SkyblockDungeonRun {
  type: 'DUNGEON'
  completion_ts: number
  dungeon_type: 'catacombs' | 'master_catacombs'
  dungeon_tier: number
  participants: { player_uuid: string; display_name: string }[]
}

export interface SkyblockKuudraRun {
  type: 'KUUDRA'
  completion_ts: number
  tier_id: 'BASIC' | 'HOT' | 'BURNING' | 'FIERY' | 'INFERNAL'
  participants: { player_uuid: string; display_name: string }[]
}

export interface SkyblockRift {
  access?: { consumed_prism?: boolean }
  gallery?: { secured_trophies?: RiftSecureTrophies[] }
}

export interface RiftSecureTrophies {
  type: RiftTrophyType
  timestamp: number
}

export type RiftTrophyType =
  'wyldly_supreme' | 'mirrored' | 'chicken_n_egg' | 'citizen' | 'lazy_living' | 'slime' | 'vampiric' | 'mountain'

export interface SlayerProfile {
  slayer_bosses: {
    zombie: Slayer
    spider: Slayer
    wolf: Slayer
    enderman: Slayer
    blaze: Slayer
    vampire: Slayer
  }
}

export interface Slayer {
  xp?: number
  boss_kills_tier_0?: number
  boss_kills_tier_1?: number
  boss_kills_tier_2?: number
  boss_kills_tier_3?: number
  boss_kills_tier_4?: number
}

export interface MiningCrystal {
  total_placed?: number
}

export interface NewsResponse extends HypixelSuccessResponse {
  items: {
    link: string
    text: string
    title: string
  }[]
}

export interface SkyblockPlayerEvents {
  easter?: SkyblockPlayerEaster
}

export interface SkyblockPlayerEaster {
  total_chocolate?: number
  shop?: { chocolate_spent?: number }
  chocobits?: {
    total_found?: number
    owned?: {
      id: number
    }[]
  }
  rabbits: Record<string, number | object> & {
    selected_faction?: string
  }
}

export interface SkyblockForge {
  forge_processes: { forge_1: Record<'1' | '2' | '3' | '4' | '5' | '6' | '7', SkyblockForgeEntry> }
}

export interface SkyblockForgeEntry {
  id: string
  startTime: number
  processTimeModifier?: number
}

export interface MayorResponse extends HypixelSuccessResponse {
  mayor: MayorCandidate & { minister?: { name: string; perk: MayorPerk }; election: MayorElection }
  current?: MayorElection
}

export interface MayorElection {
  candidates: MayorCandidate[]
}

export interface MayorCandidate {
  key: string
  name: string
  perks: MayorPerk[]
  votes?: number
}

export interface MayorPerk {
  name: string
  minister: boolean
}

export interface Bazaar extends HypixelSuccessResponse {
  products: Record<string, BazaarItem>
}

export interface BazaarItem {
  sell_summary: { pricePerUnit: number }[]
  quick_status: { sellPrice: number; buyPrice: number }
}

export interface GardenResponse extends HypixelSuccessResponse {
  garden: Garden | undefined
}

export interface Garden {
  garden_experience: number
  commission_data: { completed: Record<string, number> }
  resources_collected: Record<string, number>
  crop_upgrade_levels: Record<string, number>
}

export interface SkyblockMuseumResponse extends HypixelSuccessResponse {
  members: Record<string, unknown>
}

export interface HypixelSkyblockSkillsResponse extends HypixelSuccessResponse {
  lastUpdated: number
  version: string
  skills: HypixelSkyblockSkills
}

export interface HypixelSkyblockSkills {
  FARMING: HypixelSkyblockSkill
  MINING: HypixelSkyblockSkill
  COMBAT: HypixelSkyblockSkill
  FORAGING: HypixelSkyblockSkill
  FISHING: HypixelSkyblockSkill
  ENCHANTING: HypixelSkyblockSkill
  ALCHEMY: HypixelSkyblockSkill
  CARPENTRY: HypixelSkyblockSkill
  RUNECRAFTING: HypixelSkyblockSkill
  SOCIAL: HypixelSkyblockSkill
  TAMING: HypixelSkyblockSkill
  HUNTING: HypixelSkyblockSkill
}

export interface HypixelSkyblockSkill {
  name: string
  description: string
  maxLevel: number
  levels: HypixelSkyblockSkillLevel[]
}

export interface HypixelSkyblockSkillLevel {
  level: number
  totalExpRequired: number
  unlocks: string[]
}

export interface SkyblockBingoResponse extends HypixelSuccessResponse {
  events?: {
    key: number
    points: number
    completed_goals: string[]
  }[]
}

export interface SkyblockBingoResourcesResponse extends HypixelSuccessResponse {
  id: number
}

/* eslint-enable @typescript-eslint/naming-convention */

export function getDungeonLevelWithOverflow(experience: number): number {
  const DungeonXp = [
    50, 75, 110, 160, 230, 330, 470, 670, 950, 1340, 1890, 2665, 3760, 5260, 7380, 10_300, 14_400, 20_000, 27_600,
    38_000, 52_500, 71_500, 97_000, 132_000, 180_000, 243_000, 328_000, 445_000, 600_000, 800_000, 1_065_000, 1_410_000,
    1_900_000, 2_500_000, 3_300_000, 4_300_000, 5_600_000, 7_200_000, 9_200_000, 1.2e7, 1.5e7, 1.9e7, 2.4e7, 3e7, 3.8e7,
    4.8e7, 6e7, 7.5e7, 9.3e7, 1.1625e8
  ]
  const PerLevel = 200_000_000
  const Max50Xp = 569_809_640

  if (experience > Max50Xp) {
    // account for overflow
    const remainingExperience = experience - Max50Xp
    const extraLevels = Math.floor(remainingExperience / PerLevel)
    const fractionLevel = (remainingExperience % PerLevel) / PerLevel

    return 50 + extraLevels + fractionLevel
  }

  let totalLevel = 0
  let remainingXP = experience

  for (const [index, levelXp] of DungeonXp.entries()) {
    if (remainingXP > levelXp) {
      totalLevel = index + 1
      remainingXP -= levelXp
    } else {
      break
    }
  }

  const fractionLevel = remainingXP / DungeonXp[totalLevel]
  return totalLevel + fractionLevel
}

export function kuudraCollection(stats: Kuudra): number {
  let count = 0

  if (stats.none) count += stats.none
  if (stats.hot) count += stats.hot * 2
  if (stats.burning) count += stats.burning * 3
  if (stats.fiery) count += stats.fiery * 4
  if (stats.infernal) count += stats.infernal * 5

  return count
}

/* eslint-disable @typescript-eslint/naming-convention */

export interface SkyblockItems extends HypixelSuccessResponse {
  items: {
    id?: string
    npc_sell_price?: number
  }[]
}

const SlayerExpTable = {
  /* eslint-disable @typescript-eslint/naming-convention */
  1: 5,
  2: 15,
  3: 200,
  4: 1000,
  5: 5000,
  6: 20_000,
  7: 100_000,
  8: 400_000,
  9: 1_000_000
  /* eslint-enable @typescript-eslint/naming-convention */
}
const VampExpTable = {
  /* eslint-disable @typescript-eslint/naming-convention */
  1: 20,
  2: 75,
  3: 240,
  4: 840,
  5: 2400
  /* eslint-enable @typescript-eslint/naming-convention */
}

export const SlayerHighestTierTable = {
  // 1 less due to index starting at 0
  zombie: 4,
  spider: 4,
  wolf: 3,
  enderman: 3,
  blaze: 3,
  vampire: 4
}

export const SlayerHighestLevel: Record<keyof SlayerProfile['slayer_bosses'], number> = {
  zombie: 9,
  spider: 9,
  wolf: 9,
  enderman: 9,
  blaze: 9,
  vampire: 5
}

export function getSlayerLevel(
  exp: number,
  slayer: 'zombie' | 'spider' | 'wolf' | 'enderman' | 'blaze' | 'vampire'
): number {
  let maxLevel: number
  let expTable: Record<number, number>

  if (slayer === 'vampire') {
    maxLevel = 5 // vampire slayer only goes to level 5
    expTable = VampExpTable
  } else {
    maxLevel = 9
    expTable = SlayerExpTable
  }

  let level = 0
  for (let x = 1; x <= maxLevel && expTable[x] <= exp; x++) {
    level = x
  }

  // Overflow level calculations
  if (slayer === 'vampire' && exp > 2400) {
    const overflowExperience = exp - 2400
    level += Math.floor(overflowExperience / 2400)
  } else if (exp > 1_000_000) {
    const overflowExperience = exp - 1_000_000
    level += Math.floor(overflowExperience / 1_000_000)
  }
  return level
}

export function getSkills(skills: HypixelSkyblockSkills, profile: SkyblockMember) {
  const experience = profile.player_data?.experience

  /*
   * Skills count may change in the future. This keeps it updated.
   * "Social" and "Runecrafting" skills are ignored since they are cosmetic only.
   */
  const officialSkillsCount = Object.keys(skills).length - 2

  const resultSkills = {
    farming: {
      cosmetic: false,
      capped: getSkillLevel(skills.FARMING, experience?.SKILL_FARMING ?? 0),
      uncapped: getSkillLevelUncapped(skills.COMBAT, skills.FARMING, experience?.SKILL_FARMING ?? 0)
    },
    mining: {
      cosmetic: false,
      capped: getSkillLevel(skills.MINING, experience?.SKILL_MINING ?? 0),
      uncapped: getSkillLevelUncapped(skills.COMBAT, skills.MINING, experience?.SKILL_MINING ?? 0)
    },
    combat: {
      cosmetic: false,
      capped: getSkillLevel(skills.COMBAT, experience?.SKILL_COMBAT ?? 0),
      uncapped: getSkillLevelUncapped(skills.COMBAT, skills.COMBAT, experience?.SKILL_COMBAT ?? 0)
    },
    foraging: {
      cosmetic: false,
      capped: getSkillLevel(skills.FORAGING, experience?.SKILL_FORAGING ?? 0),
      uncapped: getSkillLevelUncapped(skills.COMBAT, skills.FORAGING, experience?.SKILL_FORAGING ?? 0)
    },
    fishing: {
      cosmetic: false,
      capped: getSkillLevel(skills.FISHING, experience?.SKILL_FISHING ?? 0),
      uncapped: getSkillLevelUncapped(skills.COMBAT, skills.FISHING, experience?.SKILL_FISHING ?? 0)
    },
    enchanting: {
      cosmetic: false,
      capped: getSkillLevel(skills.ENCHANTING, experience?.SKILL_ENCHANTING ?? 0),
      uncapped: getSkillLevelUncapped(skills.COMBAT, skills.ENCHANTING, experience?.SKILL_ENCHANTING ?? 0)
    },
    alchemy: {
      cosmetic: false,
      capped: getSkillLevel(skills.ALCHEMY, experience?.SKILL_ALCHEMY ?? 0),
      uncapped: getSkillLevelUncapped(skills.COMBAT, skills.ALCHEMY, experience?.SKILL_ALCHEMY ?? 0)
    },
    carpentry: {
      cosmetic: false,
      capped: getSkillLevel(skills.CARPENTRY, experience?.SKILL_CARPENTRY ?? 0),
      uncapped: getSkillLevelUncapped(skills.COMBAT, skills.CARPENTRY, experience?.SKILL_CARPENTRY ?? 0)
    },
    runecrafting: {
      cosmetic: true,
      capped: getSkillLevel(skills.RUNECRAFTING, experience?.SKILL_RUNECRAFTING ?? 0),
      uncapped: getSkillLevelUncapped(skills.COMBAT, skills.RUNECRAFTING, experience?.SKILL_RUNECRAFTING ?? 0)
    },
    taming: {
      cosmetic: false,
      capped: getSkillLevel(skills.TAMING, experience?.SKILL_TAMING ?? 0),
      uncapped: getSkillLevelUncapped(skills.COMBAT, skills.TAMING, experience?.SKILL_TAMING ?? 0)
    },
    hunting: {
      cosmetic: false,
      capped: getSkillLevel(skills.HUNTING, experience?.SKILL_HUNTING ?? 0),
      uncapped: getSkillLevelUncapped(skills.COMBAT, skills.HUNTING, experience?.SKILL_HUNTING ?? 0)
    }
  }

  const totalCappedLevels = Object.values(resultSkills)
    .filter((skill) => !skill.cosmetic)
    .map((skill) => skill.capped)
    .reduce((a, b) => a + b, 0)

  const totalUncappedLevels = Object.values(resultSkills)
    .filter((skill) => !skill.cosmetic)
    .map((skill) => skill.uncapped)
    .reduce((a, b) => a + b, 0)

  return {
    ...resultSkills,
    average: {
      capped: totalCappedLevels / officialSkillsCount,
      uncapped: totalUncappedLevels / officialSkillsCount
    }
  }
}

export function getSkillLevel(skill: HypixelSkyblockSkill, experience: number): number {
  const xpRequired = skill.levels.map((level) => level.totalExpRequired)
  const index = xpRequired.findLastIndex((level) => level <= experience)

  if (index === -1) {
    return experience / xpRequired[0]
  } else if (index === xpRequired.length - 1) {
    return xpRequired.length
  } else {
    let level = index + 1
    const remainingExperience = experience - xpRequired[index]
    const experienceRequiredNextLevel = xpRequired[index + 1] - xpRequired[index]
    level += remainingExperience / experienceRequiredNextLevel
    return level
  }
}

/*
 * Alternative leveling is required since some skills are capped
 * and need to supplement their levels with another
 * that has the required levels data.
 *
 * It isn't perfect, but it will give a more precise approximation to the uncapped level.
 */
export function getSkillLevelUncapped(
  alternativeSkill: HypixelSkyblockSkill,
  skill: HypixelSkyblockSkill,
  experience: number
): number {
  const levelingTable = skill.levels.map((level, index, array) =>
    index === 0 ? level.totalExpRequired : level.totalExpRequired - array[index - 1].totalExpRequired
  )
  const alternativeLevelingTable = alternativeSkill.levels.map((level, index, array) =>
    index === 0 ? level.totalExpRequired : level.totalExpRequired - array[index - 1].totalExpRequired
  )

  let level = 0
  let nextLevelExperience = levelingTable[level]
  let skillOverflowSlope = 600_000

  while (experience >= nextLevelExperience) {
    level++
    experience -= nextLevelExperience

    if (level >= levelingTable.length) {
      if (level < alternativeLevelingTable.length) {
        nextLevelExperience = alternativeLevelingTable[level]
      } else {
        nextLevelExperience += skillOverflowSlope
        if (level % 10 === 0 && level != 60) skillOverflowSlope *= 2
      }
    } else {
      nextLevelExperience = levelingTable[level]
    }
  }

  return level + experience / nextLevelExperience
}

export const TotalUniqueTrophyFish = 18
