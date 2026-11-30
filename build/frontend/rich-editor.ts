/** 0.20.1 — Opt-in rich editor with host validation and image references. Prefixes: a = list, b = flag, fn = callback, n = number, o = object, s = string. */
import { Editor, Extension, Node, createDocument, type JSONContent } from '@tiptap/core'
import { DOMSerializer, type Node as ModelNode } from '@tiptap/pm/model'
import { EditorState, Plugin } from '@tiptap/pm/state'
import StarterKit from '@tiptap/starter-kit'
import { TableKit } from '@tiptap/extension-table'
import { TaskList, TaskItem } from '@tiptap/extension-list'
import { TextAlign } from '@tiptap/extension-text-align'
import { TextStyle, Color, FontFamily } from '@tiptap/extension-text-style'
import { Highlight } from '@tiptap/extension-highlight'
import DOMPurify from 'dompurify'
import { createEmojiPicker } from './emoji-picker'
import { createRichTranslator } from './rich-editor-i18n'
import type { EditorController } from './editor'

export type RichMode = 'visual' | 'source' | 'preview'

export interface RichEditorOptions {
  value?: string
  label?: string
  mode?: RichMode
  readOnly?: boolean
  singleLine?: boolean
  showModeSwitcher?: boolean
  markdownFormatting?: boolean
  resolveImageUrl?: (sSource: string) => string
  validateDocument?: (sHtml: string) => void
  translate?: (sLabel: string) => string
  onChange?: (sHtml: string) => void
  onError?: (sMessage: string) => void
}

export interface RichEditorController extends EditorController {
  insertImage(sSource: string, sAlt: string): boolean
  getMode(): RichMode
  setMode(sMode: RichMode): boolean
  getPlainText(): string
  getStructuredContent(): JSONContent
  onChange(fnListener: (sHtml: string) => void): () => void
}

const nMaxInput = 1024 * 1024
const nMaxNodes = 50000
const aTags = ['p', 'div', 'br', 'h1', 'h2', 'h3', 'blockquote', 'pre', 'code', 'b', 'strong', 'i', 'em',
  'u', 's', 'strike', 'del', 'mark', 'span', 'font', 'a', 'ul', 'ol', 'li', 'label', 'input',
  'table', 'tbody', 'thead', 'tfoot', 'tr', 'td', 'th', 'colgroup', 'col', 'hr']
const aAttributes = ['href', 'style', 'align', 'start', 'type', 'checked', 'disabled', 'colspan', 'rowspan', 'colwidth',
  'data-type', 'data-checked', 'color', 'face']
const oTitleDocument = Node.create({ name: 'doc', topNode: true, content: 'paragraph' })
const oLimits = Extension.create({
  name: 'hcRichLimits',
  addProseMirrorPlugins() {
    return [new Plugin({
      filterTransaction: oTransaction => !oTransaction.docChanged ||
        validateModel(oTransaction.doc),
    })]
  },
})

const validateModel = (oDoc: ModelNode): boolean => {
  if (oDoc.content.size > nMaxInput) return false
  let nCount = 0
  let bValid = true
  oDoc.descendants((oNode, _nPosition, oParent) => {
    if (!bValid) return false
    if (++nCount > nMaxNodes) bValid = false
    if (oNode.type.name === 'table' && oNode.childCount > 200) bValid = false
    if (oNode.type.name === 'tableRow') {
      let nColumns = 0
      oNode.forEach(oCell => { nColumns += Number(oCell.attrs.colspan) })
      if (nColumns > 64 || oParent?.type.name !== 'table') bValid = false
    }
    return bValid
  })
  return bValid
}

const checkSize = (sValue: string): void => {
  if (sValue.length > nMaxInput || new TextEncoder().encode(sValue).byteLength > nMaxInput) {
    throw new Error('Editor input exceeds 1 MiB.')
  }
}

const safeLink = (sValue: string): boolean => {
  if (!sValue || sValue.length > 2048 || /[\u0000-\u0020\u007f\\]/u.test(sValue)) return false
  try {
    const oUrl = new URL(sValue, window.location.href)
    if (oUrl.username || oUrl.password) return false
    if (oUrl.protocol === 'mailto:') return /^mailto:[^@?]+@[^@?]+/i.test(sValue)
    if (!/^https?:$/.test(oUrl.protocol)) return false
    return /^https?:\/\//i.test(sValue) ||
      (oUrl.origin === window.location.origin && /^(?:\/(?!\/)|\.{1,2}\/|#)/.test(sValue))
  } catch { return false }
}

const validateTablesHtml = (oRoot: ParentNode): void => {
  for (const oTable of oRoot.querySelectorAll('table')) {
    const aRows = Array.from(oTable.rows)
    if (oTable.parentElement?.closest('table') || aRows.length > 200 || aRows.some(oRow =>
      Array.from(oRow.cells).reduce((nColumns, oCell) => nColumns + oCell.colSpan, 0) > 64 ||
      Array.from(oRow.cells).some(oCell => oCell.rowSpan < 1 || oCell.rowSpan > 32))) {
      throw new Error('Tables must have at most 200 rows and 64 columns, without nesting.')
    }
  }
}

const safeImage = (sValue: string): boolean => {
  if (!safeLink(sValue)) return false
  const oUrl = new URL(sValue, window.location.href)
  return oUrl.protocol === 'https:' || oUrl.origin === window.location.origin
}

const createImage = (fnResolve: (sSource: string) => string) => Node.create({
  name: 'linkedImage', inline: true, group: 'inline', atom: true,
  addAttributes() { return { source: { default: '' }, alt: { default: '' } } },
  parseHTML() { return [{
    tag: 'img[data-hc-image-source],img[src]',
    getAttrs: oElement => {
      const sSource = oElement.getAttribute('data-hc-image-source') ?? oElement.getAttribute('src') ?? ''
      return safeImage(sSource) && safeImage(fnResolve(sSource)) ? { source: sSource, alt: oElement.getAttribute('alt') ?? '' } : false
    },
  }] },
  renderHTML({ node }) { return ['img', { 'data-hc-image-source': node.attrs.source, alt: node.attrs.alt }] },
  addNodeView() {
    return ({ node }) => {
      const oImage = document.createElement('img')
      const sResolved = fnResolve(node.attrs.source)
      if (safeImage(sResolved)) oImage.src = sResolved
      oImage.alt = node.attrs.alt
      oImage.referrerPolicy = 'no-referrer'
      return { dom: oImage }
    }
  },
})

const sanitize = (sHtml: string, bImages = false): { html: string; changed: boolean } => {
  checkSize(sHtml)
  const oFragment = DOMPurify.sanitize(sHtml, {
    ALLOWED_TAGS: bImages ? [...aTags, 'img'] : aTags,
    ALLOWED_ATTR: bImages ? [...aAttributes, 'src', 'alt', 'data-hc-image-source'] : aAttributes,
    ALLOW_DATA_ATTR: false,
    ALLOW_ARIA_ATTR: false,
    RETURN_DOM_FRAGMENT: true,
    FORBID_CONTENTS: ['script', 'style', 'svg', 'math', 'iframe', 'object', 'embed', 'template'],
  })
  const oBox = document.createElement('template')
  oBox.content.append(oFragment)
  const aElements = oBox.content.querySelectorAll<HTMLElement>('*')
  if (aElements.length > nMaxNodes) throw new Error('Editor input has too many elements.')
  let bChanged = DOMPurify.removed.length > 0
  for (const oElement of aElements) {
    const sAlign = oElement.style.textAlign || oElement.getAttribute('align') || ''
    const sColor = oElement.style.color || oElement.getAttribute('color') || ''
    const sFont = oElement.style.fontFamily || oElement.getAttribute('face') || ''
    const sBackground = oElement.style.backgroundColor
    const sOriginalStyle = oElement.getAttribute('style') ?? ''
    const bUnsafeStyle = Array.from(oElement.style).some(s => !['text-align', 'color', 'font-family', 'background-color',
      'text-decoration', 'text-decoration-line', 'font-weight', 'font-style'].includes(s))
    const oInlineMarks = [
      [oElement.style.fontWeight === 'bold' || Number(oElement.style.fontWeight) >= 600, 'strong'],
      [oElement.style.fontStyle === 'italic', 'em'],
      [/\bunderline\b/.test(oElement.style.textDecorationLine || oElement.style.textDecoration), 'u'],
      [/\bline-through\b/.test(oElement.style.textDecorationLine || oElement.style.textDecoration), 's'],
    ] as const
    oElement.removeAttribute('style')
    oElement.removeAttribute('align')
    if (['left', 'center', 'right'].includes(sAlign)) oElement.style.textAlign = sAlign
    if (/^(?:#[a-f\d]{3,8}|[a-z]{1,24}|rgba?\([\d., %]+\))$/i.test(sColor)) oElement.style.color = sColor
    if (/^[a-z\d ",'-]{1,80}$/i.test(sFont)) oElement.style.fontFamily = sFont
    if (oElement.tagName === 'MARK' && /^(?:#[a-f\d]{3,8}|[a-z]{1,24}|rgba?\([\d., %]+\))$/i.test(sBackground)) {
      oElement.style.backgroundColor = sBackground
    }
    if (bUnsafeStyle || (sOriginalStyle && !oElement.style.length && !oInlineMarks.some(([bActive]) => bActive))) bChanged = true
    for (const [bActive, sTag] of oInlineMarks) {
      if (!bActive) continue
      const oMark = document.createElement(sTag)
      oMark.append(...Array.from(oElement.childNodes))
      oElement.append(oMark)
    }
    const bInlineDiv = oElement.tagName === 'DIV' && oElement.parentElement?.getAttribute('data-type') !== 'taskItem'
      && !oElement.querySelector('p,div,h1,h2,h3,pre,blockquote,table,ol,ul,hr')
    if (oElement.tagName === 'FONT' || bInlineDiv) {
      const oReplacement = document.createElement(bInlineDiv ? 'p' : 'span')
      oReplacement.style.cssText = oElement.style.cssText
      oReplacement.append(...Array.from(oElement.childNodes))
      oElement.replaceWith(oReplacement)
    }
    if (oElement.tagName === 'A') {
      const sHref = oElement.getAttribute('href') ?? ''
      if (!safeLink(sHref)) {
        oElement.removeAttribute('href')
        bChanged = true
      }
    }
    const sWidths = oElement.getAttribute('colwidth')
    if (sWidths && !/^(?:[0-9]{1,4})(?:,[0-9]{1,4}){0,63}$/.test(sWidths)) {
      oElement.removeAttribute('colwidth')
      bChanged = true
    }
  }
  validateTablesHtml(oBox.content)
  return { html: oBox.innerHTML, changed: bChanged }
}

type ModeControls = { element: HTMLElement; button: (sLabel: string, sIcon: string, fnRun: () => void) => HTMLButtonElement }

const makeControls = (sLabel: string, fnLabel: (sLabel: string) => string): ModeControls => {
  const oToolbar = document.createElement('div')
  oToolbar.className = 'hc-core-editor__toolbar'
  oToolbar.setAttribute('role', 'group')
  oToolbar.setAttribute('aria-label', fnLabel(sLabel))
  return {
    element: oToolbar,
    button(sName, sIcon, fnRun) {
      const oButton = document.createElement('button')
      oButton.type = 'button'
      oButton.title = fnLabel(sName)
      oButton.setAttribute('aria-label', fnLabel(sName))
      oButton.textContent = sIcon
      oButton.addEventListener('mousedown', oEvent => oEvent.preventDefault())
      oButton.addEventListener('click', fnRun)
      oToolbar.append(oButton)
      return oButton
    },
  }
}

/** Mount an isolated editor. HTML is the source representation and Tiptap JSON is the structured export. */
export const createRichEditor = (oHost: HTMLElement, oOptions: RichEditorOptions = {}): RichEditorController => {
  const fnLabel = createRichTranslator(oOptions.translate)
  const oWrapper = document.createElement('section')
  oWrapper.className = 'hc-core-editor hc-core-editor--rich'
  const oModes = makeControls('Editor mode', fnLabel)
  const oTools = makeControls('Formatting', fnLabel)
  const oVisual = document.createElement('div')
  const oSource = document.createElement('textarea')
  const oPreview = document.createElement('div')
  const oStatus = document.createElement('div')
  const oLinks = document.createElement('form')
  const oUrl = document.createElement('input')
  const oListeners = new Set<(sHtml: string) => void>()
  if (oOptions.onChange) oListeners.add(oOptions.onChange)
  let sMode: RichMode = 'visual'
  let bReadOnly = oOptions.readOnly ?? false
  let bDestroyed = false
  const bTitle = oOptions.singleLine ?? false
  const fnResolveImage = oOptions.resolveImageUrl
  const fnValidate = oOptions.validateDocument
  oVisual.className = 'hc-core-editor__visual hc-core-markdown'
  oSource.className = 'hc-core-editor__rich-source'
  oSource.setAttribute('aria-label', fnLabel('HTML source'))
  oSource.spellcheck = false
  oPreview.className = 'hc-core-editor__preview hc-core-markdown'
  oPreview.setAttribute('aria-label', fnLabel('Preview'))
  oStatus.className = 'hc-core-editor__status'
  oStatus.setAttribute('role', 'status')
  oLinks.className = 'hc-core-editor__toolbar hc-core-editor__link'
  oLinks.hidden = true
  oUrl.type = 'text'
  oUrl.placeholder = 'https://'
  oUrl.setAttribute('aria-label', fnLabel('Link URL'))
  const fnReport = (sMessage: string): void => {
    oStatus.textContent = fnLabel(sMessage)
    oOptions.onError?.(sMessage)
  }
  const fnSanitize = (sHtml: string): string => {
    const oResult = sanitize(sHtml, Boolean(fnResolveImage))
    if (oResult.changed) fnReport('Unsupported or unsafe HTML was removed.')
    return oResult.html
  }
  const fnShowLink = (): void => {
    if (bReadOnly || sMode !== 'visual') return
    oUrl.value = String(oEditor.getAttributes('link').href ?? '')
    oLinks.hidden = false
    oUrl.focus()
    oUrl.select()
  }
  const oValidation = Extension.create({
    name: 'hcDocumentValidation',
    addProseMirrorPlugins() {
      return [new Plugin({
        filterTransaction: oTransaction => {
          if (!oTransaction.docChanged || !fnValidate) return true
          const oContainer = document.createElement('template')
          oContainer.content.append(DOMSerializer.fromSchema(oTransaction.doc.type.schema).serializeFragment(
            oTransaction.doc.content, { document: oContainer.content.ownerDocument },
          ))
          try { fnValidate(oContainer.innerHTML); return true }
          catch (oError) { fnReport((oError as Error).message); return false }
        },
      })]
    },
  })
  let bRejectedPaste = false
  const oEditor = new Editor({
    element: oVisual,
    editable: !bReadOnly,
    injectCSS: false,
    extensions: [
      StarterKit.configure({
        ...(bTitle ? { document: false } : {}),
        heading: { levels: [1, 2, 3] },
        link: { openOnClick: false, autolink: false, linkOnPaste: false, isAllowedUri: safeLink,
          HTMLAttributes: { rel: 'noopener noreferrer', target: '_blank' } },
      }),
      ...(bTitle ? [oTitleDocument] : [TextAlign.configure({ types: ['heading', 'paragraph'], alignments: ['left', 'center', 'right'] }),
        TableKit.configure({ table: { resizable: false } }), TaskList, TaskItem.configure({ nested: true, HTMLAttributes: { 'data-type': 'taskItem' } })]),
      TextStyle, Color, FontFamily, Highlight.configure({ multicolor: true }), oLimits,
      ...(fnResolveImage ? [createImage(fnResolveImage)] : []), ...(fnValidate ? [oValidation] : []),
    ],
    content: '',
    editorProps: {
      attributes: { role: 'textbox', 'aria-label': oOptions.label ?? fnLabel('Formatted text'),
        'aria-multiline': String(!bTitle), 'aria-readonly': String(bReadOnly) },
      transformPastedHTML: sHtml => {
        bRejectedPaste = false
        try { return fnSanitize(sHtml) }
        catch (oError) { bRejectedPaste = true; fnReport((oError as Error).message); return '' }
      },
      handlePaste: (_oView, oEvent) => {
        const oData = oEvent.clipboardData
        if (bRejectedPaste) { bRejectedPaste = false; return true }
        if (oData?.files.length) { fnReport('File paste is unavailable in the rich editor.'); return true }
        try { checkSize(oData?.getData('text/plain') || '') }
        catch (oError) { fnReport((oError as Error).message); return true }
        return false
      },
      handleDrop: (_oView, oEvent) => {
        if (bRejectedPaste) { bRejectedPaste = false; oEvent.preventDefault(); return true }
        if (!oEvent.dataTransfer?.files.length) return false
        oEvent.preventDefault()
        fnReport('File paste is unavailable in the rich editor.')
        return true
      },
      handleKeyDown: (_oView, oEvent) => {
        if (bTitle && oEvent.key === 'Enter' && !oEvent.isComposing) { oEvent.preventDefault(); return true }
        if (!bReadOnly && (oEvent.metaKey || oEvent.ctrlKey) && !oEvent.altKey && oEvent.key.toLowerCase() === 'k') {
          oEvent.preventDefault(); fnShowLink(); return true
        }
        return false
      },
    },
    onUpdate: () => { const sHtml = oEditor.getHTML(); for (const fnListener of oListeners) fnListener(sHtml) },
  })
  const fnAction = (sName: string, sIcon: string, fnRun: () => unknown): void => {
    oTools.button(sName, sIcon, () => { if (!bReadOnly) fnRun() })
  }
  fnAction('Undo', '↶', () => oEditor.chain().focus().undo().run())
  fnAction('Redo', '↷', () => oEditor.chain().focus().redo().run())
  fnAction('Bold', 'B', () => oEditor.chain().focus().toggleBold().run())
  fnAction('Italic', 'I', () => oEditor.chain().focus().toggleItalic().run())
  fnAction('Underline', 'U', () => oEditor.chain().focus().toggleUnderline().run())
  fnAction('Strikethrough', 'S̶', () => oEditor.chain().focus().toggleStrike().run())
  fnAction('Link', '🔗', fnShowLink)
  if (!bTitle) {
    fnAction('Paragraph', '¶', () => oEditor.chain().focus().setParagraph().run())
    for (const nLevel of [1, 2, 3] as const) fnAction('Heading ' + nLevel, 'H' + nLevel, () => oEditor.chain().focus().toggleHeading({ level: nLevel }).run())
    fnAction('Quote', '❝', () => oEditor.chain().focus().toggleBlockquote().run())
    fnAction('Code block', '</>', () => oEditor.chain().focus().toggleCodeBlock().run())
    fnAction('Bullet list', '•', () => oEditor.chain().focus().toggleBulletList().run())
    fnAction('Numbered list', '1.', () => oEditor.chain().focus().toggleOrderedList().run())
    fnAction('Checklist', '☑', () => oEditor.chain().focus().toggleTaskList().run())
    if (!oOptions.markdownFormatting) {
    fnAction('Align left', '≡←', () => oEditor.chain().focus().setTextAlign('left').run())
    fnAction('Align center', '≡', () => oEditor.chain().focus().setTextAlign('center').run())
    fnAction('Align right', '→≡', () => oEditor.chain().focus().setTextAlign('right').run())
    }
    const oTable = document.createElement('select')
    oTable.setAttribute('aria-label', fnLabel('Table actions'))
    const aTableCommands: Array<[string, () => boolean]> = [
      ['Insert 2 × 2 table', () => oEditor.chain().focus().insertTable({ rows: 2, cols: 2, withHeaderRow: Boolean(oOptions.markdownFormatting) }).run()],
      ['Add row', () => oEditor.chain().focus().addRowAfter().run()],
      ['Remove row', () => oEditor.chain().focus().deleteRow().run()],
      ['Add column', () => oEditor.chain().focus().addColumnAfter().run()],
      ['Remove column', () => oEditor.chain().focus().deleteColumn().run()],
      ['Merge cells', () => oEditor.chain().focus().mergeCells().run()],
      ['Split cell', () => oEditor.chain().focus().splitCell().run()],
      ['Remove table', () => oEditor.chain().focus().deleteTable().run()],
    ]
    if (oOptions.markdownFormatting) aTableCommands.splice(5, 2)
    oTable.add(new Option(fnLabel('Table actions'), ''))
    aTableCommands.forEach(([sName], nIndex) => oTable.add(new Option(fnLabel(sName), String(nIndex))))
    oTable.addEventListener('change', () => {
      if (oTable.value !== '' && !bReadOnly) aTableCommands[Number(oTable.value)]?.[1]()
      oTable.value = ''
    })
    oTools.element.append(oTable)
  }

  const oEmoji = createEmojiPicker(fnLabel, sEmoji => { if (!bReadOnly) oEditor.chain().focus().insertContent(sEmoji).run() })
  fnAction('Emoji library', '☺', oEmoji.toggle)
  const oApplyLink = document.createElement('button')
  oApplyLink.type = 'submit'
  oApplyLink.textContent = fnLabel('Apply link')
  const oRemoveLink = document.createElement('button')
  oRemoveLink.type = 'button'
  oRemoveLink.textContent = fnLabel('Remove link')
  const fnCloseLink = (): void => { oLinks.hidden = true; oEditor.commands.focus() }
  oLinks.addEventListener('submit', oEvent => {
    oEvent.preventDefault()
    if (bReadOnly) return
    const sHref = oUrl.value.trim()
    if (!safeLink(sHref)) { fnReport('Invalid link URL.'); return }
    if (oEditor.state.selection.empty && !oEditor.isActive('link')) {
      oEditor.chain().focus().insertContent({ type: 'text', text: sHref, marks: [{ type: 'link', attrs: { href: sHref } }] }).run()
    } else {
      oEditor.chain().focus().extendMarkRange('link').setLink({ href: sHref }).run()
    }
    fnCloseLink()
  })
  oRemoveLink.addEventListener('click', () => {
    if (!bReadOnly) oEditor.chain().focus().extendMarkRange('link').unsetLink().run()
    fnCloseLink()
  })
  oLinks.addEventListener('keydown', oEvent => {
    if (oEvent.key === 'Escape') { oEvent.stopPropagation(); fnCloseLink() }
  })
  oLinks.append(oUrl, oApplyLink, oRemoveLink)
  const fnParse = (sHtml: string): ModelNode => {
    const sClean = fnSanitize(sHtml)
    if (bTitle) {
      const oDocument = new DOMParser().parseFromString(sClean, 'text/html')
      if (oDocument.body.querySelector('br,h1,h2,h3,ul,ol,li,table,blockquote,pre,hr') || oDocument.body.querySelectorAll('p,div').length > 1) {
        throw new Error('The formatted title must contain one line.')
      }
    }
    const oDoc = createDocument(sClean, oEditor.schema, {
      preserveWhitespace: oOptions.markdownFormatting ? 'full' : undefined,
    })
    oDoc.check()
    if (!validateModel(oDoc)) throw new Error('Editor input exceeds the document limits.')
    return oDoc
  }
  const fnReplaceDoc = (sHtml: string): void => {
    const oDoc = fnParse(sHtml)
    const oState = oEditor.state
    oEditor.view.updateState(EditorState.create({ schema: oState.schema, plugins: oState.plugins, doc: oDoc }))
  }
  try { fnReplaceDoc(oOptions.value ?? '') } catch (oError) { oEditor.destroy(); throw oError }
  const fnCommitSource = (): boolean => {
    if (sMode !== 'source' || bReadOnly || oSource.value === oEditor.getHTML()) return true
    try {
      const oDoc = fnParse(oSource.value)
      return oDoc.eq(oEditor.state.doc) || oEditor.commands.setContent(oDoc, { errorOnInvalidContent: true })
    } catch (oError) {
      fnReport((oError as Error).message)
      return false
    }
  }
  const aModes: RichMode[] = ['visual', 'source', 'preview']
  const aModeButtons = aModes.map((sItem, nIndex) => {
    const sLabel = ['Visual editing', 'Source', 'Preview'][nIndex]!
    return oModes.button(sLabel, fnLabel(sLabel), () => { if (fnSetMode(sItem)) fnFocus() })
  })
  const oApplySource = oModes.button('Apply source', fnLabel('Apply source'), () => {
    if (fnCommitSource()) oSource.value = oEditor.getHTML()
  })
  const fnSetMode = (sNext: RichMode): boolean => {
    if (bDestroyed || !aModes.includes(sNext)) return false
    if (sNext !== sMode && !fnCommitSource()) return false
    if (sNext === 'source' && sMode !== 'source') oSource.value = oEditor.getHTML()
    if (sNext === 'preview') {
      const oFragment = DOMPurify.sanitize(oEditor.getHTML(), { RETURN_DOM_FRAGMENT: true })
      if (fnResolveImage) {
        oFragment.querySelectorAll<HTMLImageElement>('img[data-hc-image-source]').forEach(oImage => {
          const sResolved = fnResolveImage(oImage.getAttribute('data-hc-image-source') ?? '')
          oImage.referrerPolicy = 'no-referrer'
          if (safeImage(sResolved)) oImage.src = sResolved
        })
      }
      oFragment.querySelectorAll<HTMLInputElement>('input[type=checkbox]').forEach(oCheckbox => { oCheckbox.disabled = true })
      oPreview.replaceChildren(oFragment)
    }
    sMode = sNext
    oVisual.hidden = sMode !== 'visual'
    oSource.hidden = sMode !== 'source'
    oApplySource.hidden = sMode !== 'source' || bReadOnly
    oPreview.hidden = sMode !== 'preview'
    oTools.element.hidden = sMode !== 'visual' || bReadOnly
    oLinks.hidden = true
    oEmoji.element.hidden = true
    aModeButtons.forEach((oButton, nIndex) => oButton.setAttribute('aria-pressed', String(sMode === aModes[nIndex])))
    return true
  }
  const fnFocus = (): void => {
    if (sMode === 'visual') oEditor.commands.focus()
    else if (sMode === 'source') oSource.focus()
    else aModeButtons[2]?.focus()
  }
  const fnReadOnly = (bValue: boolean): void => {
    if (bValue && !fnCommitSource()) oSource.value = oEditor.getHTML()
    bReadOnly = bValue
    oSource.readOnly = bValue
    oEditor.setEditable(!bValue, false)
    oEditor.view.dom.setAttribute('aria-readonly', String(bValue))
    oEmoji.setReadOnly(bValue)
    fnSetMode(sMode)
  }
  oSource.addEventListener('paste', oEvent => {
    if (oEvent.clipboardData?.files.length) {
      oEvent.preventDefault(); fnReport('File paste is unavailable in the rich editor.'); return
    }
    const sPasted = oEvent.clipboardData?.getData('text/plain') ?? ''
    try { checkSize(oSource.value.slice(0, oSource.selectionStart) + sPasted + oSource.value.slice(oSource.selectionEnd)) }
    catch (oError) { oEvent.preventDefault(); fnReport((oError as Error).message) }
  })
  if (oOptions.showModeSwitcher !== false) oWrapper.append(oModes.element)
  oWrapper.append(oTools.element, oLinks, oEmoji.element, oVisual, oSource, oPreview, oStatus)
  oHost.append(oWrapper)
  fnSetMode(oOptions.mode ?? 'visual')
  fnReadOnly(bReadOnly)
  const fnRequireSource = (): void => {
    if (!fnCommitSource()) throw new Error('The HTML source could not be applied.')
  }
  return {
    element: oWrapper,
    insertImage(sSource, sAlt) {
      if (bReadOnly || sMode !== 'visual' || !fnResolveImage || !safeImage(sSource) || !safeImage(fnResolveImage(sSource))) return false
      const oPriorDoc = oEditor.state.doc
      oEditor.chain().focus().insertContent({ type: 'linkedImage', attrs: { source: sSource, alt: sAlt } }).run()
      return !oPriorDoc.eq(oEditor.state.doc)
    },
    getMode: () => sMode,
    setMode: fnSetMode,
    getValue() { fnRequireSource(); return oEditor.getHTML() },
    getPlainText() { fnRequireSource(); return oEditor.getText({ blockSeparator: '\n' }) },
    getStructuredContent() { fnRequireSource(); return oEditor.getJSON() },
    setValue(sValue) {
      fnReplaceDoc(sValue)
      if (sMode === 'source') oSource.value = oEditor.getHTML()
      fnSetMode(sMode)
    },
    onChange(fnListener) { oListeners.add(fnListener); return () => { oListeners.delete(fnListener) } },
    focus: fnFocus,
    insertText(sText) { if (!bReadOnly && sMode === 'visual') oEditor.view.dispatch(oEditor.state.tr.insertText(sText)) },
    setReadOnly: fnReadOnly,
    setPreview(bVisible) { fnSetMode(bVisible ? 'preview' : 'visual') },
    destroy() {
      if (bDestroyed) return
      bDestroyed = true
      oListeners.clear()
      oEditor.destroy()
      oWrapper.remove()
    },
  }
}
