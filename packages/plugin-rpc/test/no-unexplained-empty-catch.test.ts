import { RuleTester } from 'eslint'
import tseslint from 'typescript-eslint'
import * as rule from '../src/rules/no-unexplained-empty-catch.ts'

const ruleTester = new RuleTester({
  languageOptions: {
    ecmaVersion: 2022,
    sourceType: 'module',
  },
})

const typescriptRuleTester = new RuleTester({
  languageOptions: {
    ecmaVersion: 2022,
    parser: tseslint.parser,
    sourceType: 'module',
  },
})

const valid = [
  // Comments that give a reason, taken from lvce-editor repositories.
  `
try {
  watcher = watch(path)
} catch {
  // Older runtimes and virtual filesystems may not support disk watching.
}
`,
  `
try {
  await rm(path)
} catch {
  // ignore: the file may already be deleted
}
`,
  `
try {
  process.kill(pid)
} catch {
  // already exited
}
`,
  `
try {
  body = JSON.parse(text)
} catch {
  // ignore invalid body
}
`,
  `
try {
  await readFile(path)
} catch {
  // File doesn't exist, skip
}
`,
  `
try {
  await dispose()
} catch {
  // ignore cleanup errors
}
`,
  `
try {
  await getUser()
} catch {
  // not logged in
}
`,
  `
try {
  await readRef()
} catch {
  // expected
}
`,
  `
try {
  await cleanup()
} catch {
  // Best-effort cleanup only.
}
`,
  `
try {
  child.kill()
} catch {
  // swallow – process may already be dead
}
`,
  `
try {
  await mkdir(path)
} catch {
  // file might not exist yet, that's okay
}
`,
  // A word with an apostrophe is not reduced to filler words.
  `
try {
  render()
} catch {
  // don't
}
`,
  // Block comments and comments on the same line count.
  `
try {
  run()
} catch {
  /* The process may already be gone. */
}
`,
  `try { run() } catch { /* window gone */ }`,
  `
try {
  run()
} catch (error) { // the connection closes when the app exits
}
`,
  `
try {
  run()
} catch {
  /**
   * The parent directory may not exist when refs are fully packed.
   */
}
`,
  // One of several comments gives the reason.
  `
try {
  run()
} catch {
  // ignore
  // the watcher is not ready yet
}
`,
  `
try {
  run()
} catch {
  // eslint-disable-next-line no-console
  // the next heartbeat tries again
}
`,
  // Not empty: any statement counts as handling the error.
  `
const parse = (text) => {
  try {
    return JSON.parse(text)
  } catch {
    return []
  }
}
`,
  `
const main = () => {
  try {
    run()
  } catch {
    // ignore
    return
  }
  next()
}
`,
  `
try {
  run()
} catch (error) {
  console.error(error)
}
`,
  `
try {
  run()
} catch (error) {
  void error
}
`,
  `
try {
  run()
} catch {
  ;
}
`,
  `
for (const item of items) {
  try {
    run(item)
  } catch {
    continue
  }
}
`,
  `
try {
  run()
} catch {
  {
  }
}
`,
  // An empty try or finally block is not a discarded error.
  `
try {
} finally {
}
`,
  `
try {
  run()
} finally {
}
`,
  // Promise callbacks with a reason or with statements.
  `
await promise.catch(() => {
  // The worker may already be shutting down.
})
`,
  `void promise.catch(() => { /* avoid unhandled promise rejections */ })`,
  `
promise.catch(function () {
  // The board can leave the view while these notifications are in flight.
})
`,
  `
promise.catch((error) => {
  console.error(error)
})
`,
  `
promise.catch(() => {
  return undefined
})
`,
  // A one-line promise callback is explained by the comment directly above its statement, or at the end of its line.
  `
const notifyChange = () => {
  // Notifications must not delay Git or turn a successful operation into an error.
  void Promise.try(notify).catch(() => {})
}
`,
  `
// Avoid an unhandled rejection when the worker fails before it is ready.
initialized.promise.catch(() => {})
`,
  `
// The replay tab reads IndexedDB from its own worker; commit buffered events first.
// An upload failure must not block replaying the local recording.
await RendererProcess.invoke('SessionReplay.flush').catch(() => {})
`,
  `
/* Keep the queue usable after a failed write. */
writeChain = operation.catch(() => {})
`,
  `
// Keep the queue usable after a failed write.
const next = operation.catch(() => {})
`,
  `
// Keep the queue usable after a failed write.
export const next = operation.catch(() => {})
`,
  `
const flush = () => {
  // An upload failure must not block the caller.
  return upload().catch(() => {})
}
`,
  `
// Keep cleanup from masking the real assertion if the mock server is unavailable.
await fetch(url, {
  method: 'POST',
}).catch(() => {})
`,
  `void readyPromise.catch(() => {}) // Later roots can fail before Promise.all is reached.`,
  `
if (cacheKey) {
  // Cache storage is best-effort.
  void setWidths(cacheKey, result).catch(() => {})
}
`,
  // Promise callbacks that are not an empty block are not covered.
  `promise.catch(() => undefined)`,
  `promise.catch(() => null)`,
  `promise.catch(() => ({}))`,
  `promise.catch(noop)`,
  `promise.catch(console.error)`,
  `promise.catch()`,
  // Not the one-argument form of Promise.prototype.catch.
  `schema.catch(() => {}, options)`,
  `promise['catch'](() => {})`,
  `promise[method](() => {})`,
  `promise.then(() => {})`,
  `promise.then(undefined, () => {})`,
  `promise.finally(() => {})`,
  `emitter.on('error', () => {})`,
  // Other empty blocks and functions belong to other rules.
  `const noop = () => {}`,
  `if (ready) {}`,
  `function f() {}`,
]

const typescriptValid = [
  `
const readJson = async (path: string): Promise<unknown> => {
  try {
    return JSON.parse(await readFile(path, 'utf8'))
  } catch {
    // The user keybindings file need not exist yet.
  }
  return undefined
}
`,
  `
try {
  run()
} catch (error: unknown) {
  // Persistence is optional.
}
`,
  `
await (promise as Promise<void>).catch((): void => {
  // The worker may already have disconnected.
})
`,
  `
const value: unknown = await promise.catch((error: unknown) => {
  return error
})
`,
]

const missingCatch = [
  {
    data: {
      kind: 'catch block',
    },
    messageId: 'missingReason',
  },
]

const missingPromise = [
  {
    data: {
      kind: '`.catch()` callback',
    },
    messageId: 'missingReason',
  },
]

const weak = (comment: string): RuleTester.TestCaseError[] => {
  return [
    {
      data: {
        comment,
      },
      messageId: 'weakReason',
    },
  ]
}

const weakComments = [
  'ignore',
  'Ignore',
  'IGNORE',
  'ignore.',
  'ignored',
  'ignoring',
  'noop',
  'no-op',
  'No-op.',
  'nop',
  'do nothing',
  'Do nothing.',
  'empty',
  'pass',
  'swallow',
  'swallowed',
  'nothing',
  'nothing to do',
  'suppress',
  'skip',
  'intentionally ignored',
  'intentionally empty',
  'intentionally left blank',
  'ignore error',
  'ignore errors',
  'ignore the error',
  'ignore exception',
  'silently ignore',
  'on purpose',
  'continue regardless of the error.',
  'TODO',
  '...',
  '12',
]

const invalid = [
  {
    code: `
try {
  run()
} catch {
}
`,
    errors: missingCatch,
  },
  {
    code: `try { run() } catch {}`,
    errors: [
      {
        column: 21,
        data: {
          kind: 'catch block',
        },
        endColumn: 23,
        endLine: 1,
        line: 1,
        messageId: 'missingReason',
      },
    ],
  },
  {
    code: `
try {
  run()
} catch (error) {
}
`,
    errors: missingCatch,
  },
  {
    code: `
try {
  run()
} catch ({ message }) {
}
`,
    errors: missingCatch,
  },
  {
    code: `
try {
  run()
} catch {
} finally {
  cleanup()
}
`,
    errors: missingCatch,
  },
  // A comment outside of the catch block does not explain it.
  {
    code: `
// The file may not exist.
try {
  run()
} catch {
}
`,
    errors: missingCatch,
  },
  {
    code: `
try {
  run()
  // The file may not exist.
} catch {
}
// The file may not exist.
`,
    errors: missingCatch,
  },
  {
    code: `
try {
  run()
} catch /* The file may not exist. */ {
}
`,
    errors: missingCatch,
  },
  // Empty comments.
  {
    code: `
try {
  run()
} catch {
  //
}
`,
    errors: missingCatch,
  },
  {
    code: `try { run() } catch { /* */ }`,
    errors: missingCatch,
  },
  // Comments for tools are not a reason.
  {
    code: `
try {
  run()
} catch {
  // eslint-disable-next-line no-empty
}
`,
    errors: missingCatch,
  },
  {
    code: `
try {
  run()
} catch {
  /* istanbul ignore next */
}
`,
    errors: missingCatch,
  },
  {
    code: `
try {
  run()
} catch {
  /* c8 ignore next */
}
`,
    errors: missingCatch,
  },
  {
    code: `
try {
  run()
} catch {
  // @ts-expect-error
}
`,
    errors: missingCatch,
  },
  {
    code: `
try {
  run()
} catch {
  // ignore
  // eslint-disable-next-line no-empty
}
`,
    errors: weak('ignore'),
  },
  // Comments that only say that the error is ignored.
  ...weakComments.map((comment) => ({
    code: `
try {
  run()
} catch {
  // ${comment}
}
`,
    errors: weak(comment),
  })),
  {
    code: `try { run() } catch { /* ignore */ }`,
    errors: weak('ignore'),
  },
  {
    code: `
try {
  run()
} catch {
  /**
   * Ignore.
   */
}
`,
    errors: weak('Ignore.'),
  },
  {
    code: `
try {
  run()
} catch {
  // ignore
  // do nothing
}
`,
    errors: weak('ignore do nothing'),
  },
  {
    code: `
try {
  run()
} catch {
  // noop noop noop noop noop noop noop noop noop noop
}
`,
    errors: weak('noop noop noop noop noop noop noop noop...'),
  },
  // Each catch block is checked on its own.
  {
    code: `
try {
  try {
    run()
  } catch {
  }
} catch {
  // ignore
}
`,
    errors: [...missingCatch, ...weak('ignore')],
  },
  {
    code: `
try {
  run()
} catch {
  // The process may already be gone.
}
try {
  run()
} catch {
}
`,
    errors: [
      {
        line: 9,
        messageId: 'missingReason',
      },
    ],
  },
  // Promise callbacks.
  {
    code: `promise.catch(() => {})`,
    errors: [
      {
        column: 21,
        data: {
          kind: '`.catch()` callback',
        },
        endColumn: 23,
        line: 1,
        messageId: 'missingReason',
      },
    ],
  },
  {
    code: `await promise.catch(() => {})`,
    errors: missingPromise,
  },
  {
    code: `void run().catch(() => {})`,
    errors: missingPromise,
  },
  {
    code: `promise.catch((error) => {})`,
    errors: missingPromise,
  },
  {
    code: `promise.catch((_error) => {})`,
    errors: missingPromise,
  },
  {
    code: `promise.catch(async () => {})`,
    errors: missingPromise,
  },
  {
    code: `promise.catch(function () {})`,
    errors: missingPromise,
  },
  {
    code: `promise?.catch(() => {})`,
    errors: missingPromise,
  },
  {
    code: `run().then(next).catch(() => {}).finally(cleanup)`,
    errors: missingPromise,
  },
  // Comments near a promise callback that do not explain it.
  {
    code: `
// ignore
void promise.catch(() => {})
`,
    errors: missingPromise,
  },
  {
    code: `
// eslint-disable-next-line no-void
void promise.catch(() => {})
`,
    errors: missingPromise,
  },
  {
    code: `
// The worker may already be shutting down.

void promise.catch(() => {})
`,
    errors: missingPromise,
  },
  {
    code: `
// The application may keep a graceful quit pending.
await app.evaluate(exit).catch(() => {
  // The application may already be closed.
})
await app.close().catch(() => {})
`,
    errors: missingPromise,
  },
  {
    code: `
// The worker may already be shutting down.
prepare()
void promise.catch(() => {})
`,
    errors: missingPromise,
  },
  {
    code: `
void promise.catch(() => {})
// The worker may already be shutting down.
`,
    errors: missingPromise,
  },
  {
    code: `
// The worker may already be shutting down.
const dispose = () => {
  void promise.catch(() => {})
}
`,
    errors: missingPromise,
  },
  {
    code: `
const dispose = () => {
  void promise.catch(() => {})
} // The worker may already be shutting down.
`,
    errors: missingPromise,
  },
  // A comment above the try statement describes the attempt, not why its error is discarded.
  {
    code: `
// The file may already have been removed.
try { rm(path) } catch {}
`,
    errors: missingCatch,
  },
  {
    code: `
await promise.catch(() => {
  // ignore
})
`,
    errors: weak('ignore'),
  },
  {
    code: `
await promise.catch(() => {
  // noop
})
`,
    errors: weak('noop'),
  },
]

const typescriptInvalid = [
  {
    code: `
const run = async (): Promise<void> => {
  try {
    await invoke('Example.run')
  } catch (error: unknown) {
  }
}
`,
    errors: missingCatch,
  },
  {
    code: `
try {
  run()
} catch {
  // ignore
}
`,
    errors: weak('ignore'),
  },
  {
    code: `await (promise as Promise<void>).catch((): void => {})`,
    errors: missingPromise,
  },
  {
    code: `await promise!.catch((error: unknown): void => {})`,
    errors: missingPromise,
  },
]

ruleTester.run('no-unexplained-empty-catch', rule, {
  invalid,
  valid,
})

typescriptRuleTester.run('no-unexplained-empty-catch', rule, {
  invalid: typescriptInvalid,
  valid: typescriptValid,
})
