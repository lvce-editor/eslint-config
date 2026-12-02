import type { Test } from '@lvce-editor/test-with-playwright'
import { helper } from './helper.ts'

export const test: Test = async () => {
  helper()
  assertHelperCalled()
}
