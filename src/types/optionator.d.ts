declare module 'optionator' {
  export interface Initiated<T> {
    parseArgv: (argv: string[]) => T
    generateHelp: () => string
  }

  export interface Options {
    prepend?: string
    append?: string
    options: (BooleanOption | StringOption)[]
    mutuallyExclusive: this['options'][number]['option'][][]
  }

  // eslint-disable-next-line @typescript-eslint/naming-convention
  export interface Option<Key extends string> {
    option: Key
    alias?: string
    description?: string
  }

  export interface BooleanOption extends Option {
    type: 'Boolean'
    default?: 'true' | false
  }

  export interface StringOption extends Option {
    type: 'String'
    default?: string
    enum?: string[]
  }

  declare function defaultInitiator<T>(options: Options<T>): Initiated<T>
  export default defaultInitiator
}
