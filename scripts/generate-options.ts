import fs from 'node:fs'
import process from 'node:process'

import { ApplicationOptions } from '../src/load-options.js'

generateOptions()
process.exit(0)

function generateOptions(): void {
  let result = ''
  result += fs.readFileSync('scripts/RUN-OPTIONS-HEADER.md', 'utf8').trim()
  result += `\n\n\`\`\`\n${ApplicationOptions.generateHelp()}\n\`\`\`\n`

  fs.writeFileSync('docs/RUN-OPTIONS.md', result)
}
