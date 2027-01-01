/*
 * Known issue: outdated profiles with both a Bait Ring and a Spiked Atrocity show too much AP.
 *
 * Before SkyBlock 0.28, these were in the same upgrade chain, so only the Spiked Atrocity counted.
 * NEU's list only has the latest chains, where they are separate, so we count both.
 * For example, 8 + 12 = 20 AP instead of 12.
 *
 * Don't group them to fix this. Both count on updated profiles, so those would show too little AP.
 */

import DefaultAxios from 'axios'
import type { Logger } from 'log4js'
import PromiseQueue from 'promise-queue'

import Duration from '../../utility/duration.js'
import { parseEncodedNbt } from '../../utility/nbt.js'

import type { SkyblockMember } from './hypixel-skyblock.js'

/* eslint-disable @typescript-eslint/naming-convention */
interface AccessoryBagNbt {
  i?: AccessoryBagSlot[]
}

interface AccessoryBagSlot {
  Count?: number
  tag?: {
    display?: {
      Lore?: string[]
    }
    ExtraAttributes?: {
      id?: string
    }
  }
}

interface NeuMiscConstants {
  talisman_upgrades: Record<string, string[]>
  ignored_talisman: string[]
}
/* eslint-enable @typescript-eslint/naming-convention */

interface NeuAccessoryData {
  familyByItemId: Map<string, string>
  // Accessories that are Rift-only or unobtainable
  ignoredItemIds: Set<string>
}

interface AccessoryLoreInfo {
  rarity: string
  isHatcessory: boolean
}

const NeuMiscUrl =
  'https://raw.githubusercontent.com/NotEnoughUpdates/NotEnoughUpdates-REPO/refs/heads/master/constants/misc.json'
const NeuCacheMaxLife = Duration.hours(6)
const NeuFetchRetryDelay = Duration.minutes(1)
const NeuFetchTimeout = Duration.seconds(10)
const NeuFetchQueue = new PromiseQueue(1)

let cachedNeuData: NeuAccessoryData | undefined
let nextNeuFetchAt = 0

/*
 * AP is based on rarity instead of the "Accessory Power: +X" lore line, because that line isn't always
 * the normal AP. If the player was in a Dungeon when Hypixel last saved their profile, it shows double
 * the AP on DUNGEON ACCESSORY items.
 *
 * Post-0.27.3, SPECIAL and VERY SPECIAL accessories grant 0 AP.
 *
 * When adding a rarity, also add it to AccessoryRarityPattern. Otherwise, its accessories are silently skipped.
 */
const AccessoryPowerByRarity = new Map<string, number>([
  ['COMMON', 3],
  ['UNCOMMON', 5],
  ['RARE', 8],
  ['EPIC', 12],
  ['LEGENDARY', 16],
  ['MYTHIC', 22],
  ['DIVINE', 28],
  ['SPECIAL', 0],
  ['VERY SPECIAL', 0],
  ['ULTIMATE', 1],
  ['ADMIN', 22]
])

/*
 * Before SkyBlock 0.27.3, anniversary hatcessories (SPECIAL / VERY SPECIAL HATCESSORY) granted
 * 3 / 5 AP and all shared one family. Post-0.27.3 they were converted to HELMETs and removed
 * from the Accessory Bag, so any HATCESSORY still in talisman_bag is from an un-migrated profile.
 */
const LegacyHatcessoryPowerByRarity = new Map<string, number>([
  ['SPECIAL', 3],
  ['VERY SPECIAL', 5]
])

/*
 * Matches the rarity line at the end of an accessory's lore, e.g. "LEGENDARY ACCESSORY".
 * - Anchored (^ and $), so normal description text can't match.
 * - Recombobulated items have an obfuscated marker on each side, e.g. "a MYTHIC DUNGEON ACCESSORY a".
 *   The first one is matched lazily (??), otherwise it would swallow the VERY in VERY SPECIAL.
 * - HATC?CESSORY also matches Hypixel's 2020 "HATCCESSORY" typo on older Crab Hats.
 */
const AccessoryRarityPattern =
  /^(?:\S+ )??(VERY SPECIAL|COMMON|UNCOMMON|RARE|EPIC|LEGENDARY|MYTHIC|DIVINE|SPECIAL|ULTIMATE|ADMIN)(?: [A-Z]+)* (ACCESSORY|HATC?CESSORY)(?: \S+)?$/

/*
 * Before SkyBlock 0.27.3, consuming a Rift Prism at Erihann granted a permanent +11 AP tracked
 * via rift.access.consumed_prism = true instead of sitting in the Accessory Bag.
 * In 0.27.3 it became a physical RIFT_PRISM accessory refunded to the bag on login, so this
 * fallback only applies to un-migrated profiles without RIFT_PRISM in their bag.
 */
const LegacyRiftPrismPower = 11

/* eslint-disable @typescript-eslint/naming-convention */
/*
 * Upgrades added in SkyBlock 0.28 that are missing from NEU's talisman_upgrades.
 * Can be removed once NEU has them.
 */
const MissingNeuUpgrades: Record<string, string[]> = {
  WOLF_RING: ['WOLF_ARTIFACT'],
  FISH_AFFINITY_TALISMAN: [
    'FISH_AFFINITY_RING',
    'FISH_AFFINITY_ARTIFACT',
    'FISH_AFFINITY_RELIC',
    'FISH_AFFINITY_HEIRLOOM'
  ]
}
/* eslint-enable @typescript-eslint/naming-convention */

/*
 * Only the highest AP accessory of each upgrade chain counts, so each chain is grouped into one family.
 * NEU's talisman_upgrades maps each accessory ID to its higher-tier upgrades. Entries that share
 * an ID are merged, and one of the IDs is used as the family's name.
 *
 * Don't simplify this to "the last upgrade is the family": some NEU entries are circular (Dante)
 * or incomplete (Pesthunter), which would split those families and count them twice.
 */
function buildFamilyByItemId(upgrades: Record<string, string[]>): Map<string, string> {
  const familyMembers = new Map<string, Set<string>>()

  for (const [baseId, higherIds] of Object.entries(upgrades)) {
    const mergedFamily = new Set([baseId, ...higherIds].flatMap((id) => [...(familyMembers.get(id) ?? [id])]))
    for (const id of mergedFamily) familyMembers.set(id, mergedFamily)
  }

  const familyByItemId = new Map<string, string>()
  for (const family of new Set(familyMembers.values())) {
    const [familyId] = family
    for (const id of family) familyByItemId.set(id, familyId)
  }

  return familyByItemId
}

/*
 * If NEU is unreachable, keep using the last known data (undefined if never fetched)
 * and wait before retrying, so commands aren't slowed down by repeated timeouts.
 */
async function fetchNeuData(logger: Logger): Promise<NeuAccessoryData | undefined> {
  if (Date.now() < nextNeuFetchAt) return cachedNeuData

  try {
    const response = await DefaultAxios.get<NeuMiscConstants>(NeuMiscUrl, {
      timeout: NeuFetchTimeout.toMilliseconds()
    })
    cachedNeuData = {
      familyByItemId: buildFamilyByItemId({ ...MissingNeuUpgrades, ...response.data.talisman_upgrades }),
      ignoredItemIds: new Set(response.data.ignored_talisman)
    }
    nextNeuFetchAt = Date.now() + NeuCacheMaxLife.toMilliseconds()
  } catch (error: unknown) {
    logger.error('Failed to fetch accessory data from NEU', error)
    nextNeuFetchAt = Date.now() + NeuFetchRetryDelay.toMilliseconds()
  }

  return cachedNeuData
}

function getAccessoryLoreInfo(lore: string[] | undefined): AccessoryLoreInfo | undefined {
  const lastLine = lore?.at(-1)
  if (lastLine === undefined) return undefined

  const clean = lastLine.replaceAll(/§./g, '').trim()
  const match = AccessoryRarityPattern.exec(clean)
  if (match === null) return undefined

  return { rarity: match[1], isHatcessory: match[2] !== 'ACCESSORY' }
}

// Accessories with their own AP rules belong here.
function getItemPower(itemId: string, loreInfo: AccessoryLoreInfo, abiphoneContacts: number): number {
  const legacyHatcessoryPower = loreInfo.isHatcessory ? LegacyHatcessoryPowerByRarity.get(loreInfo.rarity) : undefined
  const basePower = legacyHatcessoryPower ?? AccessoryPowerByRarity.get(loreInfo.rarity) ?? 0

  // Hegemony Artifact grants double the AP of its rarity.
  if (itemId === 'HEGEMONY_ARTIFACT') return basePower * 2
  // Abicase grants +1 AP per 2 active Abiphone contacts; family deduplication ensures only one counts.
  if (itemId === 'ABICASE') return basePower + Math.floor(abiphoneContacts / 2)

  return basePower
}

/**
 * @returns the current Accessory Power, or `undefined` if it can't be calculated. This happens when the Inventory API
 * is disabled, the profile has no accessory bag data, or the NEU accessory data could never be fetched.
 */
export async function getCurrentAccessoryPower(member: SkyblockMember, logger: Logger): Promise<number | undefined> {
  const talismanBagRaw = member.inventory?.bag_contents?.talisman_bag?.data
  if (talismanBagRaw === undefined) return undefined

  const neuData = await NeuFetchQueue.add(() => fetchNeuData(logger))
  if (neuData === undefined) return undefined
  const { familyByItemId, ignoredItemIds } = neuData

  const bag = await parseEncodedNbt<AccessoryBagNbt>(talismanBagRaw)
  const highestPowerByFamily = new Map<string, number>()
  // Use active_contacts rather than contact_data, which also includes unsaved NPC interactions.
  const abiphoneContacts = member.nether_island_player_data?.abiphone?.active_contacts?.length ?? 0

  for (const slot of bag.i ?? []) {
    if (slot.Count === 0 || slot.tag === undefined) continue

    const itemId = slot.tag.ExtraAttributes?.id
    if (typeof itemId !== 'string' || ignoredItemIds.has(itemId)) continue

    const loreInfo = getAccessoryLoreInfo(slot.tag.display?.Lore)
    if (loreInfo === undefined) continue

    // Legacy hatcessories all share one family (NEU uses color-suffixed IDs while NBT uses base IDs).
    const family = loreInfo.isHatcessory ? 'HATCESSORY' : (familyByItemId.get(itemId) ?? itemId)
    const power = getItemPower(itemId, loreInfo, abiphoneContacts)
    highestPowerByFamily.set(family, Math.max(power, highestPowerByFamily.get(family) ?? 0))
  }

  // Un-migrated profiles only, see LegacyRiftPrismPower.
  if (member.rift?.access?.consumed_prism === true && !highestPowerByFamily.has('RIFT_PRISM')) {
    highestPowerByFamily.set('RIFT_PRISM', LegacyRiftPrismPower)
  }

  let total = 0
  for (const power of highestPowerByFamily.values()) {
    total += power
  }

  return total
}
