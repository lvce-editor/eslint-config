import { expect, test } from '@jest/globals'
import * as Rpc from '../src/parts/Rpc/Rpc.ts'

test('invoke in order', async () => {
  const results: unknown[] = []
  for (const uri of ['/a.txt', '/b.txt']) {
    const result = await Rpc.invoke('FileSystem.readFile', uri)
    results.push(result)
  }
  expect(results).toHaveLength(2)
})
