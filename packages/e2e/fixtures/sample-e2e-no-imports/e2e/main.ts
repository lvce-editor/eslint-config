import type { Test } from '@lvce-editor/test-with-playwright'
import { sharedHelper } from './_shared.ts'
import { helper } from './helper.ts'

export const test: Test = async () => {
  sharedHelper()
  helper()
  assertHelperCalled()
}
