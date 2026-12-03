import type { Rule } from 'eslint'
import * as tsConfigCompilerOption from './tsconfig-compiler-option.ts'

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Ensure that libReplacement is disabled',
  },
  messages: {
    libReplacement: 'libReplacement should be set to false, so TypeScript does not look up @typescript/lib-* packages',
  },
  type: 'problem' as const,
}

export const create = (context: Rule.RuleContext): ReturnType<typeof tsConfigCompilerOption.create> => {
  return tsConfigCompilerOption.create(context, 'libReplacement', false)
}
