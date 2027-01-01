import assert from 'node:assert'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

import type { Database } from 'better-sqlite3'
import type { Logger, Logger as Logger4Js } from 'log4js'

import type Application from '../application.js'
import type { SqliteManager } from '../common/sqlite-manager.js'

export function initializeCoreDatabase(application: Application, sqliteManager: SqliteManager, name: string): void {
  sqliteManager.registerMigrator((database, logger, postCleanupActions, newlyCreated) => {
    migrateFrom0to1(database, logger, newlyCreated)
  })
  sqliteManager.registerMigrator((database, logger, postCleanupActions, newlyCreated) => {
    migrateFrom1to2(application, database, logger, postCleanupActions, newlyCreated)
  })
  sqliteManager.registerMigrator((database, logger, postCleanupActions, newlyCreated) => {
    migrateFrom2to3(application, database, logger, postCleanupActions, newlyCreated)
  })
  sqliteManager.registerMigrator((database) => {
    migrateFrom3to4(database)
  })
  sqliteManager.registerMigrator((database) => {
    migrateFrom4to5(database)
  })
  sqliteManager.registerMigrator((database) => {
    migrateFrom5to6(database)
  })
  sqliteManager.registerMigrator((database) => {
    migrateFrom6to7(database)
  })
  sqliteManager.registerMigrator((database) => {
    migrateFrom7to8(database)
  })
  sqliteManager.registerMigrator((database) => {
    migrateFrom8to9(database)
  })
  sqliteManager.registerMigrator((database) => {
    migrateFrom9to10(database)
  })
  sqliteManager.registerMigrator((database, logger, postCleanupActions, newlyCreated) => {
    migrateFrom10to11(database, logger, newlyCreated)
  })
  sqliteManager.registerMigrator((database) => {
    migrateFrom11to12(database)
  })
  sqliteManager.registerMigrator((database, logger, postCleanupActions, newlyCreated) => {
    migrateFrom12to13(database, logger, newlyCreated)
  })
  sqliteManager.registerMigrator((database) => {
    migrateFrom13to14(database)
  })
  sqliteManager.registerMigrator((database) => {
    migrateFrom14to15(database)
  })
  sqliteManager.registerMigrator((database) => {
    migrateFrom15to16(database)
  })
  sqliteManager.registerMigrator((database) => {
    migrateFrom16to17(database)
  })
  sqliteManager.registerMigrator((database) => {
    migrateFrom17to18(database)
  })
  sqliteManager.registerMigrator((database) => {
    migrateFrom18to19(database)
  })
  sqliteManager.registerMigrator((database) => {
    migrateFrom19to20(database)
  })
  sqliteManager.registerMigrator((database) => {
    migrateFrom20to21(database)
  })
  sqliteManager.registerMigrator((database) => {
    migrateFrom21to22(database)
  })
  sqliteManager.registerMigrator((database) => {
    migrateFrom22to23(database)
  })
  sqliteManager.registerMigrator((database) => {
    migrateFrom23to24(database)
  })
  sqliteManager.registerMigrator((database) => {
    migrateFrom24to25(database)
  })
  sqliteManager.registerMigrator((database, logger) => {
    migrateFrom25to26(database, logger)
  })
  sqliteManager.registerMigrator((database) => {
    migrateFrom26to27(database)
  })
  sqliteManager.registerMigrator((database) => {
    migrateFrom27to28(database)
  })
  sqliteManager.registerMigrator((database) => {
    migrateFrom28to29(database)
  })
  sqliteManager.registerMigrator((database) => {
    migrateFrom29to30(database)
  })
  sqliteManager.registerMigrator((database) => {
    migrateFrom30to31(database)
  })
  sqliteManager.registerMigrator((database) => {
    migrateFrom31to32(database)
  })
  sqliteManager.registerMigrator((database) => {
    migrateFrom32to33(database)
  })
  sqliteManager.registerMigrator((database, logger) => {
    migrateFrom33to34(database, logger)
  })

  sqliteManager.migrate(name)
}

function migrateFrom0to1(database: Database, logger: Logger4Js, newlyCreated: boolean): void {
  if (!newlyCreated) {
    const checkedIfFresh = database.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?")
    const existingTable = checkedIfFresh.pluck(true).get('OnlineMembers')
    if (existingTable) {
      // Check git commit: 9495ee42a6f50542d18938c85c1de2973f2ed769
      logger.debug('Checking and deleting all poisoned entries in OnlineMembers table if any exists')
      const prepareDeletion = database.prepare('DELETE FROM OnlineMembers')
      const onlineMembersCount = prepareDeletion.run().changes
      logger.debug(`Deleted ${onlineMembersCount} entries in OnlineMembers.`)
      if (onlineMembersCount > 0) {
        logger.warn('OnlineMembers entries have all been deleted')
      }
    }
  }

  // reference: ./users/mojang.ts
  database.exec(
    'CREATE TABLE IF NOT EXISTS "mojang" (' +
      '  uuid TEXT PRIMARY KEY NOT NULL,' +
      '  username TEXT UNIQUE NOT NULL,' +
      '  loweredName TEXT UNIQUE NOT NULL,' + // username all lowercased to use make it easily indexable
      '  createdAt INTEGER NOT NULL DEFAULT (unixepoch())' +
      ' )'
  )

  // reference: ./users/verification.ts
  database.exec(
    'CREATE TABLE IF NOT EXISTS "links" (' +
      '  uuid TEXT NOT NULL,' +
      '  discordId TEXT NOT NULL,' +
      '  createdAt INTEGER NOT NULL DEFAULT (unixepoch()),' +
      '  PRIMARY KEY(uuid, discordId)' +
      ' )'
  )
  database.exec(
    "CREATE TABLE IF NOT EXISTS 'inferences' (" +
      '  uuid TEXT NOT NULL,' +
      '  discordId TEXT NOT NULL,' +
      '  createdAt INTEGER NOT NULL DEFAULT (unixepoch()),' +
      '  PRIMARY KEY(uuid, discordId)' +
      ' )'
  )

  // reference: ./users/score-manager.ts
  database.exec(
    "CREATE TABLE IF NOT EXISTS 'DiscordMessages' (" +
      '  timestamp INTEGER NOT NULL,' +
      '  user TEXT NOT NULL,' +
      '  count INTEGER NOT NULL DEFAULT 0,' +
      '  PRIMARY KEY(timestamp, user)' +
      ')'
  )
  database.exec(
    "CREATE TABLE IF NOT EXISTS 'MinecraftMessages' (" +
      '  timestamp INTEGER NOT NULL,' +
      '  user TEXT NOT NULL,' +
      '  count INTEGER NOT NULL DEFAULT 0,' +
      '  PRIMARY KEY(timestamp, user)' +
      ')'
  )
  database.exec(
    "CREATE TABLE IF NOT EXISTS 'DiscordCommands' (" +
      '  timestamp INTEGER NOT NULL,' +
      '  user TEXT NOT NULL,' +
      '  count INTEGER NOT NULL DEFAULT 0,' +
      '  PRIMARY KEY(timestamp, user)' +
      ')'
  )
  database.exec(
    "CREATE TABLE IF NOT EXISTS 'MinecraftCommands' (" +
      '  timestamp INTEGER NOT NULL,' +
      '  user TEXT NOT NULL,' +
      '  count INTEGER NOT NULL DEFAULT 0,' +
      '  PRIMARY KEY(timestamp, user)' +
      ')'
  )
  database.exec(
    "CREATE TABLE IF NOT EXISTS 'AllMembers' (" +
      '  id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,' +
      '  uuid TEXT NOT NULL,' +
      "  fromDate TEXT NOT NULL GENERATED ALWAYS AS (date(fromTimestamp, 'unixepoch')) STORED, " +
      '  fromTimestamp INTEGER NOT NULL,' +
      "  toDate TEXT NOT NULL GENERATED ALWAYS AS (date(toTimestamp, 'unixepoch')) STORED, " +
      '  toTimestamp INTEGER NOT NULL,' +
      '  CONSTRAINT "timeRange" CHECK(fromTimestamp <= toTimestamp)' +
      ' )'
  )
  database.exec(
    "CREATE TABLE IF NOT EXISTS 'OnlineMembers' (" +
      '  id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,' +
      '  uuid TEXT NOT NULL,' +
      "  fromDate TEXT NOT NULL GENERATED ALWAYS AS (date(fromTimestamp ,'unixepoch')) STORED, " +
      '  fromTimestamp INTEGER NOT NULL,' +
      "  toDate TEXT NOT NULL GENERATED ALWAYS AS (date(toTimestamp, 'unixepoch')) STORED, " +
      '  toTimestamp INTEGER NOT NULL,' +
      '  CONSTRAINT "timeRange" CHECK(fromTimestamp <= toTimestamp)' +
      ' );'
  )
  database.exec('CREATE INDEX IF NOT EXISTS allMembersAppend ON "AllMembers" (uuid, fromDate, toDate);')
  database.exec('CREATE INDEX IF NOT EXISTS onlineMembersAppend ON "OnlineMembers" (uuid, fromDate, toDate);')
}

function migrateFrom1to2(
  application: Application,
  database: Database,
  logger: Logger4Js,
  postCleanupActions: (() => void)[],
  newlyCreated: boolean
): void {
  // reference: moderation/punishments.ts
  database.exec(
    'CREATE TABLE "punishments" (' +
      '  id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,' +
      '  originInstance TEXT NOT NULL,' +
      '  userId TEXT NOT NULL,' +
      '  type TEXT NOT NULL,' +
      '  purpose TEXT NOT NULL,' +
      '  reason TEXT NOT NULL,' +
      '  createdAt INTEGER NOT NULL,' +
      '  till INTEGER NOT NULL' +
      ' )'
  )
  database.exec('CREATE INDEX punishmentsIndex ON "punishments" (originInstance, userId);')
  if (!newlyCreated) {
    migratePunishments(application, logger, postCleanupActions, database)
  }

  // reference: moderation/commands-heat.ts
  database.exec(
    'CREATE TABLE "heatsCommands" (' +
      '  id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,' +
      '  originInstance TEXT NOT NULL,' +
      '  userId TEXT NOT NULL,' +
      '  type TEXT NOT NULL,' +
      '  createdAt INTEGER NOT NULL' +
      ' )'
  )
  database.exec(
    'CREATE TABLE "heatsCommandsWarnings" (' +
      '  originInstance TEXT NOT NULL,' +
      '  userId TEXT NOT NULL,' +
      '  type TEXT NOT NULL,' +
      '  warnedAt INTEGER NOT NULL,' +
      '  PRIMARY KEY(originInstance, userId, type)' +
      ' )'
  )
  database.exec('CREATE INDEX heatsCommandsIndex ON "heatsCommands" (originInstance, userId);')
  if (!newlyCreated) {
    migrateCommandsHeat(application, logger, postCleanupActions, database)
  }

  // reference: ./users/verification.ts
  database.exec('DROP TABLE "inferences";')

  // reference: ./users/autocomplete.ts
  database.exec(
    "CREATE TABLE 'autocompleteUsernames' (" +
      '  loweredContent TEXT PRIMARY KEY NOT NULL,' + // all lowercased to use make it easily indexable
      '  content TEXT NOT NULL,' +
      '  timestamp INTEGER NOT NULL' +
      ')'
  )
  database.exec(
    "CREATE TABLE 'autocompleteRanks' (" +
      '  loweredContent TEXT PRIMARY KEY NOT NULL,' + // all lowercased to use make it easily indexable
      '  content TEXT NOT NULL,' +
      '  timestamp INTEGER NOT NULL' +
      ')'
  )
}

function migrateFrom2to3(
  application: Application,
  database: Database,
  logger: Logger4Js,
  postCleanupActions: (() => void)[],
  newlyCreated: boolean
): void {
  // reference: configurations.ts
  database.exec(
    'CREATE TABLE IF NOT EXISTS "configurations" (' +
      '  category TEXT NOT NULL,' +
      '  name TEXT NOT NULL,' +
      '  value TEXT NOT NULL,' +
      '  lastUpdatedAt INTEGER NOT NULL DEFAULT (unixepoch()),' +
      '  PRIMARY KEY(category, name)' +
      ' ) STRICT'
  )
  if (!newlyCreated) {
    migrateGeneralConfig(application, logger, postCleanupActions, database)
    migrateLanguageConfigurations(application, logger, postCleanupActions, database)
    migrateDiscordConfigurations(application, logger, postCleanupActions, database)
    migrateFeaturesConfig(application, logger, postCleanupActions, database)
    migrateMinecraftAntispamConfig(application, logger, postCleanupActions, database)
    migrateModeration(application, logger, postCleanupActions, database)
    migrateCommandsConfig(application, logger, postCleanupActions, database)
  }

  // reference: minecraft/sessions-manager.ts
  database.exec(
    'CREATE TABLE "mojangSessions" (' +
      '  name TEXT REFERENCES mojangInstances(name) COLLATE NOCASE NOT NULL,' +
      '  cacheName TEXT NOT NULL,' +
      '  value TEXT NOT NULL,' +
      '  createdAt INTEGER NOT NULL,' +
      '  PRIMARY KEY(name, cacheName)' +
      ' ) STRICT'
  )
  database.exec(
    'CREATE TABLE "proxies" (' +
      '  id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,' +
      '  protocol TEXT NOT NULL,' +
      '  host TEXT NOT NULL,' +
      '  port INTEGER NOT NULL,' +
      '  user TEXT DEFAULT NULL,' +
      '  password TEXT DEFAULT NULL,' +
      '  createdAt INTEGER NOT NULL DEFAULT (unixepoch())' +
      ' ) STRICT'
  )
  database.exec(
    'CREATE TABLE "mojangInstances" (' +
      '  name TEXT PRIMARY KEY NOT NULL COLLATE NOCASE,' +
      '  proxyId INTEGER REFERENCES proxies(id) NULL' +
      ' ) STRICT'
  )
  if (!newlyCreated) {
    const instanceNames = migrateMinecraftConfig(application, logger, postCleanupActions, database)
    migrateMinecraftSessionFiles(application, logger, postCleanupActions, database, instanceNames)
  }

  // reference: minecraft/account-settings.ts
  database.exec(
    'CREATE TABLE "mojangProfileSettings" (' +
      '  id TEXT PRIMARY KEY NOT NULL COLLATE NOCASE,' +
      '  playerOnlineStatusEnabled INTEGER NOT NULL DEFAULT 0,' +
      '  guildAllEnabled INTEGER NOT NULL DEFAULT 0,' +
      '  guildChatEnabled INTEGER NOT NULL DEFAULT 0,' +
      '  guildNotificationsEnabled INTEGER NOT NULL DEFAULT 0' +
      ' ) STRICT'
  )
  if (!newlyCreated) {
    migrateMinecraftAccountsSettings(application, logger, postCleanupActions, database)
  }

  // reference: discord/discord-leaderboards.ts
  database.exec(
    'CREATE TABLE "discordLeaderboards" (' +
      '  messageId TEXT PRIMARY KEY NOT NULL,' +
      '  type TEXT NOT NULL COLLATE NOCASE,' +
      '  channelId TEXT NOT NULL,' +
      '  guildId TEXT,' +
      '  updatedAt INTEGER NOT NULL DEFAULT (unixepoch()),' +
      '  createdAt INTEGER NOT NULL DEFAULT (unixepoch())' +
      ' ) STRICT'
  )
  if (!newlyCreated) {
    migrateDiscordLeaderboards(application, logger, postCleanupActions, database)
  }

  // reference: discord/discord-temporarily-interactions.ts
  database.exec(
    'CREATE TABLE "discordTempInteractions" (' +
      '  messageId TEXT PRIMARY KEY NOT NULL,' +
      '  channelId TEXT NOT NULL,' +
      '  createdAt INTEGER NOT NULL DEFAULT (unixepoch())' +
      ' ) STRICT'
  )
  if (!newlyCreated) {
    migrateDiscordTemporarilyInteractions(application, logger, postCleanupActions, database)
  }

  // reference: discord/discord-emojis.ts
  database.exec(
    'CREATE TABLE "discordEmojis" (' +
      '  name TEXT PRIMARY KEY NOT NULL COLLATE NOCASE,' +
      '  hash TEXT NOT NULL,' +
      '  createdAt INTEGER NOT NULL DEFAULT (unixepoch())' +
      ' ) STRICT'
  )
  if (!newlyCreated) {
    migrateDiscordEmojis(application, logger, postCleanupActions, database)
  }

  // reference: users/scores-manager.ts
  database.exec(
    'CREATE TABLE "minecraftBots" (' +
      '  uuid TEXT PRIMARY KEY NOT NULL,' +
      '  updatedAt INTEGER NOT NULL DEFAULT (unixepoch()),' +
      '  createdAt INTEGER NOT NULL DEFAULT (unixepoch())' +
      ' ) STRICT'
  )
  if (!newlyCreated) {
    migrateScoresManagerConfig(application, logger, postCleanupActions, database)
  }
}

function migrateFrom3to4(database: Database): void {
  // reference: minecraft/sessions-manager.ts
  database.exec('ALTER TABLE "mojangInstances" ADD COLUMN "connect" INTEGER NOT NULL DEFAULT 1;')

  // reference: instance/status-history.ts
  database.exec(
    'CREATE TABLE "instanceStatusHistory" (' +
      '  id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,' +
      '  instanceName TEXT NOT NULL COLLATE NOCASE,' +
      '  instanceType TEXT NOT NULL,' +
      '  fromStatus TEXT NOT NULL,' +
      '  toStatus TEXT NOT NULL,' +
      '  createdAt INTEGER NOT NULL DEFAULT (unixepoch())' +
      ' ) STRICT'
  )
  database.exec(
    'CREATE TABLE "instanceMessageHistory" (' +
      '  id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,' +
      '  instanceName TEXT NOT NULL COLLATE NOCASE,' +
      '  instanceType TEXT NOT NULL,' +
      '  type TEXT NOT NULL,' +
      '  value TEXT DEFAULT NULL,' +
      '  createdAt INTEGER NOT NULL DEFAULT (unixepoch())' +
      ' ) STRICT'
  )

  // reference: discord/instance-history-button.ts
  database.exec(
    'CREATE TABLE "discordInstanceHistoryButton" (' +
      '  messageId TEXT NOT NULL,' +
      '  channelId TEXT NOT NULL,' +
      '  instanceName TEXT NOT NULL COLLATE NOCASE,' +
      '  instanceType TEXT NOT NULL,' +
      '  type TEXT NOT NULL,' +
      '  startTime INTEGER NOT NULL DEFAULT (unixepoch()),' +
      '  endTime INTEGER NOT NULL DEFAULT (unixepoch())' +
      ' ) STRICT'
  )
  database.exec(
    'CREATE TABLE "discordInstanceHistoryLastButton" (' +
      '  messageId TEXT NOT NULL,' +
      '  channelId TEXT NOT NULL,' +
      '  instanceName TEXT NOT NULL COLLATE NOCASE,' +
      '  createdAt INTEGER NOT NULL DEFAULT (unixepoch()),' +
      '  PRIMARY KEY(channelId, instanceName)' +
      ' ) STRICT'
  )
}

function migrateFrom4to5(database: Database): void {
  database.exec('ALTER TABLE "mojangProfileSettings" ADD COLUMN "selectedEnglish" INTEGER NOT NULL DEFAULT 0;')
}

function migrateFrom5to6(database: Database): void {
  // reference: hypixel/hypixel-database.ts
  database.exec(
    'CREATE TABLE "hypixelApiRequest" (' +
      '  id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,' +
      '  responseId INTEGER NOT NULL REFERENCES hypixelApiResponse(id) ON DELETE CASCADE,' +
      '  path TEXT NOT NULL,' +
      '  key TEXT NOT NULL,' +
      '  value TEXT NOT NULL,' +
      '  UNIQUE(path, key, value)' +
      ' ) STRICT'
  )
  database.exec(
    'CREATE TABLE "hypixelApiResponse" (' +
      '  id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,' +
      '  content TEXT NOT NULL,' +
      '  createdAt INTEGER NOT NULL,' +
      '  lastAccessAt INTEGER NOT NULL' +
      ' ) STRICT'
  )
}

function migrateFrom6to7(database: Database): void {
  // reference: discord/roles-configurations.ts
  database.exec(
    'CREATE TABLE "discordUserUpdate" (' +
      '  guildId INTEGER NOT NULL,' +
      '  userId INTEGER NOT NULL,' +
      '  lastUpdateAt INTEGER NOT NULL,' +
      '  PRIMARY KEY(guildId, userId)' +
      ' ) STRICT'
  )
  database.exec(
    'CREATE TABLE "discordRolesConditions" (' +
      '  id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,' +
      '  guildId TEXT NOT NULL,' +
      '  typeId TEXT NOT NULL,' +
      '  roleId TEXT NOT NULL,' +
      '  options TEXT NOT NULL,' +
      '  createdAt INTEGER NOT NULL DEFAULT (unixepoch())' +
      ' ) STRICT'
  )
  database.exec(
    'CREATE TABLE "discordNicknameConditions" (' +
      '  id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,' +
      '  guildId TEXT NOT NULL,' +
      '  typeId TEXT NOT NULL,' +
      '  nickname TEXT NOT NULL,' +
      '  options TEXT NOT NULL,' +
      '  createdAt INTEGER NOT NULL DEFAULT (unixepoch())' +
      ' ) STRICT'
  )
}

function migrateFrom7to8(database: Database): void {
  // reference: moderation/profanity.ts
  database.exec(
    'CREATE TABLE "profanityReplace" (' +
      '  id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,' +
      '  search TEXT NOT NULL,' +
      '  replace TEXT NOT NULL' +
      ' ) STRICT'
  )
}

function migrateFrom8to9(database: Database) {
  database.exec('ALTER TABLE "discordRolesConditions" ADD COLUMN "onUnmet" TEXT NOT NULL DEFAULT "keep";')
}

function migrateFrom9to10(database: Database): void {
  // reference: discord/link-button.ts
  database.exec(
    'CREATE TABLE "discordLinkButton" (' +
      '  messageId INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,' +
      '  createdAt INTEGER NOT NULL DEFAULT (unixepoch())' +
      ' ) STRICT'
  )
}

function migrateFrom10to11(database: Database, logger: Logger4Js, newlyCreated: boolean): void {
  if (!newlyCreated) {
    const tables = ['discordRolesConditions', 'discordNicknameConditions']

    /* eslint-disable @typescript-eslint/consistent-type-definitions */
    type Row = { id: number | bigint; options: string }
    type OldSkyblockLevelOptions = { level: number }
    type NewSkyblockLevelOptions = { fromLevel: number; toLevel: number }
    type OldSkyblockCatacombsOptions = { level: number }
    type NewSkyblockCatacombsOptions = { fromLevel: number; toLevel: number }
    /* eslint-enable @typescript-eslint/consistent-type-definitions */

    let totalLevelUpdates = 0
    for (const table of tables) {
      const select = database.prepare<[], Row>(
        `SELECT id, options FROM ${table} WHERE typeId = 'reached-hypixel-skyblock-level'`
      )
      const update = database.prepare(`UPDATE ${table} SET options = ? WHERE id = ?`)

      for (const row of select.all()) {
        const parsedOptions = JSON.parse(row.options) as OldSkyblockLevelOptions
        const updateResult = update.run(
          JSON.stringify({ fromLevel: parsedOptions.level, toLevel: 10_000 } satisfies NewSkyblockLevelOptions),
          row.id
        )
        assert.strictEqual(updateResult.changes, 1)
        totalLevelUpdates++
      }
    }
    if (totalLevelUpdates > 0) {
      logger.debug(`Updated ${totalLevelUpdates} discord conditions entry regarding skyblock level`)
    }

    let totalCatacombsUpdates = 0
    for (const table of tables) {
      const select = database.prepare<[], Row>(
        `SELECT id, options FROM ${table} WHERE typeId = 'reached-hypixel-skyblock-catacombs-level'`
      )
      const update = database.prepare(`UPDATE ${table} SET options = ? WHERE id = ?`)

      for (const row of select.all()) {
        const parsedOptions = JSON.parse(row.options) as OldSkyblockCatacombsOptions
        const updateResult = update.run(
          JSON.stringify({ fromLevel: parsedOptions.level, toLevel: 10_000 } satisfies NewSkyblockCatacombsOptions),
          row.id
        )
        assert.strictEqual(updateResult.changes, 1)
        totalCatacombsUpdates++
      }
    }
    if (totalCatacombsUpdates > 0) {
      logger.debug(`Updated ${totalCatacombsUpdates} discord conditions entry regarding skyblock catacombs level`)
    }
  }
}

function migrateFrom11to12(database: Database): void {
  database.exec(
    'CREATE TABLE "minecraftGuild" (' +
      '  id TEXT PRIMARY KEY NOT NULL,' +
      '  name TEXT COLLATE NOCASE NOT NULL,' +
      '  inviteWishlist INTEGER NOT NULL DEFAULT 0,' +
      '  selfWishlist INTEGER NOT NULL DEFAULT 0,' +
      '  neededJoinConditions INTEGER NOT NULL DEFAULT 1,' +
      '  acceptJoinRequests INTEGER NOT NULL DEFAULT 0,' +
      '  createdAt INTEGER NOT NULL DEFAULT (unixepoch())' +
      ' ) STRICT'
  )
  database.exec(
    'CREATE TABLE "minecraftGuildRoles" (' +
      '  guildId TEXT NOT NULL REFERENCES minecraftGuild(id) ON DELETE CASCADE,' +
      '  name TEXT NOT NULL,' +
      '  priority INTEGER NOT NULL,' +
      '  whitelisted INTEGER NOT NULL DEFAULT 0,' +
      '  PRIMARY KEY(guildId, name)' +
      ' ) STRICT'
  )
  database.exec(
    'CREATE TABLE "minecraftGuildMember" (' +
      '  guildId TEXT NOT NULL REFERENCES minecraftGuild(id) ON DELETE CASCADE,' +
      '  userId TEXT NOT NULL,' +
      '  joinedAt INTEGER NOT NULL,' +
      '  lastUpdateAt INTEGER NOT NULL,' +
      '  PRIMARY KEY(guildId, userId)' +
      ' ) STRICT'
  )

  database.exec(
    'CREATE TABLE "minecraftGuildJoinConditions" (' +
      '  id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,' +
      '  guildId TEXT NOT NULL REFERENCES minecraftGuild(id) ON DELETE CASCADE,' +
      '  typeId TEXT NOT NULL,' +
      '  options TEXT NOT NULL,' +
      '  createdAt INTEGER NOT NULL DEFAULT (unixepoch())' +
      ' ) STRICT'
  )
  database.exec(
    'CREATE TABLE "minecraftGuildRoleConditions" (' +
      '  id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,' +
      '  guildId TEXT NOT NULL REFERENCES minecraftGuild(id) ON DELETE CASCADE,' +
      '  role TEXT NOT NULL,' +
      '  typeId TEXT NOT NULL,' +
      '  options TEXT NOT NULL,' +
      '  createdAt INTEGER NOT NULL DEFAULT (unixepoch())' +
      ' ) STRICT'
  )

  database.exec(
    'CREATE TABLE "minecraftGuildWaitlist" (' +
      '  id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,' +
      '  guildId TEXT NOT NULL REFERENCES minecraftGuild(id) ON DELETE CASCADE,' +
      '  mojangId TEXT NOT NULL,' +
      '  invitedTill INTEGER NOT NULL DEFAULT 0,' +
      '  noInviteTill INTEGER NOT NULL DEFAULT 0,' +
      '  createdAt INTEGER NOT NULL DEFAULT (unixepoch()),' +
      '  UNIQUE(guildId, mojangId)' +
      ' ) STRICT'
  )
  database.exec(
    'CREATE TABLE "discordGuildWaitlistPanel" (' +
      '  messageId TEXT PRIMARY KEY NOT NULL,' +
      '  channelId TEXT NOT NULL,' +
      '  guildIds TEXT NOT NULL,' +
      '  lastUpdatedAt INTEGER NOT NULL DEFAULT (unixepoch()),' +
      '  createdAt INTEGER NOT NULL DEFAULT (unixepoch())' +
      ' ) STRICT'
  )
  database.exec(
    'CREATE TABLE "discordGuildWaitlistRequest" (' +
      '  messageId TEXT PRIMARY KEY NOT NULL,' +
      '  channelId TEXT NOT NULL,' +
      '  reference INTEGER NOT NULL UNIQUE REFERENCES minecraftGuildWaitlist(id) ON DELETE CASCADE' +
      ' ) STRICT'
  )
}

function migrateFrom12to13(database: Database, logger: Logger4Js, newlyCreated: boolean): void {
  if (!newlyCreated) {
    const tables = [
      'discordRolesConditions',
      'discordNicknameConditions',
      'minecraftGuildRoleConditions',
      'minecraftGuildJoinConditions'
    ]

    /* eslint-disable @typescript-eslint/consistent-type-definitions */
    type Row = { id: number | bigint; options: string }
    /* eslint-enable @typescript-eslint/consistent-type-definitions */

    let totalUpdates = 0
    for (const table of tables) {
      const select = database.prepare<[], Row>(
        `SELECT id, options FROM ${table} WHERE typeId IN ('reached-hypixel-skyblock-level', 'reached-hypixel-skyblock-catacombs-level')`
      )
      const update = database.prepare(`UPDATE ${table} SET options = ? WHERE id = ?`)

      for (const row of select.all()) {
        const parsedOptions = JSON.parse(row.options) as Record<string, unknown>
        const updateResult = update.run(
          JSON.stringify({ ...parsedOptions, profileTypes: ['classic', 'ironman', 'bingo', 'island'] }),
          row.id
        )
        assert.strictEqual(updateResult.changes, 1)
        totalUpdates++
      }
    }
    if (totalUpdates > 0) {
      logger.debug(`Updated ${totalUpdates} conditions entry regarding skyblock profile types`)
    }
  }
}

function migrateFrom13to14(database: Database): void {
  database.exec('ALTER TABLE "punishments" ADD COLUMN "forgiven" INTEGER NOT NULL DEFAULT -1;')
  database.exec('ALTER TABLE "punishments" ADD COLUMN "expired" INTEGER NOT NULL DEFAULT 0;')
}

function migrateFrom14to15(database: Database): void {
  const selectedOption = database
    .prepare('SELECT value FROM "configurations" WHERE category = ? AND name = ?')
    .pluck(true)
    .get('discord', 'textToImage') as string | undefined
  if (selectedOption !== undefined) {
    const result = database
      .prepare('INSERT INTO "configurations" (category, name, value) VALUES (?, ?, ?)')
      .run('discord', 'chatFormat', selectedOption === '1' ? 'minecraftRender' : 'webhook')

    assert.strictEqual(result.changes, 1)
  }

  database.exec("DELETE FROM 'configurations' WHERE category = 'discord' AND name = 'textToImage'")
}

function migrateFrom15to16(database: Database): void {
  database.exec('DROP TABLE "autocompleteRanks"')
}

function migrateFrom16to17(database: Database): void {
  database.exec(
    'CREATE TABLE "users" (' +
      '  id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,' +
      '  userId TEXT NOT NULL,' +
      '  originInstance TEXT NOT NULL,' +
      '  createdAt INTEGER NOT NULL DEFAULT (unixepoch()),' +
      '  UNIQUE(userId, originInstance)' +
      ' ) STRICT'
  )

  database.exec(
    'CREATE TABLE "chatCommandGlobalCooldown" (' +
      '  trigger TEXT PRIMARY KEY COLLATE NOCASE NOT NULL,' +
      '  lastExecutedAt INTEGER NOT NULL DEFAULT (unixepoch())' +
      ' ) STRICT'
  )
  database.exec(
    'CREATE TABLE "chatCommandUserCooldown" (' +
      '  trigger TEXT COLLATE NOCASE NOT NULL,' +
      '  userId INTEGER NOT NULL REFERENCES users(id),' +
      '  lastExecutedAt INTEGER NOT NULL DEFAULT (unixepoch()),' +
      '  PRIMARY KEY(trigger, userId)' +
      ' ) STRICT'
  )
  database.exec(
    'CREATE TABLE "chatCommandChannelCooldown" (' +
      '  trigger TEXT COLLATE NOCASE NOT NULL,' +
      '  channelType TEXT NOT NULL,' +
      '  lastExecutedAt INTEGER NOT NULL DEFAULT (unixepoch()),' +
      '  PRIMARY KEY(trigger, channelType)' +
      ' ) STRICT'
  )
}

function migrateFrom17to18(database: Database): void {
  // reference: features/minecraft-status
  database.exec('DROP TABLE "instanceStatusHistory"')
  database.exec(
    'CREATE TABLE "minecraftStatusHistory" (' +
      '  id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,' +
      '  name TEXT NOT NULL COLLATE NOCASE REFERENCES mojangInstances(name),' +
      '  fromStatus TEXT NOT NULL,' +
      '  toStatus TEXT NOT NULL,' +
      '  createdAt INTEGER NOT NULL DEFAULT (unixepoch())' +
      ' ) STRICT'
  )
  database.exec('DROP TABLE "instanceMessageHistory"')
  database.exec(
    'CREATE TABLE "minecraftMessageHistory" (' +
      '  id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,' +
      '  name TEXT NOT NULL COLLATE NOCASE REFERENCES mojangInstances(name),' +
      '  type TEXT NOT NULL,' +
      '  value TEXT DEFAULT NULL,' +
      '  createdAt INTEGER NOT NULL DEFAULT (unixepoch())' +
      ' ) STRICT'
  )
  database.exec('DROP TABLE "discordInstanceHistoryButton"')
  database.exec(
    'CREATE TABLE "discordMinecraftStatusButton" (' +
      '  messageId TEXT NOT NULL,' +
      '  channelId TEXT NOT NULL,' +
      '  name TEXT NOT NULL COLLATE NOCASE REFERENCES mojangInstances(name),' +
      '  type TEXT NOT NULL,' +
      '  startTime INTEGER NOT NULL DEFAULT (unixepoch()),' +
      '  endTime INTEGER NOT NULL DEFAULT (unixepoch())' +
      ' ) STRICT'
  )
  database.exec('DROP TABLE "discordInstanceHistoryLastButton"')
  database.exec(
    'CREATE TABLE "discordMinecraftStatusLastButton" (' +
      '  messageId TEXT NOT NULL,' +
      '  channelId TEXT NOT NULL,' +
      '  name TEXT NOT NULL COLLATE NOCASE REFERENCES mojangInstances(name),' +
      '  createdAt INTEGER NOT NULL DEFAULT (unixepoch()),' +
      '  PRIMARY KEY(channelId, name)' +
      ' ) STRICT'
  )
}

function migrateFrom18to19(database: Database): void {
  // reference: hypixel/hypixel-database.ts
  database.exec('DROP TABLE "hypixelApiRequest"')
  database.exec('DROP TABLE "hypixelApiResponse"')
}

function migrateFrom19to20(database: Database): void {
  database.exec('DROP TABLE "minecraftGuildMember"')
  database.exec(
    'CREATE TABLE "minecraftGuildMember" (' +
      '  id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,' +
      '  guildId TEXT NOT NULL REFERENCES minecraftGuild(id) ON DELETE CASCADE,' +
      '  userId TEXT NOT NULL,' +
      '  joinedAt INTEGER NOT NULL,' +
      '  leftAt INTEGER NOT NULL DEFAULT (-1),' +
      '  lastRoleCheckAt INTEGER NOT NULL DEFAULT (-1),' +
      '  UNIQUE(guildId, userId)' +
      ' ) STRICT'
  )

  database.exec(
    'CREATE TABLE "minecraftGuildMemberGEXP" (' +
      '  guildMemberId INTEGER NOT NULL REFERENCES minecraftGuildMember(id) ON DELETE CASCADE,' +
      '  date TEXT NOT NULL,' +
      '  value INTEGER NOT NULL,' +
      '  PRIMARY KEY(guildMemberId, date)' +
      ' ) STRICT'
  )

  database.exec('ALTER TABLE "minecraftGuild" ADD COLUMN "autoUpdateRoles" INTEGER NOT NULL DEFAULT 0;')
}

function migrateFrom20to21(database: Database): void {
  database.exec('ALTER TABLE "minecraftGuildRoles" ADD COLUMN "isDefault" INTEGER NOT NULL DEFAULT 0;')
  const guildIds = database.prepare('SELECT DISTINCT guildId FROM minecraftGuildRoleConditions').pluck(true).all()
  database
    .prepare('INSERT INTO "configurations" (category, name, value) VALUES (?, ?, ?)')
    .run('migration', 'addGuildDefaultRank', JSON.stringify(guildIds))
}

function migrateFrom21to22(database: Database): void {
  database.exec('ALTER TABLE "minecraftGuild" ADD COLUMN "lastUpdateAt" INTEGER NOT NULL DEFAULT 0;')
  database.exec('ALTER TABLE "minecraftGuild" ADD COLUMN "forceUpdate" INTEGER NOT NULL DEFAULT 0;')
  database.exec('UPDATE "minecraftGuild" SET "forceUpdate" = 1') // force update current guilds
}

function migrateFrom22to23(database: Database): void {
  database.exec("UPDATE configurations SET category = 'admin' WHERE category = 'general' AND name = 'autoRestart';")
}

function migrateFrom23to24(database: Database): void {
  database.exec(
    'CREATE TABLE "discordMessageSender" (' +
      '  messageId TEXT PRIMARY KEY NOT NULL,' +
      '  userId INTEGER NOT NULL REFERENCES users(id)' +
      ' ) STRICT'
  )
}

function migrateFrom24to25(database: Database): void {
  database.exec(
    'CREATE TABLE "minecraftGuildStayConditions" (' +
      '  id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,' +
      '  guildId TEXT NOT NULL REFERENCES minecraftGuild(id) ON DELETE CASCADE,' +
      '  typeId TEXT NOT NULL,' +
      '  options TEXT NOT NULL,' +
      '  createdAt INTEGER NOT NULL DEFAULT (unixepoch())' +
      ' ) STRICT'
  )

  database.exec('ALTER TABLE "minecraftGuild" ADD COLUMN "stayConditionMode" INTEGER NOT NULL DEFAULT 1;')
  database.exec('ALTER TABLE "minecraftGuildRoles" ADD COLUMN "canPurge" INTEGER NOT NULL DEFAULT 0;')
}

function migrateFrom25to26(database: Database, logger: Logger4Js): void {
  database.exec(
    'CREATE TABLE "chatCommandGroups" (' +
      '  "group" TEXT PRIMARY KEY NOT NULL,' +
      '  prefix TEXT UNIQUE NOT NULL' +
      ' ) STRICT'
  )

  const alternatives = ['.', '@', '#', '>']
  const generalDefaultPrefix = database
    .prepare('SELECT value FROM configurations WHERE category = ? AND name = ?')
    .pluck(true)
    .get('commands', 'chatPrefix') as string | undefined
  const entries: [string, string][] = [
    ['general', generalDefaultPrefix ?? '!'],
    ['economy', '$'],
    ['management', ':']
  ]

  const typeInsert = database.prepare('INSERT INTO chatCommandGroups VALUES (?, ?)')
  for (const entry of entries) {
    try {
      typeInsert.run(entry[0], entry[1])
    } catch {
      let success = false
      for (const alternative of alternatives) {
        try {
          typeInsert.run(entry[0], alternative)
          success = true
          break
        } catch {
          // ignored
        }
      }

      if (!success) assert.fail(`Failed to insert chat command group=${entry[0]}`)
    }
  }
  database.exec("DELETE FROM configurations WHERE category = 'commands' AND name = 'chatPrefix';")

  database.exec(
    'CREATE TABLE "chatCommands" (' +
      '  id TEXT PRIMARY KEY NOT NULL,' +
      '  enabled INTEGER NOT NULL DEFAULT 1' +
      ' ) STRICT'
  )

  database.exec('DROP TABLE chatCommandGlobalCooldown;')
  database.exec('DROP TABLE chatCommandUserCooldown;')
  database.exec('DROP TABLE chatCommandChannelCooldown;')

  database.exec(
    'CREATE TABLE "chatCommandGlobalCooldown" (' +
      '  commandId TEXT NOT NULL REFERENCES chatCommands(id) ON DELETE CASCADE,' +
      '  lastExecutedAt INTEGER NOT NULL DEFAULT (unixepoch()),' +
      '  PRIMARY KEY(commandId)' +
      ' ) STRICT'
  )

  database.exec(
    'CREATE TABLE "chatCommandChannelCooldown" (' +
      '  commandId TEXT NOT NULL REFERENCES chatCommands(id) ON DELETE CASCADE,' +
      '  channelType TEXT NOT NULL,' +
      '  lastExecutedAt INTEGER NOT NULL DEFAULT (unixepoch()),' +
      '  PRIMARY KEY(commandId, channelType)' +
      ' ) STRICT'
  )

  database.exec(
    'CREATE TABLE "chatCommandUserCooldown" (' +
      '  commandId TEXT NOT NULL REFERENCES chatCommands(id) ON DELETE CASCADE,' +
      '  userId INTEGER NOT NULL REFERENCES users(id),' +
      '  lastExecutedAt INTEGER NOT NULL DEFAULT (unixepoch()),' +
      '  PRIMARY KEY(commandId, userId)' +
      ' ) STRICT'
  )

  // auto-generated with the help of scripts/generate-documentation.ts
  const currentCommands = [
    { id: '67-game', triggers: ['67'] },
    { id: '8ball', triggers: ['8ball', '8balls', '8', 'ball', 'balls', '8b'] },
    { id: 'agatha', triggers: ['agatha', 'agathabests', 'agathapbs', 'foragingpbs'] },
    { id: 'age', triggers: ['age', 'joined'] },
    { id: 'airstrike', triggers: ['airstrike', 'as'] },
    { id: 'check-skyblock-api', triggers: ['api'] },
    { id: 'render-armor', triggers: ['armor', 'armors', 'skyblockarmor', 'skyblockarmors'] },
    { id: 'asian', triggers: ['asian', 'quickmath'] },
    { id: 'bestiary', triggers: ['be', 'bestiary'] },
    { id: 'bedwars', triggers: ['bedwars', 'bw'] },
    { id: 'bingo', triggers: ['bingo', 'bingoevent'] },
    { id: 'bits', triggers: ['bits', 'bit'] },
    { id: 'boo', triggers: ['boo'] },
    { id: 'boop', triggers: ['boop'] },
    { id: 'bow-spleef', triggers: ['bowspleef', 'bs'] },
    { id: 'build-battle', triggers: ['buildbattle', 'build', 'bb'] },
    { id: 'cops-and-crims', triggers: ['cac', 'copsandcrims', 'copsandcriminals', 'mcgo'] },
    { id: 'calculate', triggers: ['calculate', 'calc', 'c', 'math'] },
    { id: 'catacombs', triggers: ['catacombs', 'catacomb', 'cata', 'dungeons', 'dungeon'] },
    { id: 'chocolate', triggers: ['chocolate', 'chocolates', 'cf'] },
    { id: 'class-average', triggers: ['classavg', 'ca', 'classaverage'] },
    { id: 'coin-flip', triggers: ['coinflip', 'coinf'] },
    { id: 'collection', triggers: ['collection', 'collections'] },
    { id: 'contests', triggers: ['contests', 'jacobcontests'] },
    { id: 'counting-chain', triggers: ['counting', 'countingchain', 'countchain'] },
    { id: 'current-dungeon', triggers: ['currentdungeon', 'currdungeon', 'cd'] },
    { id: 'current-kuudra', triggers: ['currentkuudra', 'currkuudra', 'ck'] },
    { id: 'dark-auction', triggers: ['da', 'darkauction'] },
    { id: 'dad-joke', triggers: ['dadjoke', 'joke', 'dad'] },
    { id: 'dev-excuse', triggers: ['devexcuse', 'devexc', 'dev'] },
    { id: 'diana', triggers: ['diana', 'mytho', 'mythos', 'mythical'] },
    { id: 'dice', triggers: ['dice'] },
    { id: 'discord', triggers: ['discord', 'dc'] },
    { id: 'dojo', triggers: ['dojo'] },
    { id: 'eggs', triggers: ['eggs', 'egg'] },
    { id: 'skyblock-election', triggers: ['election'] },
    { id: 'end-party', triggers: ['endparty', 'delparty'] },
    { id: 'render-equipments', triggers: ['eq', 'equipments', 'equipment', 'equip'] },
    { id: 'essence', triggers: ['essence', 'essences', 'ess'] },
    { id: 'execute', triggers: ['execute', 'exec'] },
    { id: 'explain', triggers: ['explain', 'e'] },
    { id: 'fairy-souls', triggers: ['fairysouls', 'fairysoul', 'fairy', 'fs'] },
    { id: 'fetchur', triggers: ['fetchur', 'fetcher'] },
    { id: 'forge', triggers: ['forge', 'dwarven'] },
    { id: 'garden', triggers: ['garden', 'ga'] },
    { id: 'guild-gexp', triggers: ['gexp', 'guildxp', 'guildexp'] },
    { id: 'ranks-gifted', triggers: ['gifted', 'ranksgifted'] },
    { id: 'guild', triggers: ['guild', 'guildOf', 'g'] },
    { id: 'help', triggers: ['help', 'command', 'commands', 'cmd', 'cmds'] },
    { id: 'hypixel-level', triggers: ['hlevel', 'hypixellevel', 'hlvl'] },
    { id: 'hotf', triggers: ['hotf', 'forest', 'whispers'] },
    { id: 'hotm', triggers: ['hotm', 'powder'] },
    { id: 'insult', triggers: ['insult'] },
    { id: 'render-inventory', triggers: ['inventory', 'inv', 'hotbar', 'renderinv', 'renderinventory'] },
    { id: 'invite', triggers: ['invite', 'guildinvite'] },
    { id: 'iq', triggers: ['iq'] },
    { id: 'render-item', triggers: ['item', 'render', 'slot', 'renderslot', 'renderitem'] },
    { id: 'jacob', triggers: ['jacob', 'jacobs', 'jacobcontents', 'jacobcontest'] },
    { id: 'karma', triggers: ['karma'] },
    { id: 'kuudra', triggers: ['kuudra', 'k'] },
    { id: 'level', triggers: ['level', 'lvl', 'l'] },
    { id: 'list', triggers: ['list', 'ls'] },
    {
      id: 'magical-power',
      triggers: ['magicalpower', 'mp', 'power', 'accessories', 'acc', 'talisman', 'talismans', 'talismen']
    },
    { id: 'skyblock-mayor', triggers: ['mayor', 'm'] },
    { id: 'megawalls', triggers: ['megawalls', 'megawall', 'mw'] },
    {
      id: 'check-guild',
      triggers: ['mguild', 'mguilds', 'massguilds', 'massguild', 'mg', 'guilds', 'guildscheck', 'guildcheck']
    },
    { id: 'motes', triggers: ['motes', 'mote'] },
    { id: 'mute', triggers: ['mute'] },
    { id: 'networth', triggers: ['networth', 'net', 'nw'] },
    { id: 'skyblock-news', triggers: ['news', 'sbnews', 'patchnotes'] },
    { id: 'oskills', triggers: ['oskills', 'oskill', 'osk', 'overflowskills'] },
    { id: 'list-parties', triggers: ['parties', 'party', 'listparty', 'listpartys', 'listparties', 'plist'] },
    { id: 'personal-best', triggers: ['pb', 'pbr', 'personalbest'] },
    { id: 'placeholder', triggers: ['placeholder', 'ph'] },
    { id: 'points-all', triggers: ['points', 'point', 'allpoints', 'allpoint', 'pointall', 'pointsall'] },
    {
      id: 'points-all-30-days',
      triggers: ['points30', 'points30days', 'point30days', '30dayspoints', '30dayspoint', '30points']
    },
    { id: 'praise', triggers: ['praise'] },
    { id: 'purse', triggers: ['purse', 'bank', 'coins', 'coin'] },
    { id: 'rank', triggers: ['rank'] },
    { id: 'ranks', triggers: ['ranks', 'guildranks', 'granks', 'gr'] },
    {
      id: 'reputation',
      triggers: ['rep', 'reputation', 'factions', 'faction', 'crimson', 'crimsonisle', 'isle', 'nether']
    },
    { id: 'rng', triggers: ['rng'] },
    { id: 'roulette', triggers: ['roulette', 'rr'] },
    { id: 'rock-paper-scissors', triggers: ['rps'] },
    { id: 'rtca', triggers: ['rtca'] },
    { id: 'runs', triggers: ['runs', 'r'] },
    { id: 'sacks', triggers: ['sacks', 'sack', 'sax'] },
    { id: 'secrets', triggers: ['secrets', 's', 'sec'] },
    { id: 'select', triggers: ['select', 'ifl'] },
    { id: 'mineshafts', triggers: ['shafts', 'shaft', 'mineshaft', 'mineshafts', 'corpse', 'corpses'] },
    { id: 'skills', triggers: ['skill', 'skills', 'sk', 'skillaverage', 'skillsaverage', 'sa'] },
    { id: 'skywars', triggers: ['skywars', 'skywar', 'sw'] },
    { id: 'slayer', triggers: ['slayer', 'slayers', 'sl', 'slyr'] },
    { id: 'soopy', triggers: ['soopy', '-'] },
    {
      id: 'special-mayor',
      triggers: ['specialmayors', 'specialmayor', 'smayor', 'smayors', 'derpy', 'jerry', 'scorpius']
    },
    { id: 'starfall', triggers: ['starfall', 'star', 'sf'] },
    { id: 'start-party', triggers: ['startparty', 'createparty', 'sparty'] },
    { id: 'status', triggers: ['status', 'stalk'] },
    { id: 'sync', triggers: ['sync', 'rankup', 'guildrankup', 'grankup'] },
    { id: 'sync-guild', triggers: ['sync-guild', 'mass-sync', 'guild-sync'] },
    { id: 'timecharm', triggers: ['timecharm', 'timecharms', 'charm', 'charms', 'riftcharm', 'riftcharms'] },
    { id: 'toggle', triggers: ['toggle', 'disable'] },
    { id: 'toggled', triggers: ['toggled', 'disabled'] },
    { id: 'trivia', triggers: ['trivia', 'quiz', 'triviaquiz'] },
    { id: 'trophyfish', triggers: ['trophyfish', 'trophyfishing', 'trophy', 'tf'] },
    { id: 'uhc', triggers: ['uhc'] },
    { id: 'unlink', triggers: ['unlink'] },
    { id: 'unscramble', triggers: ['unscramble', 'scramble'] },
    { id: 'urchin', triggers: ['urchin'] },
    { id: 'uuid', triggers: ['username', 'name', 'ign', 'uuid'] },
    { id: 'vengeance', triggers: ['vengeance', 'v'] },
    { id: 'warp', triggers: ['warp', 'warpout'] },
    { id: 'weight', triggers: ['weight', 'w'] },
    { id: 'woolwars', triggers: ['woolwars', 'woolwar', 'ww'] }
  ]
  const rawDisabledTriggers = database
    .prepare<[], string>("SELECT value FROM configurations WHERE category = 'commands' AND name = 'disabledCommands'")
    .pluck(true)
    .get()
  if (rawDisabledTriggers !== undefined) {
    const disabledTriggers = JSON.parse(rawDisabledTriggers) as string[]
    const insert = database.prepare<[string]>('INSERT OR IGNORE INTO "chatCommands" (id, enabled) VALUES (?, 0)')
    for (const disabledTrigger of disabledTriggers) {
      const command = currentCommands.find((command) => command.triggers.includes(disabledTrigger))
      if (command === undefined) {
        logger.warn(`Failed disabling chat command ${disabledTrigger}`)
      } else {
        insert.run(command.id)
      }
    }
  }

  database.exec("DELETE FROM configurations WHERE category = 'commands' AND name = 'disabledCommands';")
}

function migrateFrom26to27(database: Database): void {
  database.exec(
    'CREATE TABLE "economy" (' +
      '  userId INTEGER PRIMARY KEY NOT NULL REFERENCES users(id),' +
      '  totalChat INTEGER NOT NULL DEFAULT 0,' +
      '  value INTEGER NOT NULL DEFAULT 0' +
      ') STRICT;'
  )
  database.exec(
    'CREATE TABLE "economyHistory" (' +
      '  id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,' +
      '  userId INTEGER NOT NULL REFERENCES users(id),' +
      '  change INTEGER NOT NULL,' +
      '  reason TEXT NOT NULL,' +
      '  byUser INTEGER REFERENCES users(id) DEFAULT NULL,' +
      '  createdAt INTEGER NOT NULL DEFAULT (unixepoch())' +
      ') STRICT;'
  )
}

function migrateFrom27to28(database: Database): void {
  const alternatives = ['-', '!', '.', ';']

  const ManagementKey = 'management'
  const ManagementPrefix = ':'
  const currentPrefix = database
    .prepare<[string], string>(`SELECT prefix FROM chatCommandGroups WHERE "group" = ?`)
    .pluck(true)
    .get(ManagementKey)

  assert.ok(currentPrefix !== undefined)

  if (ManagementPrefix === currentPrefix) {
    const typeInsert = database.prepare(`UPDATE chatCommandGroups SET prefix = ? WHERE "group" = ?`)
    let success = false
    for (const alternative of alternatives) {
      try {
        const result = typeInsert.run(alternative, ManagementKey)
        if (result.changes === 0) continue
        success = true
        break
      } catch {
        // ignored
      }
    }

    if (!success) assert.fail(`Failed to insert chat command group=${ManagementKey}`)
  }
}

function migrateFrom28to29(database: Database): void {
  database.exec(
    'CREATE TABLE "discordMinecraftActionButtons" (' +
      '  messageId TEXT PRIMARY KEY NOT NULL,' +
      '  channelId TEXT NOT NULL,' +
      '  type TEXT NOT NULL,' +
      '  botUuid TEXT NOT NULL,' +
      '  userUuid TEXT DEFAULT NULL,' +
      '  command TEXT NOT NULL,' +
      '  createdAt INTEGER NOT NULL DEFAULT (unixepoch()),' +
      '  expiresAt  INTEGER NOT NULL' +
      ') STRICT;'
  )
}

function migrateFrom29to30(database: Database): void {
  database.exec(
    'CREATE TABLE "historyChat" (' +
      '  id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,' +
      '  userId INTEGER NOT NULL REFERENCES users(id),' +
      '  message TEXT NOT NULL,' +
      '  channelType TEXT NOT NULL,' +
      '  platform TEXT NOT NULL,' +
      '  createdAt INTEGER NOT NULL' +
      ') STRICT;'
  )
  database.exec(
    'CREATE TABLE "historyGuildPlayerActivity" (' +
      '  id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,' +
      '  userId INTEGER REFERENCES users(id),' +
      '  responsibleUserId INTEGER REFERENCES users(id),' +
      '  type TEXT NOT NULL,' +
      '  message TEXT NOT NULL,' +
      '  createdAt INTEGER NOT NULL' +
      ') STRICT;'
  )
  database.exec(
    'CREATE TABLE "historyGuildGeneralActivity" (' +
      '  id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,' +
      '  type TEXT NOT NULL,' +
      '  message TEXT NOT NULL,' +
      '  createdAt INTEGER NOT NULL' +
      ') STRICT;'
  )
  database.exec(
    'CREATE TABLE "historyCommandResponse" (' +
      '  id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,' +
      '  userId INTEGER NOT NULL REFERENCES users(id),' +
      '  channelType TEXT NOT NULL,' +
      '  platform TEXT NOT NULL,' +
      '  message TEXT NOT NULL,' +
      '  createdAt INTEGER NOT NULL' +
      ') STRICT;'
  )
  database.exec(
    'CREATE TABLE "historyCommandFeedback" (' +
      '  id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,' +
      '  userId INTEGER NOT NULL REFERENCES users(id),' +
      '  channelType TEXT NOT NULL,' +
      '  platform TEXT NOT NULL,' +
      '  message TEXT NOT NULL,' +
      '  createdAt INTEGER NOT NULL' +
      ') STRICT;'
  )
}

function migrateFrom30to31(database: Database): void {
  const selectedOption = database
    .prepare('SELECT value FROM "configurations" WHERE category = ? AND name = ?')
    .pluck(true)
    .get('general', 'darkAuctionReminder') as string | undefined
  if (selectedOption !== undefined) {
    const result = database
      .prepare('UPDATE "configurations" SET value = ? WHERE category = ? AND name = ?')
      .run(selectedOption === '1' ? 'always' : 'disabled', 'general', 'darkAuctionReminder')

    assert.strictEqual(result.changes, 1)
  }
}

function migrateFrom31to32(database: Database): void {
  database.exec("DELETE FROM configurations WHERE category = 'commands' AND name = 'usernameHistory';")
}

function migrateFrom32to33(database: Database): void {
  database.exec('ALTER TABLE "mojangSessions" RENAME TO "mojangSessions_old"')
  database.exec(
    'CREATE TABLE "mojangSessions" (' +
      '  name TEXT COLLATE NOCASE NOT NULL REFERENCES mojangInstances(name) ON DELETE CASCADE ON UPDATE CASCADE,' +
      '  cacheName TEXT NOT NULL,' +
      '  value TEXT NOT NULL,' +
      '  createdAt INTEGER NOT NULL,' +
      '  PRIMARY KEY(name, cacheName)' +
      ' ) STRICT'
  )
  database.exec('INSERT INTO "mojangSessions" SELECT * FROM "mojangSessions_old"')
  database.exec('DROP TABLE "mojangSessions_old"')

  database.exec('ALTER TABLE "minecraftStatusHistory" RENAME TO "minecraftStatusHistory_old"')
  database.exec(
    'CREATE TABLE "minecraftStatusHistory" (' +
      '  id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,' +
      '  name TEXT NOT NULL COLLATE NOCASE REFERENCES mojangInstances(name) ON DELETE CASCADE ON UPDATE CASCADE,' +
      '  fromStatus TEXT NOT NULL,' +
      '  toStatus TEXT NOT NULL,' +
      '  createdAt INTEGER NOT NULL DEFAULT (unixepoch())' +
      ' ) STRICT'
  )
  database.exec('INSERT INTO "minecraftStatusHistory" SELECT * FROM "minecraftStatusHistory_old"')
  database.exec('DROP TABLE "minecraftStatusHistory_old"')

  database.exec('ALTER TABLE "minecraftMessageHistory" RENAME TO "minecraftMessageHistory_old"')
  database.exec(
    'CREATE TABLE "minecraftMessageHistory" (' +
      '  id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,' +
      '  name TEXT NOT NULL COLLATE NOCASE REFERENCES mojangInstances(name) ON DELETE CASCADE ON UPDATE CASCADE,' +
      '  type TEXT NOT NULL,' +
      '  value TEXT DEFAULT NULL,' +
      '  createdAt INTEGER NOT NULL DEFAULT (unixepoch())' +
      ' ) STRICT'
  )
  database.exec('INSERT INTO "minecraftMessageHistory" SELECT * FROM "minecraftMessageHistory_old"')
  database.exec('DROP TABLE "minecraftMessageHistory_old"')

  database.exec('ALTER TABLE "discordMinecraftStatusButton" RENAME TO "discordMinecraftStatusButton_old"')
  database.exec(
    'CREATE TABLE "discordMinecraftStatusButton" (' +
      '  messageId TEXT NOT NULL,' +
      '  channelId TEXT NOT NULL,' +
      '  name TEXT NOT NULL COLLATE NOCASE REFERENCES mojangInstances(name) ON DELETE CASCADE ON UPDATE CASCADE,' +
      '  type TEXT NOT NULL,' +
      '  startTime INTEGER NOT NULL DEFAULT (unixepoch()),' +
      '  endTime INTEGER NOT NULL DEFAULT (unixepoch())' +
      ' ) STRICT'
  )
  database.exec('INSERT INTO "discordMinecraftStatusButton" SELECT * FROM "discordMinecraftStatusButton_old"')
  database.exec('DROP TABLE "discordMinecraftStatusButton_old"')

  database.exec('ALTER TABLE "discordMinecraftStatusLastButton" RENAME TO "discordMinecraftStatusLastButton_old"')
  database.exec(
    'CREATE TABLE "discordMinecraftStatusLastButton" (' +
      '  messageId TEXT NOT NULL,' +
      '  channelId TEXT NOT NULL,' +
      '  name TEXT NOT NULL COLLATE NOCASE REFERENCES mojangInstances(name) ON DELETE CASCADE ON UPDATE CASCADE,' +
      '  createdAt INTEGER NOT NULL DEFAULT (unixepoch()),' +
      '  PRIMARY KEY(channelId, name)' +
      ' ) STRICT'
  )
  database.exec('INSERT INTO "discordMinecraftStatusLastButton" SELECT * FROM "discordMinecraftStatusLastButton_old"')
  database.exec('DROP TABLE "discordMinecraftStatusLastButton_old"')

  database.exec('ALTER TABLE "links" RENAME TO "links_old"')
  database.exec(
    'CREATE TABLE IF NOT EXISTS "links" (' +
      '  uuid TEXT UNIQUE NOT NULL,' +
      '  discordId TEXT UNIQUE NOT NULL,' +
      '  createdAt INTEGER NOT NULL DEFAULT (unixepoch()),' +
      '  PRIMARY KEY(uuid, discordId)' +
      ' )'
  )
  database.exec('INSERT INTO "links" SELECT * FROM "links_old"')
  database.exec('DROP TABLE "links_old"')

  database.exec('ALTER TABLE "discordUserUpdate" RENAME TO "discordUserUpdate_old"')
  database.exec(
    'CREATE TABLE "discordUserUpdate" (' +
      '  guildId TEXT NOT NULL,' +
      '  userId TEXT NOT NULL,' +
      '  lastUpdateAt INTEGER NOT NULL,' +
      '  PRIMARY KEY(guildId, userId)' +
      ' ) STRICT'
  )
  database.exec('INSERT INTO "discordUserUpdate" SELECT * FROM "discordUserUpdate_old"')
  database.exec('DROP TABLE "discordUserUpdate_old"')

  database.exec('ALTER TABLE "discordLinkButton" RENAME TO "discordLinkButton_old"')
  database.exec(
    'CREATE TABLE "discordLinkButton" (' +
      '  messageId TEXT PRIMARY KEY NOT NULL,' +
      '  createdAt INTEGER NOT NULL DEFAULT (unixepoch())' +
      ' ) STRICT'
  )
  database.exec('INSERT INTO "discordLinkButton" SELECT * FROM "discordLinkButton_old"')
  database.exec('DROP TABLE "discordLinkButton_old"')
}

function migrateFrom33to34(database: Database, logger: Logger4Js): void {
  const tables = [
    'discordRolesConditions',
    'discordNicknameConditions',
    'minecraftGuildJoinConditions',
    'minecraftGuildRoleConditions',
    'minecraftGuildStayConditions'
  ]

  // This condition only checked the highest accessory power before, so existing ones keep doing that.
  let totalUpdates = 0
  for (const table of tables) {
    totalUpdates += database
      .prepare(
        `UPDATE ${table} SET typeId = 'reached-hypixel-skyblock-accessory-power', options = json_set(options, '$.powerType', 'highest') WHERE typeId = 'reached-hypixel-skyblock-max-accessory-power'`
      )
      .run().changes
  }
  if (totalUpdates > 0) {
    logger.debug(`Updated ${totalUpdates} conditions entry regarding skyblock accessory power`)
  }
}

function findIdentifier(identifiers: string[]): { originInstance: string; userId: string } | undefined {
  const uuid = identifiers.find((entry) => entry.length === 32)
  if (uuid !== undefined) {
    return { originInstance: 'minecraft', userId: uuid }
  }

  const discordId = identifiers.find((entry) => /^\d+$/.test(entry))
  if (discordId !== undefined) {
    return { originInstance: 'discord', userId: discordId }
  }

  return undefined
}

function setConfiguration(database: Database, category: string, name: string, value: string | number): void {
  const prepared = database.prepare('INSERT INTO "configurations" (category, name, value) VALUES (?, ?, ?)')
  prepared.run(category, name, value)
}

function migrateGeneralConfig(
  application: Application,
  logger: Logger,
  postCleanupActions: (() => void)[],
  database: Database
): void {
  interface GeneralConfig {
    autoRestart: boolean
    originTag: boolean
  }

  const path = application.getConfigFilePath('application.json')
  if (!fs.existsSync(path)) return
  logger.info('Found old general Application configuration file. Migrating it into the new system...')

  const oldObject = JSON.parse(fs.readFileSync(path, 'utf8')) as Partial<GeneralConfig>
  if (oldObject.autoRestart !== undefined) {
    setConfiguration(database, 'general', 'autoRestart', oldObject.autoRestart ? '1' : '0')
  }
  if (oldObject.originTag !== undefined) {
    setConfiguration(database, 'general', 'originTag', oldObject.originTag ? '1' : '0')
  }

  postCleanupActions.push(() => {
    logger.debug('Deleting legacy general Application configuration file...')
    fs.rmSync(path)
  })
}

function migrateFeaturesConfig(
  application: Application,
  logger: Logger,
  postCleanupActions: (() => void)[],
  database: Database
): void {
  interface PluginConfig {
    starfallCultReminder: boolean
    darkAuctionReminder: boolean
  }

  const path = application.getConfigFilePath('features-manager.json')
  if (!fs.existsSync(path)) return
  logger.info('Found old Plugins configuration file. Migrating it into the new system...')

  const oldObject = JSON.parse(fs.readFileSync(path, 'utf8')) as Partial<PluginConfig>
  if (oldObject.darkAuctionReminder !== undefined) {
    setConfiguration(database, 'general', 'darkAuctionReminder', oldObject.darkAuctionReminder ? '1' : '0')
  }
  if (oldObject.starfallCultReminder !== undefined) {
    setConfiguration(database, 'general', 'starfallCultReminder', oldObject.starfallCultReminder ? '1' : '0')
  }

  postCleanupActions.push(() => {
    logger.debug('Deleting old Plugins configuration file...')
    fs.rmSync(path)
  })
}

function migrateCommandsConfig(
  application: Application,
  logger: Logger,
  postCleanupActions: (() => void)[],
  database: Database
): void {
  interface CommandsConfig {
    enabled: boolean
    chatPrefix: string
    disabledCommands: string[]
  }

  const path = application.getConfigFilePath('commands.json')
  if (!fs.existsSync(path)) return
  logger.info('Found old Chat Commands configuration file. Migrating it into the new system...')

  const oldObject = JSON.parse(fs.readFileSync(path, 'utf8')) as Partial<CommandsConfig>
  if (oldObject.enabled !== undefined) {
    setConfiguration(database, 'commands', 'enabled', oldObject.enabled ? '1' : '0')
  }
  if (oldObject.chatPrefix !== undefined) {
    setConfiguration(database, 'commands', 'chatPrefix', oldObject.chatPrefix)
  }
  if (oldObject.disabledCommands !== undefined) {
    setConfiguration(database, 'commands', 'disabledCommands', JSON.stringify(oldObject.disabledCommands))
  }

  postCleanupActions.push(() => {
    logger.debug('Deleting old Chat Commands configuration file...')
    fs.rmSync(path)
  })
}

function migrateModeration(
  application: Application,
  logger: Logger,
  postCleanupActions: (() => void)[],
  database: Database
): void {
  interface ModerationConfig {
    heatPunishment: boolean
    mutesPerDay: number
    kicksPerDay: number

    immuneDiscordUsers: string[]
    immuneMojangPlayers: string[]

    profanityEnabled: boolean
    profanityWhitelist: string[]
    profanityBlacklist: string[]
  }

  const path = application.getConfigFilePath('moderation.json')
  if (!fs.existsSync(path)) return
  logger.info('Found old moderation file. Migrating it into the new system...')

  const oldObject = JSON.parse(fs.readFileSync(path, 'utf8')) as Partial<ModerationConfig>
  if (oldObject.heatPunishment !== undefined) {
    setConfiguration(database, 'moderation', 'heatPunishment', oldObject.heatPunishment ? '1' : '0')
  }
  if (oldObject.mutesPerDay !== undefined) {
    setConfiguration(database, 'moderation', 'mutesPerDay', oldObject.mutesPerDay.toString(10))
  }
  if (oldObject.kicksPerDay !== undefined) {
    setConfiguration(database, 'moderation', 'kicksPerDay', oldObject.kicksPerDay.toString(10))
  }

  if (oldObject.immuneDiscordUsers !== undefined) {
    setConfiguration(database, 'moderation', 'immuneDiscordUsers', JSON.stringify(oldObject.immuneDiscordUsers))
  }
  if (oldObject.immuneMojangPlayers !== undefined) {
    setConfiguration(database, 'moderation', 'immuneMojangPlayers', JSON.stringify(oldObject.immuneMojangPlayers))
  }

  if (oldObject.profanityEnabled !== undefined) {
    setConfiguration(database, 'moderation', 'profanityEnabled', oldObject.profanityEnabled ? '1' : '0')
  }
  if (oldObject.profanityWhitelist !== undefined) {
    setConfiguration(database, 'moderation', 'profanityWhitelist', JSON.stringify(oldObject.profanityWhitelist))
  }
  if (oldObject.profanityBlacklist !== undefined) {
    setConfiguration(database, 'moderation', 'profanityBlacklist', JSON.stringify(oldObject.profanityBlacklist))
  }

  logger.info(`Successfully parsed old moderation file. Scheduling the old file for deletion...`)
  postCleanupActions.push(() => {
    fs.rmSync(path)
  })
}

function migratePunishments(
  application: Application,
  logger: Logger,
  postCleanupActions: (() => void)[],
  database: Database
): void {
  interface OldEntry {
    userName: string
    userUuid?: string
    till: number
    reason: string
  }

  interface OldType {
    mute: OldEntry[]
    ban: OldEntry[]
  }

  const path = application.getConfigFilePath('punishments.json')
  if (!fs.existsSync(path)) return
  logger.info('Found old punishments file. Migrating this file into the new system...')

  const insert = database.prepare(
    'INSERT INTO "punishments" (originInstance, userId, type, purpose, reason, createdAt, till) VALUES (?, ?, ?, ?, ?, ?, ?)'
  )
  const oldObject = JSON.parse(fs.readFileSync(path, 'utf8')) as OldType
  const currentTime = Date.now()
  let total = 0
  let inserted = 0

  for (const entry of oldObject.mute) {
    if (entry.till < currentTime) continue
    total++

    if (entry.userUuid === undefined) continue
    const identifier = findIdentifier([entry.userUuid])
    if (identifier == undefined) continue
    inserted++
    insert.run(
      identifier.originInstance,
      identifier.userId,
      'mute',
      'manual',
      entry.reason,
      Math.floor(currentTime / 1000),
      Math.floor(entry.till / 1000)
    )
  }

  for (const entry of oldObject.ban) {
    if (entry.till < currentTime) continue
    total++

    if (entry.userUuid === undefined) continue
    const identifier = findIdentifier([entry.userUuid])
    if (identifier == undefined) continue
    inserted++
    insert.run(
      identifier.originInstance,
      identifier.userId,
      'ban',
      'manual',
      entry.reason,
      Math.floor(currentTime / 1000),
      Math.floor(entry.till / 1000)
    )
  }

  logger.info(`Successfully parsed ${inserted} legacy punishments out of ${total}`)
  postCleanupActions.push(() => {
    logger.debug('Deleting punishments legacy file...')
    fs.rmSync(path)
  })
}

function migrateCommandsHeat(
  application: Application,
  logger: Logger,
  postCleanupActions: (() => void)[],
  database: Database
): void {
  interface OldEntry {
    identifiers: string[]
    heatActions: { timestamp: number; type: 'kick' | 'mute' }[]
    lastWarning: Record<'kick' | 'mute', number>
  }

  interface OldType {
    heats?: OldEntry[]
  }

  const path = application.getConfigFilePath('commands-heat.json')
  if (!fs.existsSync(path)) return
  logger.info('Found old commands-heat file. Migrating this file into the new system...')

  const oldObject = JSON.parse(fs.readFileSync(path, 'utf8')) as OldType
  oldObject.heats ??= []

  let total = 0
  let addedHeatActions = 0
  const insert = database.prepare(
    'INSERT INTO "heatsCommands" (originInstance, userId, type, createdAt) VALUES (?, ?, ?, ?)'
  )
  for (const entry of oldObject.heats) {
    total += entry.heatActions.length

    const identifier = findIdentifier(entry.identifiers)
    if (identifier == undefined) continue

    for (const heatAction of entry.heatActions) {
      insert.run(identifier.originInstance, identifier.userId, heatAction.type, Math.floor(heatAction.timestamp / 1000))
      addedHeatActions++
    }
  }

  logger.info(`Successfully parsed ${addedHeatActions} legacy commands-heat out of ${total}`)
  postCleanupActions.push(() => {
    fs.rmSync(path)
  })
}

function migrateMinecraftAntispamConfig(
  application: Application,
  logger: Logger,
  postCleanupActions: (() => void)[],
  database: Database
): void {
  interface SanitizerConfig {
    hideLinksViaStuf: boolean
    resolveHideLinks: boolean
    antispamEnabled: boolean
  }

  const path = application.getConfigFilePath('minecraft-antispam.json')
  if (!fs.existsSync(path)) return
  logger.info('Found old Minecraft antispam file. Migrating it into the new system...')

  const oldObject = JSON.parse(fs.readFileSync(path, 'utf8')) as Partial<SanitizerConfig>
  if (oldObject.hideLinksViaStuf !== undefined) {
    setConfiguration(database, 'minecraft', 'hideLinksViaStuf', oldObject.hideLinksViaStuf ? '1' : '0')
  }
  if (oldObject.resolveHideLinks !== undefined) {
    setConfiguration(database, 'minecraft', 'resolveHideLinks', oldObject.resolveHideLinks ? '1' : '0')
  }
  if (oldObject.antispamEnabled !== undefined) {
    setConfiguration(database, 'minecraft', 'antispamEnabled', oldObject.antispamEnabled ? '1' : '0')
  }

  postCleanupActions.push(() => {
    logger.debug('Deleting legacy Minecraft antispam file...')
    fs.rmSync(path)
  })
}

function migrateMinecraftConfig(
  application: Application,
  logger: Logger,
  postActions: (() => void)[],
  database: Database
): string[] {
  // legacy types
  interface OldMinecraftInstanceConfig {
    name: string
    proxy: OldProxyConfig | undefined
  }

  interface OldProxyConfig {
    host: string
    port: number
    user: string | undefined
    password: string | undefined
    protocol: 'http' | 'socks5'
  }

  interface OldMinecraftConfig {
    adminUsername: string
    instances: OldMinecraftInstanceConfig[]

    announceMutedPlayer: boolean

    joinGuildReaction: boolean
    leaveGuildReaction: boolean
    kickGuildReaction: boolean
  }

  const path = application.getConfigFilePath('minecraft-manager.json')
  if (!fs.existsSync(path)) return []
  logger.info('Found old Minecraft configuration file. Migrating it into the new system...')

  const oldObject = JSON.parse(fs.readFileSync(path, 'utf8')) as Partial<OldMinecraftConfig>

  if (oldObject.adminUsername !== undefined) {
    setConfiguration(database, 'minecraft', 'adminUsername', oldObject.adminUsername)
  }

  if (oldObject.announceMutedPlayer !== undefined) {
    setConfiguration(database, 'minecraft', 'announceMutedPlayer', oldObject.announceMutedPlayer ? '1' : '0')
  }
  if (oldObject.joinGuildReaction !== undefined) {
    setConfiguration(database, 'minecraft', 'joinGuildReaction', oldObject.joinGuildReaction ? '1' : '0')
  }
  if (oldObject.leaveGuildReaction !== undefined) {
    setConfiguration(database, 'minecraft', 'leaveGuildReaction', oldObject.leaveGuildReaction ? '1' : '0')
  }
  if (oldObject.kickGuildReaction !== undefined) {
    setConfiguration(database, 'minecraft', 'kickGuildReaction', oldObject.kickGuildReaction ? '1' : '0')
  }

  const instanceNames: string[] = []
  if (oldObject.instances !== undefined) {
    const instanceInsert = database.prepare('INSERT INTO "mojangInstances" (name, proxyId) VALUES (?, ?)')
    const proxyInsert = database.prepare(
      'INSERT INTO "proxies" (protocol, host, port, user, password) VALUES (?, ?, ?, ?, ?)'
    )

    for (const instance of oldObject.instances) {
      let proxyId: number | bigint | undefined

      if (instance.proxy !== undefined) {
        proxyId = proxyInsert.run(
          instance.proxy.protocol,
          instance.proxy.host,
          instance.proxy.port,
          instance.proxy.user,
          instance.proxy.password
        ).lastInsertRowid
      }
      instanceInsert.run(instance.name, proxyId)

      instanceNames.push(instance.name)
    }
  }

  logger.info(`Successfully parsed old Minecraft configuration file. `)
  postActions.push(() => {
    logger.debug('Deleting Minecraft configuration legacy file...')
    fs.rmSync(path)
  })

  return instanceNames
}

function migrateDiscordConfigurations(
  application: Application,
  logger: Logger,
  postCleanupActions: (() => void)[],
  database: Database
): void {
  interface DiscordConfig {
    publicChannelIds: string[]
    officerChannelIds: string[]
    helperRoleIds: string[]
    officerRoleIds: string[]

    loggerChannelIds: string[]

    alwaysReplyReaction: boolean
    enforceVerification: boolean
    textToImage: boolean

    guildOnline: boolean
    guildOffline: boolean
  }

  const path = application.getConfigFilePath('discord.json')
  if (!fs.existsSync(path)) return
  logger.info('Found old Discord general configurations file. Migrating it into the new system...')

  const oldObject = JSON.parse(fs.readFileSync(path, 'utf8')) as Partial<DiscordConfig>
  if (oldObject.publicChannelIds !== undefined) {
    setConfiguration(database, 'discord', 'publicChannelIds', JSON.stringify(oldObject.publicChannelIds))
  }
  if (oldObject.officerChannelIds !== undefined) {
    setConfiguration(database, 'discord', 'officerChannelIds', JSON.stringify(oldObject.officerChannelIds))
  }
  if (oldObject.helperRoleIds !== undefined) {
    setConfiguration(database, 'discord', 'helperRoleIds', JSON.stringify(oldObject.helperRoleIds))
  }
  if (oldObject.officerRoleIds !== undefined) {
    setConfiguration(database, 'discord', 'officerRoleIds', JSON.stringify(oldObject.officerRoleIds))
  }
  if (oldObject.loggerChannelIds !== undefined) {
    setConfiguration(database, 'discord', 'loggerChannelIds', JSON.stringify(oldObject.loggerChannelIds))
  }

  if (oldObject.alwaysReplyReaction !== undefined) {
    setConfiguration(database, 'discord', 'alwaysReplyReaction', oldObject.alwaysReplyReaction ? '1' : '0')
  }
  if (oldObject.enforceVerification !== undefined) {
    setConfiguration(database, 'discord', 'enforceVerification', oldObject.enforceVerification ? '1' : '0')
  }
  if (oldObject.textToImage !== undefined) {
    setConfiguration(database, 'discord', 'textToImage', oldObject.textToImage ? '1' : '0')
  }

  if (oldObject.guildOnline !== undefined) {
    setConfiguration(database, 'discord', 'guildOnline', oldObject.guildOnline ? '1' : '0')
  }
  if (oldObject.guildOffline !== undefined) {
    setConfiguration(database, 'discord', 'guildOffline', oldObject.guildOffline ? '1' : '0')
  }

  logger.info(`Successfully parsed old Discord general configurations file.`)
  postCleanupActions.push(() => {
    logger.debug('Deleting old Discord general configurations file...')
    fs.rmSync(path)
  })
}

function migrateDiscordLeaderboards(
  application: Application,
  logger: Logger,
  postActions: (() => void)[],
  database: Database
): void {
  // legacy types
  interface OldLeaderboardConfig {
    messages30Days: OldLeaderboardEntry[]
    online30Days: OldLeaderboardEntry[]
    points30Days: OldLeaderboardEntry[]
  }

  interface OldLeaderboardEntry {
    lastUpdate: number
    channelId: string
    messageId: string
    guildId: string | undefined
  }

  const path = application.getConfigFilePath('discord-leaderboards.json')
  if (!fs.existsSync(path)) return
  logger.info('Found old Discord leaderboard file. Migrating it into the new system...')

  const oldObject = JSON.parse(fs.readFileSync(path, 'utf8')) as Partial<OldLeaderboardConfig>

  const insert = database.prepare(
    'INSERT OR REPLACE INTO "discordLeaderboards" (messageId, type,channelId, guildId) VALUES (?, ?, ?, ?)'
  )

  let count = 0
  if (oldObject.messages30Days !== undefined) {
    for (const entry of oldObject.messages30Days) {
      count++
      insert.run(entry.messageId, 'messages30Days', entry.channelId, entry.guildId)
    }
  }
  if (oldObject.online30Days !== undefined) {
    for (const entry of oldObject.online30Days) {
      count++
      insert.run(entry.messageId, 'online30Days', entry.channelId, entry.guildId)
    }
  }
  if (oldObject.points30Days !== undefined) {
    for (const entry of oldObject.points30Days) {
      count++
      insert.run(entry.messageId, 'points30Days', entry.channelId, entry.guildId)
    }
  }

  logger.info(`Successfully parsed ${count++} Discord leaderboards from the legacy file.`)
  postActions.push(() => {
    logger.debug('Deleting old Discord leaderboards file...')
    fs.rmSync(path)
  })
}

function migrateDiscordTemporarilyInteractions(
  application: Application,
  logger: Logger,
  postActions: (() => void)[],
  database: Database
): void {
  // legacy types
  interface MessageDeleterConfig {
    expireSeconds: number
    maxInteractions: number
    interactions: OldDiscordMessage[]
  }

  interface OldDiscordMessage {
    createdAt: number
    messages: { channelId: string; messageId: string }[]
  }

  const path = application.getConfigFilePath('discord-temp-events.json')
  if (!fs.existsSync(path)) return
  logger.info('Found old Discord temporarily interactions file. Migrating it into the new system...')

  const oldObject = JSON.parse(fs.readFileSync(path, 'utf8')) as Partial<MessageDeleterConfig>

  if (oldObject.expireSeconds !== undefined) {
    setConfiguration(database, 'discord', 'temporarilyInteractionsDuration', oldObject.expireSeconds)
  }
  if (oldObject.maxInteractions !== undefined) {
    setConfiguration(database, 'discord', 'temporarilyInteractionsCount', oldObject.maxInteractions)
  }

  if (oldObject.interactions !== undefined) {
    const insert = database.prepare(
      'INSERT OR REPLACE INTO "discordTempInteractions" (messageId, channelId, createdAt) VALUES (?, ?, ?)'
    )

    for (const interaction of oldObject.interactions) {
      for (const message of interaction.messages) {
        insert.run(message.messageId, message.channelId, Math.floor(interaction.createdAt / 1000))
      }
    }
  }

  logger.info(`Successfully parsed Discord temporarily interactions from the legacy file.`)
  postActions.push(() => {
    logger.debug('Deleting old Discord temporarily interactions file...')
    fs.rmSync(path)
  })
}

function migrateDiscordEmojis(
  application: Application,
  logger: Logger,
  postActions: (() => void)[],
  database: Database
): void {
  // legacy types
  interface EmojiConfig {
    savedEmojis: { name: string; hash: string }[]
  }

  const path = application.getConfigFilePath('discord-registered-emoji.json')
  if (!fs.existsSync(path)) return
  logger.info('Found old Discord Emojis file. Migrating it into the new system...')

  const oldObject = JSON.parse(fs.readFileSync(path, 'utf8')) as Partial<EmojiConfig>

  if (oldObject.savedEmojis !== undefined) {
    const insert = database.prepare('INSERT OR REPLACE INTO "discordEmojis" (name, hash) VALUES (?, ?)')

    for (const savedEmoji of oldObject.savedEmojis) {
      insert.run(savedEmoji.name, savedEmoji.hash)
    }
  }

  logger.info(`Successfully parsed ${oldObject.savedEmojis?.length ?? 0} Discord Emojis from the legacy file.`)
  postActions.push(() => {
    logger.debug('Deleting old Discord Emojis file...')
    fs.rmSync(path)
  })
}

function migrateMinecraftSessionFiles(
  application: Application,
  logger: Logger,
  postActions: (() => void)[],
  database: Database,
  instanceNames: string[]
): void {
  const sessionDirectoryName = 'minecraft-sessions'
  const sessionDirectory = application.getConfigFilePath(sessionDirectoryName)
  if (!fs.existsSync(sessionDirectory)) return

  const allFiles = fs.readdirSync(sessionDirectory)
  if (allFiles.length === 0) {
    logger.warn('Legacy Minecraft sessions directory found but empty. Deleting it')
    postActions.push(() => {
      fs.rmdirSync(sessionDirectory)
    })
    return
  }

  let migratedFiles = 0
  const statement = database.prepare(
    'INSERT OR REPLACE INTO "mojangSessions" (name, cacheName, value, createdAt) VALUES (?, ?, ?, ?)'
  )
  for (const instanceName of new Set<string>(instanceNames).values()) {
    const hash = crypto.createHash('sha1').update(instanceName, 'binary').digest('hex').slice(0, 6)

    for (const sessionFile of allFiles) {
      const regex = /^(\w+)_(\w+)-cache\.json$/g
      const match = regex.exec(sessionFile)
      if (match) {
        const regexHash = match[1]
        const regexType = match[2]
        if (regexHash !== hash) continue

        const fullPath = path.join(sessionDirectory, sessionFile)
        logger.debug(`Migrating Minecraft session file: ${fullPath}`)
        const sessionData = fs.readFileSync(fullPath, 'utf8')

        statement.run(instanceName, regexType, JSON.stringify(JSON.parse(sessionData)), Math.floor(Date.now() / 1000))
        migratedFiles++
      }
    }
  }

  const message = `Migrated ${migratedFiles} Minecraft session file out of ${allFiles.length}.`

  if (migratedFiles === allFiles.length) {
    logger.info(message)
  } else {
    logger.warn(message)
    logger.warn('Other Minecraft session files will be permanently deleted.')
  }

  postActions.push(() => {
    fs.rmSync(sessionDirectory, { recursive: true })
  })
}

function migrateMinecraftAccountsSettings(
  application: Application,
  logger: Logger,
  postActions: (() => void)[],
  database: Database
): void {
  interface OldGameToggleConfig {
    playerOnlineStatusEnabled: boolean

    guildAllEnabled: boolean
    guildChatEnabled: boolean
    guildNotificationsEnabled: boolean
  }

  const directory = application.getConfigFilePath('minecraft-toggles')
  if (!fs.existsSync(directory)) return

  const allFiles = fs.readdirSync(directory)
  if (allFiles.length === 0) {
    logger.warn('Legacy Minecraft accounts directory found but empty. Deleting it')
    fs.rmdirSync(directory)
    return
  }

  const insert = database.prepare('INSERT OR REPLACE INTO "mojangProfileSettings" VALUES (?, ?, ?, ?, ?)')
  for (const sessionFile of allFiles) {
    const uuid = sessionFile.split('.', 1)[0] // remove .json extension
    const fullPath = path.join(directory, sessionFile)
    logger.debug(`Migrating Minecraft account file: ${fullPath}`)

    const sessionData = fs.readFileSync(fullPath, 'utf8')
    const oldData = JSON.parse(sessionData) as Partial<OldGameToggleConfig>

    insert.run(
      uuid,
      oldData.playerOnlineStatusEnabled ? 1 : 0,
      oldData.guildAllEnabled ? 1 : 0,
      oldData.guildChatEnabled ? 1 : 0,
      oldData.guildNotificationsEnabled ? 1 : 0
    )
  }

  logger.info(`Migrated ${allFiles.length} Minecraft account file. Deleting the old directory...`)
  postActions.push(() => {
    fs.rmSync(directory, { recursive: true })
  })
}

function migrateScoresManagerConfig(
  application: Application,
  logger: Logger,
  postCleanupActions: (() => void)[],
  database: Database
): void {
  interface ScoreManagerConfig {
    minecraftBotUuids: string[]
  }

  const path = application.getConfigFilePath('scores-manager.json')
  if (!fs.existsSync(path)) return
  logger.info('Found old Scores configuration file. Migrating it into the new system...')

  const oldObject = JSON.parse(fs.readFileSync(path, 'utf8')) as Partial<ScoreManagerConfig>
  if (oldObject.minecraftBotUuids !== undefined) {
    const insert = database.prepare(
      'INSERT INTO "minecraftBots" (uuid) VALUES (?) ON CONFLICT(uuid) DO UPDATE SET updatedAt = (unixepoch())'
    )
    for (const minecraftBotUuid of oldObject.minecraftBotUuids) {
      insert.run(minecraftBotUuid)
    }
  }

  postCleanupActions.push(() => {
    logger.debug('Deleting legacy Scores configuration file...')
    fs.rmSync(path)
  })
}

function migrateLanguageConfigurations(
  application: Application,
  logger: Logger,
  postCleanupActions: (() => void)[],
  database: Database
): void {
  interface LanguageConfig {
    language: string
    darkAuctionReminder: string
    starfallReminder: string

    commandMuteGame: string[]

    commandRouletteWin: string[]
    commandRouletteLose: string[]

    commandVengeanceWin: string[]
    commandVengeanceDraw: string[]
    commandVengeanceLose: string[]

    announceMutedPlayer: string

    guildJoinReaction: string[]
    guildLeaveReaction: string[]
    guildKickReaction: string[]
  }

  const path = application.getConfigFilePath('language.json')
  if (!fs.existsSync(path)) return
  logger.info('Found old language configurations file. Migrating it into the new system...')

  const oldObject = JSON.parse(fs.readFileSync(path, 'utf8')) as Partial<LanguageConfig>
  if (oldObject.language !== undefined) {
    setConfiguration(database, 'language', 'language', oldObject.language)
  }
  if (oldObject.darkAuctionReminder !== undefined) {
    setConfiguration(database, 'language', 'darkAuctionReminder', oldObject.darkAuctionReminder)
  }
  if (oldObject.starfallReminder !== undefined) {
    setConfiguration(database, 'language', 'starfallReminder', oldObject.starfallReminder)
  }

  if (oldObject.commandMuteGame !== undefined) {
    setConfiguration(database, 'language', 'commandMuteGame', JSON.stringify(oldObject.commandMuteGame))
  }
  if (oldObject.commandRouletteWin !== undefined) {
    setConfiguration(database, 'language', 'commandRouletteWin', JSON.stringify(oldObject.commandRouletteWin))
  }
  if (oldObject.commandRouletteLose !== undefined) {
    setConfiguration(database, 'language', 'commandRouletteLose', JSON.stringify(oldObject.commandRouletteLose))
  }

  if (oldObject.commandVengeanceWin !== undefined) {
    setConfiguration(database, 'language', 'commandVengeanceWin', JSON.stringify(oldObject.commandVengeanceWin))
  }
  if (oldObject.commandVengeanceDraw !== undefined) {
    setConfiguration(database, 'language', 'commandVengeanceDraw', JSON.stringify(oldObject.commandVengeanceDraw))
  }
  if (oldObject.commandVengeanceLose !== undefined) {
    setConfiguration(database, 'language', 'commandVengeanceLose', JSON.stringify(oldObject.commandVengeanceLose))
  }

  if (oldObject.announceMutedPlayer !== undefined) {
    setConfiguration(database, 'language', 'announceMutedPlayer', oldObject.announceMutedPlayer)
  }

  if (oldObject.guildJoinReaction !== undefined) {
    setConfiguration(database, 'language', 'guildJoinReaction', JSON.stringify(oldObject.guildJoinReaction))
  }
  if (oldObject.guildLeaveReaction !== undefined) {
    setConfiguration(database, 'language', 'guildLeaveReaction', JSON.stringify(oldObject.guildLeaveReaction))
  }
  if (oldObject.guildKickReaction !== undefined) {
    setConfiguration(database, 'language', 'guildKickReaction', JSON.stringify(oldObject.guildKickReaction))
  }

  logger.info(`Successfully parsed old language configurations file.`)
  postCleanupActions.push(() => {
    logger.debug('Deleting old language configurations file...')
    fs.rmSync(path)
  })
}
