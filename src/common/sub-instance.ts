import type { Logger } from 'log4js'

import type Application from '../application.js'

import type { ConnectableInstance } from './connectable-instance.js'
import type EventHelper from './event-helper.js'
import type { Instance } from './instance.js'
import type UnexpectedErrorHandler from './unexpected-error-handler.js'

export default abstract class SubInstance<K extends ConnectableInstance | Instance> {
  public constructor(
    protected readonly application: Application,
    protected readonly clientInstance: K,
    protected readonly eventHelper: EventHelper<K>,
    protected readonly logger: Logger,
    protected readonly errorHandler: UnexpectedErrorHandler,
    protected readonly abortSignal: AbortSignal
  ) {}
}
