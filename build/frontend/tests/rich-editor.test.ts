// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { editor } from '../editor'
import { createRichEditor, type RichEditorController } from '../rich-editor'

const aMounted: RichEditorController[] = []
const mount = (value: string, singleLine = false) => {
  const host = document.createElement('div')
  document.body.append(host)
  const instance = createRichEditor(host, { value, singleLine })
  aMounted.push(instance)
  return instance
}
afterEach(() => {
  aMounted.splice(0).forEach(instance => instance.destroy())
  document.body.replaceChildren()
})

describe('Core rich editor', () => {
  it('preserves alignment, marks, merged cells and the task state across modes', () => {
    const rich = mount('<div align="center"><u>Title</u> <s>old</s></div>' +
      '<table><tr><th colspan="2">Header</th></tr><tr><td>Left</td><td>Right</td></tr></table>' +
      '<ul data-type="taskList"><li data-type="taskItem" data-checked="true"><div><p>Done</p></div></li></ul>')
    expect(rich.getValue()).toContain('text-align: center')
    expect(rich.getValue()).toContain('<u>Title</u>')
    expect(rich.getValue()).toContain('<s>old</s>')
    expect(rich.getValue()).toContain('colspan="2"')
    expect(rich.getStructuredContent().content?.at(-1)?.content?.[0]?.attrs?.checked).toBe(true)
    const original = rich.getStructuredContent()
    expect(rich.setMode('source')).toBe(true)
    const source = rich.element.querySelector('textarea')!
    source.value = source.value.replace('Right', 'Changed right')
    expect(rich.setMode('preview')).toBe(true)
    expect(rich.element.querySelector('.hc-core-editor__preview')?.textContent).toContain('Changed right')
    expect(rich.setMode('visual')).toBe(true)
    expect(rich.getStructuredContent().content?.[0]).toEqual(original.content?.[0])
    expect(rich.getValue()).toContain('colspan="2"')
    expect(rich.getValue()).toContain('data-checked="true"')
  })

  it('sanitizes imported HTML, restricts links and keeps a safe source preview', () => {
    const rich = mount('<p style="position:fixed"><a href="javascript:void(0)">Label</a> <a href="https://example.org/">Valid</a><script>unsafe()</script></p>')
    expect(rich.getPlainText()).toBe('Label Valid')
    expect(rich.getValue()).toContain('href="https://example.org/"')
    expect(rich.getValue()).not.toMatch(/javascript:|script|unsafe\(|position:/)
    expect(rich.setMode('preview')).toBe(true)
    expect(rich.element.querySelector('.hc-core-editor__preview a')?.getAttribute('rel')).toContain('noopener')
  })

  it('exposes separate plain and structured values with read-only enforcement and no dirty callback on load', () => {
    const rich = mount('<u>Name</u>', true)
    const change = vi.fn()
    const stop = rich.onChange(change)
    expect(rich.getPlainText()).toBe('Name')
    expect(rich.getStructuredContent().content?.[0]?.content?.[0]?.marks?.[0]?.type).toBe('underline')
    rich.setValue('<em>New title</em>')
    expect(change).not.toHaveBeenCalled()
    expect(() => rich.setValue('<p>A</p><p>B</p>')).toThrow('one line')
    rich.setReadOnly(true)
    rich.insertText('ignored')
    expect(rich.getPlainText()).toBe('New title')
    rich.setReadOnly(false)
    rich.insertText('✓')
    expect(change).toHaveBeenCalledOnce()
    stop()
    rich.insertText('!')
    expect(change).toHaveBeenCalledOnce()
  })

  it('rejects oversized source without replacing the prior document', () => {
    const rich = mount('<p>Original</p>')
    expect(rich.setMode('source')).toBe(true)
    const source = rich.element.querySelector('textarea')!
    source.value = 'a'.repeat(1024 * 1024 + 1)
    expect(rich.setMode('visual')).toBe(false)
    expect(rich.getMode()).toBe('source')
    expect(() => rich.getValue()).toThrow()
    source.value = '<p>Original</p>'
    expect(rich.setMode('visual')).toBe(true)
    expect(rich.getPlainText()).toBe('Original')
  })

  it('keeps the Wiki Markdown contract and its exact source as the default', () => {
    const host = document.createElement('div')
    const source = '# Already stored\n\n[[Wiki target]]\n\n![Image](../media/a.png)\n'
    const markdown = editor.create(host, { value: source, resolveImageUrl: () => '/index.php/wiki/a.png' })
    expect(markdown.getValue()).toBe(source)
    expect(host.querySelector('textarea')).not.toBeNull()
    expect(host.querySelector('.tiptap')).toBeNull()
    markdown.destroy()
  })
})
