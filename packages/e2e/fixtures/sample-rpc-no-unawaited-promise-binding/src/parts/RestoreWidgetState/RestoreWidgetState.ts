import { getWidgetInvoke } from '../GetWidgetInvoke/GetWidgetInvoke.ts'

interface Widget {
  readonly name: string
  readonly uid: number
}

export const restoreWidgetState = async (widget: Widget): Promise<unknown> => {
  const invoke = getWidgetInvoke()
  const diffResult = await invoke(`${widget.name}.diff2`, widget.uid)
  const commands = invoke(`${widget.name}.render2`, widget.uid, diffResult)
  return {
    ...widget,
    commands,
  }
}

export const restoreWidgetStateFixed = async (widget: Widget): Promise<unknown> => {
  const invoke = getWidgetInvoke()
  const diffResult = await invoke(`${widget.name}.diff2`, widget.uid)
  const commands = await invoke(`${widget.name}.render2`, widget.uid, diffResult)
  return {
    ...widget,
    commands,
  }
}
