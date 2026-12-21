import { expect, test } from '@jest/globals'
import { runFixture } from './util.ts'

test('sample-n-no-extraneous-import', async () => {
  const { expected, parsed } = await runFixture('sample-n-no-extraneous-import')
  expect(parsed).toStrictEqual(expected)
})
