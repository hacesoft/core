import type { RichEditorController, RichEditorOptions } from './rich-editor'

type RichModule = { createRichEditor: (oHost: HTMLElement, oOptions?: RichEditorOptions) => RichEditorController }
type EditorWindow = Window & { HcSharedAppCoreRichEditor?: RichModule }
const sCoreScript = typeof document === 'undefined' ? '' : (document.currentScript instanceof HTMLScriptElement ? document.currentScript.src : '')
let oPending: Promise<RichModule> | undefined

/** Load the rich engine only when a host asks for it. Legacy Markdown uses the original bundle. */
export const createRichEditor = async (oHost: HTMLElement, oOptions: RichEditorOptions = {}): Promise<RichEditorController> => {
  const oWindow = window as EditorWindow
  if (!oWindow.HcSharedAppCoreRichEditor) {
    oPending ??= new Promise<RichModule>((fnResolve, fnReject) => {
      if (!sCoreScript) { fnReject(new Error('Could not locate the Shared App Core editor bundle.')); return }
      const oUrl = new URL('hc_shared_app_core_rich.js', sCoreScript)
      oUrl.search = new URL(sCoreScript).search
      const oScript = document.createElement('script')
      oScript.src = oUrl.href
      const fnFail = () => { oScript.remove(); fnReject(new Error('Could not load the rich editor.')) }
      oScript.onload = () => oWindow.HcSharedAppCoreRichEditor ? fnResolve(oWindow.HcSharedAppCoreRichEditor) : fnFail()
      oScript.onerror = fnFail
      document.head.append(oScript)
    }).catch((oError: unknown) => { oPending = undefined; throw oError })
    return (await oPending).createRichEditor(oHost, oOptions)
  }
  return oWindow.HcSharedAppCoreRichEditor.createRichEditor(oHost, oOptions)
}
