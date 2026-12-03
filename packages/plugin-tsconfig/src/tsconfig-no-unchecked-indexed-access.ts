import type { Rule } from 'eslint'
import * as tsConfigCompilerOption from './tsconfig-compiler-option.ts'

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Ensure that noUncheckedIndexedAccess is enabled',
  },
  messages: {
    noUncheckedIndexedAccess: 'noUncheckedIndexedAccess should be enabled',
  },
  type: 'problem' as const,
}

export const create = (context: Rule.RuleContext): ReturnType<typeof tsConfigCompilerOption.create> => {
  return tsConfigCompilerOption.create(context, 'noUncheckedIndexedAccess')
}
