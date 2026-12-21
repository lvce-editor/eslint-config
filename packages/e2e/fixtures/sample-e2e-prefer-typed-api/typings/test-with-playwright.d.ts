// Stands in for an installed, older @lvce-editor/test-with-playwright: it types `Explorer.focusIndex`, but has no `Workspace.setUri` yet.
declare module '@lvce-editor/test-with-playwright' {
  interface Locator {
    readonly nth: (index: number) => Locator
  }

  export interface TestApi {
    readonly Command: {
      readonly execute: (id: string, ...args: readonly unknown[]) => Promise<unknown>
    }
    readonly expect: (locator: Locator) => {
      readonly toBeVisible: () => Promise<void>
    }
    readonly Explorer: {
      readonly focusIndex: (index: number) => Promise<void>
    }
    readonly Locator: (selector: string) => Locator
    readonly Workspace: {
      readonly setPath: (path: string) => Promise<void>
    }
  }

  export type Test = (api: TestApi) => Promise<void>
}
