import Optionator from 'optionator'

import { version } from '../package.json' with { type: 'json' }

export const ApplicationOptions = Optionator<ApplicationOptionsTypes>({
  prepend: 'Usage: cmd [options]',
  append: `Version ${version}`,
  options: [
    {
      option: 'help',
      alias: 'h',
      type: 'Boolean',
      default: false,
      description: 'displays help'
    },
    {
      option: 'configFile',
      type: 'String',
      default: './config.yaml',
      description: 'path to the configuration file'
    },
    {
      option: 'inMemory',
      type: 'Boolean',
      default: false,
      description: 'run the entire application in memory and do not save data in files'
    },
    {
      option: 'multiThread',
      type: 'Boolean',
      default: 'true',
      description: 'use multi-threading to increase performance but also increase RAM usage'
    },
    {
      option: 'log',
      type: 'String',
      enum: ['warn', 'verbose'],
      default: 'verbose'
    },
    {
      option: 'noLogFiles',
      type: 'Boolean',
      default: false,
      description: 'do not save the logs in files'
    },
    {
      option: 'loggerOptionsPath',
      type: 'String',
      description:
        'path to a custom logger configuration file - https://log4js-node.github.io/log4js-node/appenders.html'
    },
    {
      option: 'test',
      type: 'Boolean',
      default: false,
      description: 'load the application without any configurations and shutdown to test its viability'
    }
  ],
  mutuallyExclusive: [
    ['test', 'configFile'],
    ['test', 'log'],
    ['test', 'inMemory'],
    ['test', 'noLogFiles'],
    ['log', 'loggerOptionsPath'],
    ['noLogFiles', 'loggerOptionsPath']
  ]
})

export interface ApplicationOptionsTypes {
  help: boolean
  test: boolean
  configFile: string

  inMemory: boolean
  multiThread: boolean

  loggerOptionsPath: string | undefined
  log: 'warn' | 'verbose'
  noLogFiles: boolean
}
