import { expect, test } from '@jest/globals'
import { runFixture } from './util.ts'

test('sample-e2e-no-hardcoded-workspace-uri', async () => {
  const { expected, parsed } = await runFixture('sample-e2e-no-hardcoded-workspace-uri')
  expect(parsed).toStrictEqual(expected)
})
