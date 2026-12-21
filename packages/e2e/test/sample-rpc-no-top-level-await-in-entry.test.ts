import { expect, test } from '@jest/globals'
import { runFixture } from './util.ts'

test('sample-rpc-no-top-level-await-in-entry', async () => {
  const { expected, parsed } = await runFixture('sample-rpc-no-top-level-await-in-entry')
  expect(parsed).toStrictEqual(expected)
})
