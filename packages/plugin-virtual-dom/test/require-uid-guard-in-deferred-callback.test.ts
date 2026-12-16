import { RuleTester } from 'eslint'
import tseslint from 'typescript-eslint'
import * as rule from '../src/rules/require-uid-guard-in-deferred-callback.ts'

const ruleTester = new RuleTester({
  languageOptions: {
    ecmaVersion: 'latest',
    parser: tseslint.parser,
    sourceType: 'module',
  },
})

ruleTester.run('require-uid-guard-in-deferred-callback', rule, {
  invalid: [
    {
      code: `
const maybeScheduleGitIgnoredUrisUpdate = (newState: ExplorerState): void => {
  const { generation, items, root, uid } = newState
  setTimeout(() => {
    void GetGitIgnoredUris.getGitIgnoredUris(root, items).then((uris) => {
      void RendererWorker.invoke('Viewlet.executeViewletCommand', uid, 'updateGitIgnoredUris', uris)
    })
  })
}
`,
      errors: [{ data: { name: 'uid' }, line: 6, messageId: 'requireUidGuard' }],
    },
    {
      code: `
const update = (uid: number): void => {
  setTimeout(() => {
    if (!hasExplorerState(uid)) {
      return
    }
    void load().then((result) => {
      void RendererWorker.invoke('Viewlet.executeViewletCommand', uid, 'update', result)
    })
  })
}
`,
      errors: [{ data: { name: 'uid' }, line: 8, messageId: 'requireUidGuard' }],
    },
    {
      code: `
const start = (uid: number): void => {
  setInterval(() => {
    void RendererWorker.invoke('Viewlet.executeViewletCommand', uid, 'autoRefresh')
  }, 1000)
}
`,
      errors: [{ data: { name: 'uid' }, messageId: 'requireUidGuard' }],
    },
    {
      code: `
const showMessage = (state: EditorState): void => {
  globalThis.setTimeout(() => {
    hideMessage(state.uid)
  }, 3000)
}
`,
      errors: [{ data: { name: 'state.uid' }, messageId: 'requireUidGuard' }],
    },
    {
      code: `
const save = (editorUid: number): Promise<void> => {
  return format(editorUid).then(() => RendererWorker.invoke('Editor.renderPending', editorUid))
}
`,
      errors: [{ data: { name: 'editorUid' }, messageId: 'requireUidGuard' }],
    },
    {
      code: `
const render = (uid: number): void => {
  requestAnimationFrame(function () {
    const state = get(uid)
    paint(state)
  })
}
`,
      errors: [{ data: { name: 'uid' }, messageId: 'requireUidGuard' }],
    },
    {
      code: `
const update = (uid: number): void => {
  setTimeout(() => {
    void refresh(uid)
  })
}

const refresh = async (uid: number): Promise<void> => {
  await RendererWorker.invoke('Viewlet.executeViewletCommand', uid, 'refresh')
}
`,
      errors: [{ data: { name: 'uid' }, line: 4, messageId: 'requireUidGuard' }],
    },
  ],
  valid: [
    {
      code: `
const maybeScheduleGitIgnoredUrisUpdate = (newState: ExplorerState): void => {
  const { generation, items, root, uid } = newState
  setTimeout(() => {
    if (!hasExplorerState(uid)) {
      return
    }
    void GetGitIgnoredUris.getGitIgnoredUris(root, items).then((uris) => {
      if (!hasExplorerState(uid)) {
        return
      }
      void RendererWorker.invoke('Viewlet.executeViewletCommand', uid, 'updateGitIgnoredUris', uris)
    })
  })
}
`,
    },
    {
      code: `
const update = (uid: number, generation: number): void => {
  void load().then((result) => {
    if (getGeneration() !== generation) return
    apply(uid, result)
  })
}
`,
    },
    {
      code: `
const update = (signal: AbortSignal, uid: number): void => {
  void load().then((result) => {
    if (signal.aborted) {
      throw new Error('aborted')
    }
    apply(uid, result)
  })
}
`,
    },
    {
      code: `
const update = (): void => {
  setTimeout(() => {
    const uid = createUid()
    create(uid)
  })
}
`,
    },
    {
      code: `
const update = (): void => {
  void load().then((uid) => {
    apply(uid)
  })
}
`,
    },
    {
      code: `
const update = (uid: number): void => {
  setTimeout(() => {
    console.log(\`view \${uid} updated\`)
  })
}
`,
    },
    {
      code: `
const update = (uid: number): void => {
  void RendererWorker.invoke('Viewlet.executeViewletCommand', uid, 'update').catch((error) => {
    console.error(error)
  })
}
`,
    },
    {
      code: `
const update = (uid: number): void => {
  setTimeout(() => {
    const state = get(uid)
    if (!state) {
      return
    }
    set(uid, { ...state, loading: false })
  })
}
`,
    },
    {
      code: `
const update = (uid: number): void => {
  setTimeout(() => {
    if (get(uid)) {
      render(uid)
    }
  })
}
`,
    },
    {
      code: `
const update = (uid: number): void => {
  setTimeout(() => {
    timeouts.delete(uid)
  })
}
`,
    },
    {
      code: `
const start = (uid: number): void => {
  setInterval(() => {
    void refresh(uid)
  }, 1000)
}

const refresh = async (uid: number): Promise<void> => {
  if (!has(uid)) {
    return
  }
  await RendererWorker.invoke('Viewlet.executeViewletCommand', uid, 'refresh')
}
`,
    },
    {
      code: `
const refresh = (uid: number, isActive: () => boolean): void => {
  void Promise.resolve().then(async () => {
    try {
      while (isActive()) {
        await Viewlet.executeViewletCommand(uid, 'refresh')
      }
    } catch (error) {
      console.error(error)
    }
  })
}
`,
    },
    {
      code: `
const run = (uid: number): void => {
  items.forEach(() => {
    apply(uid)
  })
}
`,
    },
  ],
})
