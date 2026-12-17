'use client'

import { useRef, useState } from 'react'
import type { FormEvent as ReactFormEvent, MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent } from 'react'
import {
  Columns3,
  Image,
  Bold,
  Code2,
  Heading1,
  Heading2,
  Heading3,
  Italic,
  Link2,
  List,
  ListOrdered,
  ListPlus,
  Minus,
  RemoveFormatting,
  Rows3,
  Quote,
  Strikethrough,
  Table,
  TextAlignCenter,
  TextAlignEnd,
  TextAlignJustify,
  TextAlignStart,
  Underline,
} from 'lucide-react'
import { MediaLibraryPicker, type MediaAsset } from '@/components/admin/media-library'
import type { BlogAlignment } from '@/lib/blog-markdown'

type PromptBlockDraft = {
  title: string
  description: string
  image: string
  alt: string
  bestFor: string
  customization: string
  prompt: string
}

type TableResizeState =
  | { kind: 'column'; pointerId: number; table: HTMLTableElement; columnIndex: number; startX: number; direction: number; startWidths: number[] }
  | { kind: 'row'; pointerId: number; table: HTMLTableElement; row: HTMLTableRowElement; startY: number; direction: number; startHeight: number }

type TableResizeHit =
  | { kind: 'column'; table: HTMLTableElement; columnIndex: number; coordinate: number; direction: number }
  | { kind: 'row'; table: HTMLTableElement; row: HTMLTableRowElement; coordinate: number; direction: number }

function serializePromptBlock(block: PromptBlockDraft) {
  return `:::prompt-item
title: ${block.title}
description: ${block.description}
image: ${block.image}
alt: ${block.alt}
best-for: ${block.bestFor}
customization: ${block.customization}
prompt:
${block.prompt}
:::`
}

function emptyPromptBlock(image = '', alt = ''): PromptBlockDraft {
  return {
    title: image ? 'Image prompt' : '',
    description: '',
    image,
    alt,
    bestFor: '',
    customization: '',
    prompt: '',
  }
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character] ?? character)
}

function htmlToMarkdown(root: HTMLElement) {
  function serialize(node: Node, insidePre = false, inheritedAlignment = ''): string {
    if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? ''
    if (!(node instanceof Element)) return ''

    const tag = node.tagName.toLowerCase()
    const element = node as HTMLElement
    const validAlignments: BlogAlignment[] = ['left', 'center', 'right', 'justify']
    const rawAlignment = !insidePre && ['p', 'div', 'blockquote', 'ul', 'ol', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'table', 'img'].includes(tag)
      ? element.style.textAlign || node.getAttribute('align') || ''
      : ''
    const alignment = validAlignments.includes(rawAlignment.toLowerCase() as BlogAlignment)
      ? rawAlignment.toLowerCase()
      : ''
    const children = Array.from(node.childNodes)
      .map((child) => serialize(child, insidePre || tag === 'pre', alignment || inheritedAlignment))
      .join('')
    const withAlignment = (value: string) => {
      if (!alignment || alignment === inheritedAlignment || (alignment === 'left' && !inheritedAlignment)) return value
      return `\n\n:::align ${alignment}\n${value.trim()}\n:::\n\n`
    }

    if (node.hasAttribute('data-prompt-item')) {
      const field = (name: keyof PromptBlockDraft) =>
        node.querySelector<HTMLInputElement | HTMLTextAreaElement>(`[data-prompt-field="${name}"]`)?.value ?? ''
      return `\n\n${serializePromptBlock({
        title: field('title'),
        description: field('description'),
        image: field('image'),
        alt: field('alt'),
        bestFor: field('bestFor'),
        customization: field('customization'),
        prompt: field('prompt'),
      })}\n\n`
    }
    if (tag === 'br') return '\n'
    if (tag === 'pre') {
      const language = node.hasAttribute('data-prompt') ? 'prompt' : ''
      return `\n\n\`\`\`${language}\n${node.textContent?.trim() ?? ''}\n\`\`\`\n\n`
    }
    if (tag === 'img') {
      const alt = (node.getAttribute('alt') ?? '').replace(/([\\[\]])/g, '\\$1')
      const src = (node.getAttribute('src') ?? '').replace(/([\\()])/g, '\\$1')
      return withAlignment(`![${alt}](${src})`)
    }
    if (tag === 'table') {
      const tableRows = Array.from(node.querySelectorAll('tr'))
      const rows = tableRows.map((row) =>
        Array.from(row.cells).map((cell) =>
          Array.from(cell.childNodes).map((child) => serialize(child)).join('').trim().replace(/\|/g, '\\|').replace(/\n/g, '<br>'),
        ),
      )
      if (!rows.length) return ''
      const columnCount = Math.max(...rows.map((row) => row.length))
      const formatRow = (cells: string[]) => `| ${Array.from({ length: columnCount }, (_, index) => cells[index] ?? '').join(' | ')} |`
      const markdown = [formatRow(rows[0]), formatRow(Array.from({ length: columnCount }, () => '---')), ...rows.slice(1).map(formatRow)].join('\n')
      const columnWidths = Array.from(node.querySelectorAll('colgroup col'))
        .map((column) => Number.parseFloat((column as HTMLElement).style.width) || 0)
      const rowHeights = tableRows.map((row) => Number.parseFloat((row as HTMLElement).style.height) || 0)
      const tableSize = [
        columnWidths.some((width) => width > 0) ? `columns=${columnWidths.map(Math.round).join(',')}` : '',
        rowHeights.some((height) => height > 0) ? `rows=${rowHeights.map(Math.round).join(',')}` : '',
      ].filter(Boolean).join(' ')
      const sizeDirective = tableSize ? `:::table-size ${tableSize}\n` : ''
      return withAlignment(`\n\n${sizeDirective}${markdown}\n\n`)
    }
    if (/^h[1-6]$/.test(tag)) return withAlignment(`\n\n${'#'.repeat(Number(tag[1]))} ${children.trim()}\n\n`)
    if (tag === 'p' || tag === 'div') return withAlignment(`\n\n${children.trim()}\n\n`)
    if (tag === 'blockquote') {
      return withAlignment(`\n\n${children.trim().split('\n').map((line) => line ? `> ${line}` : '>').join('\n')}\n\n`)
    }
    if (tag === 'ul' || tag === 'ol') {
      const items = Array.from(node.children)
        .filter((child) => child.tagName.toLowerCase() === 'li')
        .map((item, index) => `${tag === 'ol' ? `${index + 1}.` : '-'} ${Array.from(item.childNodes).map((child) => serialize(child)).join('').trim()}`)
      return withAlignment(`\n\n${items.join('\n')}\n\n`)
    }
    if (tag === 'li') return children.trim()
    if (tag === 'strong' || tag === 'b') return insidePre ? children : `**${children}**`
    if (tag === 'em' || tag === 'i') return insidePre ? children : `*${children}*`
    if (tag === 'u') return insidePre ? children : `<u>${children}</u>`
    if (tag === 's' || tag === 'strike' || tag === 'del') return insidePre ? children : `~~${children}~~`
    if (tag === 'code') return insidePre ? children : `\`${children}\``
    if (tag === 'a') {
      const href = node.getAttribute('href') ?? ''
      return insidePre ? children : `[${children}](${href})`
    }
    if (tag === 'hr') return '\n\n---\n\n'
    return children
  }

  return Array.from(root.childNodes)
    .map((node) => serialize(node))
    .join('')
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

export function BlogContentEditor({
  defaultValue = '',
  onContentChange,
  richText = false,
}: {
  defaultValue?: string
  onContentChange?: (content: string) => void
  richText?: boolean
}) {
  const [content, setContent] = useState(defaultValue)
  const [textStyle, setTextStyle] = useState('paragraph')
  const [promptBlocks, setPromptBlocks] = useState<PromptBlockDraft[]>([])
  const [message, setMessage] = useState('')
  const [messageType, setMessageType] = useState<'success' | 'error'>('success')
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const richEditorRef = useRef<HTMLDivElement>(null)
  const savedRangeRef = useRef<Range | null>(null)
  const tableResizeRef = useRef<TableResizeState | null>(null)
  const selectedImageRef = useRef<HTMLImageElement | null>(null)

  function serializeContent(text: string, blocks = promptBlocks) {
    return [text.trim(), ...blocks.map(serializePromptBlock)].filter(Boolean).join('\n\n')
  }

  function notifyContent(text: string, blocks = promptBlocks) {
    onContentChange?.(serializeContent(text, blocks))
  }

  function updateContent(value: string) {
    setContent(value)
    notifyContent(value)
  }

  function updatePromptBlocks(update: (blocks: PromptBlockDraft[]) => PromptBlockDraft[]) {
    const next = update(promptBlocks)
    setPromptBlocks(next)
    notifyContent(content, next)
  }

  function saveRichSelection() {
    const editor = richEditorRef.current
    const selection = window.getSelection()
    if (editor && selection?.rangeCount && selection.anchorNode && editor.contains(selection.anchorNode)) {
      savedRangeRef.current = selection.getRangeAt(0).cloneRange()
      const selectedNode = selection.anchorNode instanceof Element
        ? selection.anchorNode
        : selection.anchorNode.parentElement
      const block = selectedNode?.closest('p,h1,h2,h3,h4,h5,h6,blockquote')
      const tag = block?.tagName.toLowerCase()
      setTextStyle(tag && /^h[1-6]$/.test(tag) ? tag : 'paragraph')
    }
  }

  function restoreRichSelection() {
    const editor = richEditorRef.current
    if (!editor) return
    editor.focus()
    const selection = window.getSelection()
    const range = savedRangeRef.current
    if (selection && range && editor.contains(range.commonAncestorContainer)) {
      selection.removeAllRanges()
      selection.addRange(range)
    } else if (selection) {
      const endRange = document.createRange()
      endRange.selectNodeContents(editor)
      endRange.collapse(false)
      selection.removeAllRanges()
      selection.addRange(endRange)
    }
  }

  function syncRichContent() {
    const editor = richEditorRef.current
    if (!editor) return
    const markdown = htmlToMarkdown(editor)
    setContent(markdown)
    onContentChange?.(markdown)
    saveRichSelection()
  }

  function insertRichHtml(html: string) {
    restoreRichSelection()
    document.execCommand('insertHTML', false, html)
    syncRichContent()
  }

  function insertRichHtmlAfterBlock(html: string) {
    restoreRichSelection()
    const editor = richEditorRef.current
    const selection = window.getSelection()
    const focusNode = selection?.focusNode
    const focusElement = focusNode instanceof Element ? focusNode : focusNode?.parentElement
    const currentBlock = focusElement?.closest('p,h1,h2,h3,h4,h5,h6,blockquote,pre,ul,ol,table,[data-prompt-item]')
    if (editor && currentBlock && editor.contains(currentBlock)) {
      const range = document.createRange()
      const fragment = range.createContextualFragment(html)
      const lastNode = fragment.lastChild
      currentBlock.after(fragment)
      if (lastNode) {
        if (lastNode instanceof HTMLElement && lastNode.hasAttribute('data-editor-spacer')) {
          range.selectNodeContents(lastNode)
          range.collapse(false)
        } else {
          range.selectNode(lastNode)
          range.setStartAfter(lastNode)
          range.collapse(true)
        }
        selection?.removeAllRanges()
        selection?.addRange(range)
      }
    } else if (editor) {
      const range = selection?.rangeCount ? selection.getRangeAt(0).cloneRange() : document.createRange()
      range.collapse(false)
      const fragment = range.createContextualFragment(html)
      const lastNode = fragment.lastChild
      range.insertNode(fragment)
      if (lastNode) {
        if (lastNode instanceof HTMLElement && lastNode.hasAttribute('data-editor-spacer')) {
          range.selectNodeContents(lastNode)
          range.collapse(false)
        } else {
          range.selectNode(lastNode)
          range.setStartAfter(lastNode)
          range.collapse(true)
        }
        selection?.removeAllRanges()
        selection?.addRange(range)
      } else {
        editor.insertAdjacentHTML('beforeend', html)
      }
    }
    syncRichContent()
  }

  function runRichCommand(command: string, value?: string) {
    restoreRichSelection()
    document.execCommand(command, false, value)
    syncRichContent()
  }

  function prepareTableColumnWidths(table: HTMLTableElement) {
    const firstRow = table.rows.item(0)
    if (!firstRow) return []
    const widths = Array.from(firstRow.cells).map((cell) => Math.max(48, cell.getBoundingClientRect().width))
    let colgroup = table.querySelector('colgroup')
    if (!colgroup) {
      colgroup = document.createElement('colgroup')
      table.insertBefore(colgroup, table.firstElementChild)
    }
    colgroup.replaceChildren(...widths.map((width) => {
      const column = document.createElement('col')
      column.style.width = `${width}px`
      return column
    }))
    table.style.tableLayout = 'fixed'
    table.style.width = `${widths.reduce((total, width) => total + width, 0)}px`
    return widths
  }

  function findTableResizeHit(target: EventTarget | null, clientX: number, clientY: number): TableResizeHit | null {
    if (!(target instanceof HTMLElement)) return null
    const cell = target.closest('td,th')
    const table = cell?.closest('table')
    if (!(cell instanceof HTMLTableCellElement) || !(table instanceof HTMLTableElement) || !richEditorRef.current?.contains(table)) return null

    const bounds = cell.getBoundingClientRect()
    const leftDistance = Math.abs(clientX - bounds.left)
    const rightDistance = Math.abs(clientX - bounds.right)
    const topDistance = Math.abs(clientY - bounds.top)
    const bottomDistance = Math.abs(clientY - bounds.bottom)
    const columnDistance = Math.min(leftDistance, rightDistance)
    const rowDistance = Math.min(topDistance, bottomDistance)
    const edgeTolerance = 7

    if (columnDistance <= edgeTolerance && columnDistance <= rowDistance) {
      const onRight = rightDistance <= leftDistance
      const columnIndex = onRight ? cell.cellIndex : Math.max(0, cell.cellIndex - 1)
      const direction = !onRight && cell.cellIndex === 0 ? -1 : 1
      return { kind: 'column', table, columnIndex, coordinate: clientX, direction }
    }

    if (rowDistance <= edgeTolerance) {
      const rows = Array.from(table.rows)
      const rowIndex = rows.indexOf(cell.parentElement as HTMLTableRowElement)
      const onBottom = bottomDistance <= topDistance
      const targetIndex = onBottom ? rowIndex : Math.max(0, rowIndex - 1)
      const direction = !onBottom && rowIndex === 0 ? -1 : 1
      const row = rows[targetIndex]
      if (row) return { kind: 'row', table, row, coordinate: clientY, direction }
    }

    return null
  }

  function handleTablePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    const hit = findTableResizeHit(event.target, event.clientX, event.clientY)
    if (!hit) return
    event.preventDefault()
    event.stopPropagation()
    if (hit.kind === 'column') {
      const startWidths = prepareTableColumnWidths(hit.table)
      tableResizeRef.current = {
        kind: 'column',
        pointerId: event.pointerId,
        table: hit.table,
        columnIndex: hit.columnIndex,
        startX: event.clientX,
        direction: hit.direction,
        startWidths,
      }
    } else {
      tableResizeRef.current = {
        kind: 'row',
        pointerId: event.pointerId,
        table: hit.table,
        row: hit.row,
        startY: event.clientY,
        direction: hit.direction,
        startHeight: hit.row.getBoundingClientRect().height,
      }
    }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function handleTablePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const resize = tableResizeRef.current
    if (!resize) {
      const hit = findTableResizeHit(event.target, event.clientX, event.clientY)
      event.currentTarget.style.cursor = hit?.kind === 'column'
        ? 'col-resize'
        : hit?.kind === 'row'
          ? 'row-resize'
          : ''
      return
    }
    if (resize.pointerId !== event.pointerId) return
    event.preventDefault()
    if (resize.kind === 'column') {
      const width = Math.max(48, resize.startWidths[resize.columnIndex] + (event.clientX - resize.startX) * resize.direction)
      const widths = [...resize.startWidths]
      widths[resize.columnIndex] = width
      const columns = resize.table.querySelectorAll('colgroup col')
      widths.forEach((columnWidth, index) => {
        const column = columns.item(index)
        if (column instanceof HTMLElement) column.style.width = `${columnWidth}px`
      })
      resize.table.style.width = `${widths.reduce((total, columnWidth) => total + columnWidth, 0)}px`
    } else {
      resize.row.style.height = `${Math.max(32, resize.startHeight + (event.clientY - resize.startY) * resize.direction)}px`
    }
  }

  function handleTablePointerEnd(event: ReactPointerEvent<HTMLDivElement>) {
    const resize = tableResizeRef.current
    if (!resize || resize.pointerId !== event.pointerId) return
    tableResizeRef.current = null
    event.currentTarget.style.cursor = ''
    syncRichContent()
  }

  function applyAlignment(alignment: BlogAlignment) {
    const editor = richEditorRef.current
    const selectedImage = selectedImageRef.current
    const imageBlock = selectedImage?.closest('p,div,figure')
    if (editor && selectedImage && editor.contains(selectedImage) && imageBlock instanceof HTMLElement && editor.contains(imageBlock)) {
      imageBlock.setAttribute('align', alignment)
      selectedImage.style.removeProperty('text-align')
      selectedImage.style.removeProperty('width')
      if (alignment === 'justify') selectedImage.style.width = '100%'
      syncRichContent()
      return
    }
    const command: Record<BlogAlignment, string> = {
      left: 'justifyLeft',
      center: 'justifyCenter',
      right: 'justifyRight',
      justify: 'justifyFull',
    }
    runRichCommand(command[alignment])
  }

  function clearFormatting() {
    restoreRichSelection()
    const editor = richEditorRef.current
    const selectedImage = selectedImageRef.current
    const imageBlock = selectedImage?.closest('p,div,figure')
    if (editor && selectedImage && editor.contains(selectedImage) && imageBlock instanceof HTMLElement && editor.contains(imageBlock)) {
      imageBlock.removeAttribute('align')
      imageBlock.style.removeProperty('text-align')
      selectedImage.style.removeProperty('text-align')
      selectedImage.style.removeProperty('width')
      syncRichContent()
      return
    }
    document.execCommand('removeFormat')
    document.execCommand('unlink')
    document.execCommand('formatBlock', false, '<p>')
    document.execCommand('justifyLeft')
    const selection = window.getSelection()
    const selectedNode = selection?.anchorNode instanceof Element
      ? selection.anchorNode
      : selection?.anchorNode?.parentElement
    const block = selectedNode?.closest('p,h1,h2,h3,h4,h5,h6,blockquote')
    if (block instanceof HTMLElement) {
      block.style.removeProperty('text-align')
      block.removeAttribute('align')
    }
    syncRichContent()
  }

  function focusTableCell(cell: HTMLTableCellElement) {
    const selection = window.getSelection()
    const range = document.createRange()
    range.selectNodeContents(cell)
    range.collapse(false)
    selection?.removeAllRanges()
    selection?.addRange(range)
    saveRichSelection()
  }

  function activeTableCell() {
    const selection = window.getSelection()
    const focusNode = selection?.focusNode
    const focusElement = focusNode instanceof Element ? focusNode : focusNode?.parentElement
    const cell = focusElement?.closest('td,th')
    return cell instanceof HTMLTableCellElement && richEditorRef.current?.contains(cell) ? cell : null
  }

  function insertTable() {
    const tableHtml = `<table data-editor-table="true" class="my-4 w-full border-collapse text-sm"><thead><tr><th scope="col" class="border border-slate-300 bg-slate-100 px-3 py-2 text-left">Header 1</th><th scope="col" class="border border-slate-300 bg-slate-100 px-3 py-2 text-left">Header 2</th><th scope="col" class="border border-slate-300 bg-slate-100 px-3 py-2 text-left">Header 3</th></tr></thead><tbody><tr><td class="border border-slate-300 px-3 py-2">Cell</td><td class="border border-slate-300 px-3 py-2">Cell</td><td class="border border-slate-300 px-3 py-2">Cell</td></tr><tr><td class="border border-slate-300 px-3 py-2">Cell</td><td class="border border-slate-300 px-3 py-2">Cell</td><td class="border border-slate-300 px-3 py-2">Cell</td></tr></tbody></table><p><br></p>`
    insertRichHtmlAfterBlock(tableHtml)
    const editor = richEditorRef.current
    const tables = editor?.querySelectorAll<HTMLTableElement>('table[data-editor-table]')
    const table = tables?.item(tables.length - 1)
    const firstCell = table?.rows.item(0)?.cells.item(0)
    if (firstCell) focusTableCell(firstCell)
  }

  function addTableRow() {
    restoreRichSelection()
    const cell = activeTableCell()
    const table = cell?.closest('table')
    if (!cell || !table || !table.tBodies.length) {
      setMessageType('error')
      setMessage('Select a cell in a table before adding a row.')
      return
    }
    const body = table.tBodies[0]
    const currentRow = cell.parentElement as HTMLTableRowElement
    const insertIndex = currentRow.parentElement === table.tHead ? 0 : currentRow.sectionRowIndex + 1
    const row = body.insertRow(insertIndex)
    const columnCount = table.rows[0]?.cells.length ?? 3
    for (let index = 0; index < columnCount; index += 1) {
      const newCell = row.insertCell()
      newCell.innerHTML = '<br>'
      newCell.className = 'border border-slate-300 px-3 py-2'
    }
    focusTableCell(row.cells[0])
    syncRichContent()
  }

  function addTableColumn() {
    restoreRichSelection()
    const cell = activeTableCell()
    const table = cell?.closest('table')
    if (!cell || !table) {
      setMessageType('error')
      setMessage('Select a cell in a table before adding a column.')
      return
    }
    const selectedRow = cell.parentElement as HTMLTableRowElement
    const insertIndex = cell.cellIndex + 1
    let selectedNewCell: HTMLTableCellElement | null = null
    Array.from(table.rows).forEach((row) => {
      const isHeader = row.parentElement === table.tHead
      const newCell = document.createElement(isHeader ? 'th' : 'td')
      newCell.innerHTML = '<br>'
      newCell.className = isHeader
        ? 'border border-slate-300 bg-slate-100 px-3 py-2 text-left'
        : 'border border-slate-300 px-3 py-2'
      if (isHeader) newCell.scope = 'col'
      row.insertBefore(newCell, row.cells.item(insertIndex))
      if (row === selectedRow) selectedNewCell = newCell
    })
    const colgroup = table.querySelector('colgroup')
    if (colgroup) {
      const currentColumns = Array.from(colgroup.children)
      const neighboringColumn = currentColumns[Math.max(0, insertIndex - 1)]
      const width = Number.parseFloat((neighboringColumn as HTMLElement | undefined)?.style.width ?? '') || 160
      const newColumn = document.createElement('col')
      newColumn.style.width = `${width}px`
      colgroup.insertBefore(newColumn, currentColumns[insertIndex] ?? null)
      table.style.width = `${currentColumns.reduce((total, column) => total + (Number.parseFloat((column as HTMLElement).style.width) || 0), width)}px`
    }
    if (selectedNewCell) focusTableCell(selectedNewCell)
    syncRichContent()
  }

  function deleteTableRow() {
    restoreRichSelection()
    const cell = activeTableCell()
    const table = cell?.closest('table')
    if (!cell || !table) {
      setMessageType('error')
      setMessage('Select a cell in a table before removing a row.')
      return
    }
    if (table.rows.length <= 1) {
      setMessageType('error')
      setMessage('A table must have at least one row.')
      return
    }
    const rows = Array.from(table.rows)
    const currentRow = cell.parentElement as HTMLTableRowElement
    const rowIndex = rows.indexOf(currentRow)
    let nextRow = rows[rowIndex + 1] ?? rows[rowIndex - 1]
    if (currentRow.parentElement === table.tHead) {
      const promotedRow = table.tBodies[0]?.rows.item(0)
      currentRow.remove()
      if (promotedRow && table.tHead) {
        table.tHead.append(promotedRow)
        Array.from(promotedRow.cells).forEach((oldCell) => {
          const headerCell = document.createElement('th')
          headerCell.innerHTML = oldCell.innerHTML
          headerCell.scope = 'col'
          headerCell.className = 'border border-slate-300 bg-slate-100 px-3 py-2 text-left'
          oldCell.replaceWith(headerCell)
        })
        nextRow = promotedRow
      }
    } else {
      currentRow.remove()
    }
    if (nextRow?.cells[0]) focusTableCell(nextRow.cells[0])
    syncRichContent()
  }

  function deleteTableColumn() {
    restoreRichSelection()
    const cell = activeTableCell()
    const table = cell?.closest('table')
    if (!cell || !table) {
      setMessageType('error')
      setMessage('Select a cell in a table before removing a column.')
      return
    }
    if (Array.from(table.rows).some((row) => row.cells.length <= 1)) {
      setMessageType('error')
      setMessage('A table must have at least one column.')
      return
    }
    const selectedRow = cell.parentElement as HTMLTableRowElement
    const columnIndex = cell.cellIndex
    Array.from(table.rows).forEach((row) => row.deleteCell(columnIndex))
    const colgroup = table.querySelector('colgroup')
    const removedColumn = colgroup?.children.item(columnIndex) as HTMLElement | null
    const removedWidth = Number.parseFloat(removedColumn?.style.width ?? '') || 0
    removedColumn?.remove()
    if (colgroup && removedWidth) {
      table.style.width = `${Math.max(48, (Number.parseFloat(table.style.width) || removedWidth) - removedWidth)}px`
    }
    const nextCell = selectedRow.cells.item(Math.min(columnIndex, selectedRow.cells.length - 1))
    if (nextCell) focusTableCell(nextCell)
    syncRichContent()
  }

  function promptBlockHtml(block: PromptBlockDraft) {
    const input = (field: keyof PromptBlockDraft, placeholder: string) =>
      `      <input data-prompt-field="${field}" aria-label="Prompt block ${field}" value="${escapeHtml(block[field])}" placeholder="${placeholder}" class="h-9 w-full rounded-md border border-slate-300 px-3 text-xs">`

    return `<div data-prompt-item contenteditable="false" class="my-1 whitespace-normal rounded-md border border-slate-200 bg-white p-2">
      <div class="flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50 p-2">
        <span class="shrink-0 text-[10px] font-bold tracking-wide text-indigo-700">PROMPT</span>
        <input data-prompt-field="title" aria-label="Prompt block title" value="${escapeHtml(block.title)}" placeholder="Prompt title (optional)" class="h-8 min-w-0 flex-1 rounded-full border border-slate-300 bg-white px-3 text-xs text-slate-700 placeholder:text-slate-400 focus:border-indigo-400 focus:outline-none">
        <button type="button" data-remove-prompt class="shrink-0 px-2 text-[11px] font-medium text-rose-700">Delete</button>
      </div>
      <div class="mt-1 overflow-hidden rounded-lg bg-[#202629]">
        <textarea data-prompt-field="prompt" aria-label="Prompt block copy-ready prompt" required rows="4" placeholder="Write the copy-ready prompt here..." class="block w-full resize-y border-0 bg-transparent px-4 py-3 font-mono text-xs leading-6 text-slate-100 placeholder:text-slate-400 focus:outline-none">${escapeHtml(block.prompt)}</textarea>
      </div>
      <details class="mt-1">
        <summary class="cursor-pointer text-[11px] font-medium text-slate-500">Optional prompt details</summary>
        <div class="mt-2 grid gap-3 sm:grid-cols-2">
          ${input('description', 'Description')}
          ${input('image', 'Example image URL')}
          ${input('alt', 'Image alt text')}
          ${input('bestFor', 'Best for')}
          ${input('customization', 'Customization tip')}
        </div>
      </details>
    </div><p data-editor-spacer contenteditable="true" class="my-0 min-h-4 py-0 leading-4"><br></p>`
  }

  function addPromptBlock(block = emptyPromptBlock()) {
    if (richText) {
      insertRichHtmlAfterBlock(promptBlockHtml(block))
      return
    }
    updatePromptBlocks((blocks) => [...blocks, block])
  }

  function insertBlock(block: string) {
    const textarea = textareaRef.current
    const start = textarea?.selectionStart ?? content.length
    const end = textarea?.selectionEnd ?? content.length
    const before = content.slice(0, start)
    const after = content.slice(end)
    const insertion = `${before && !before.endsWith('\n') ? '\n\n' : ''}${block}\n\n`
    updateContent(`${before}${insertion}${after}`)
    requestAnimationFrame(() => {
      textarea?.focus()
      const cursor = before.length + insertion.length
      textarea?.setSelectionRange(cursor, cursor)
    })
  }

  function wrapSelection(prefix: string, suffix = prefix) {
    const textarea = textareaRef.current
    const start = textarea?.selectionStart ?? content.length
    const end = textarea?.selectionEnd ?? content.length
    const selected = content.slice(start, end)
    const replacement = `${prefix}${selected || 'text'}${suffix}`
    updateContent(`${content.slice(0, start)}${replacement}${content.slice(end)}`)
    requestAnimationFrame(() => {
      textarea?.focus()
      textarea?.setSelectionRange(start + prefix.length, start + prefix.length + (selected || 'text').length)
    })
  }

  function formatInline(command: string, prefix: string, suffix = prefix) {
    if (richText) {
      runRichCommand(command)
      return
    }
    wrapSelection(prefix, suffix)
  }

  function insertInlineCode() {
    if (!richText) {
      wrapSelection('`')
      return
    }
    restoreRichSelection()
    const selection = window.getSelection()
    const selected = selection?.toString() || 'code'
    insertRichHtml(`<code>${escapeHtml(selected)}</code>`)
  }

  function insertFaqBlock() {
    if (richText) {
      insertRichHtmlAfterBlock('<h2>Frequently Asked Questions</h2><p>Q: Your question here?</p><p>A: Add a helpful answer here.</p><p data-editor-spacer contenteditable="true" class="my-0 min-h-6 py-1 leading-5"><br></p>')
      return
    }
    insertBlock('## Frequently Asked Questions\n\nQ: Your question here?\nA: Add a helpful answer here.')
  }

  function applyTextStyle(value: string) {
    const styles: Record<string, string> = {
      paragraph: '<p>',
      h1: '<h1>',
      h2: '<h2>',
      h3: '<h3>',
      h4: '<h4>',
      h5: '<h5>',
      h6: '<h6>',
    }
    if (richText) {
      setTextStyle(value)
      runRichCommand('formatBlock', styles[value] ?? '<p>')
      return
    }
    const heading = value.match(/^h([1-6])$/)
    if (heading) prefixSelectedLines(`${'#'.repeat(Number(heading[1]))} `)
    else prefixSelectedLines('')
  }

  function prefixSelectedLines(prefix: string, ordered = false) {
    if (richText) {
      if (/^#{1,6} $/.test(prefix)) runRichCommand('formatBlock', `<h${prefix.trim().length}>`)
      else if (prefix === '> ') runRichCommand('formatBlock', '<blockquote>')
      else if (prefix === '- ') runRichCommand('insertUnorderedList')
      else if (ordered) runRichCommand('insertOrderedList')
      else runRichCommand('formatBlock', '<p>')
      return
    }
    const textarea = textareaRef.current
    const start = textarea?.selectionStart ?? content.length
    const end = textarea?.selectionEnd ?? content.length
    const lineStart = content.lastIndexOf('\n', Math.max(0, start - 1)) + 1
    const nextNewline = content.indexOf('\n', end)
    const lineEnd = nextNewline === -1 ? content.length : nextNewline
    const lines = content.slice(lineStart, lineEnd).split('\n')
    const replacement = lines.map((line, index) => {
      if (!prefix && !ordered) return line.replace(/^#{1,6}\s+/, '')
      return `${ordered ? `${index + 1}. ` : prefix}${line}`
    }).join('\n')
    updateContent(`${content.slice(0, lineStart)}${replacement}${content.slice(lineEnd)}`)
    requestAnimationFrame(() => {
      textarea?.focus()
      textarea?.setSelectionRange(lineStart, lineStart + replacement.length)
    })
  }

  function addLink() {
    const url = window.prompt('Enter the link URL')
    if (!url) return
    if (richText) {
      runRichCommand('createLink', url)
      return
    }
    const textarea = textareaRef.current
    const start = textarea?.selectionStart ?? content.length
    const end = textarea?.selectionEnd ?? content.length
    const selected = content.slice(start, end) || 'link text'
    const link = `[${selected}](${url})`
    updateContent(`${content.slice(0, start)}${link}${content.slice(end)}`)
    requestAnimationFrame(() => {
      textarea?.focus()
      textarea?.setSelectionRange(start + link.length, start + link.length)
    })
  }

  const toolButtonClass = 'inline-flex h-8 min-w-8 items-center justify-center rounded px-2 text-slate-600 hover:bg-slate-200 hover:text-slate-900'

  function handleToolbarMouseDown(event: ReactMouseEvent<HTMLDivElement>) {
    if (richText && event.target instanceof Element && event.target.closest('button')) {
      saveRichSelection()
      event.preventDefault()
    }
  }

  function handleRichInput(_event: ReactFormEvent<HTMLDivElement>) {
    syncRichContent()
  }

  function handleRichClick(event: ReactMouseEvent<HTMLDivElement>) {
    if (!(event.target instanceof Element)) return
    const image = event.target.closest('img')
    selectedImageRef.current = image instanceof HTMLImageElement && richEditorRef.current?.contains(image) ? image : null
    const removeButton = event.target.closest('[data-remove-prompt]')
    if (!removeButton) return
    removeButton.closest('[data-prompt-item]')?.remove()
    syncRichContent()
  }

  function insertMediaImage(asset: MediaAsset) {
    const alt = asset.alt_text || asset.title || 'Article image'
    insertRichHtmlAfterBlock(`<p><img src="${escapeHtml(asset.url)}" alt="${escapeHtml(alt)}" class="my-3 max-h-[34rem] max-w-full rounded-xl object-contain"></p><p data-editor-spacer contenteditable="true" class="my-0 min-h-4 py-0 leading-4"><br></p>`)
  }

  return (
    <div>
      <div className="overflow-hidden rounded-lg border border-slate-200">
        <div onMouseDown={handleToolbarMouseDown} className="flex flex-wrap items-center gap-1 border-b border-slate-200 bg-slate-50 p-2">
          <select
            aria-label="Text style"
            value={textStyle}
            onChange={(event) => {
              applyTextStyle(event.target.value)
            }}
            className="mr-1 h-8 rounded border border-slate-200 bg-white px-2 text-xs text-slate-700"
          >
            <option value="paragraph">Paragraph</option>
            <option value="h1">Heading 1</option>
            <option value="h2">Heading 2</option>
            <option value="h3">Heading 3</option>
            <option value="h4">Heading 4</option>
            <option value="h5">Heading 5</option>
            <option value="h6">Heading 6</option>
          </select>
          <span className="mx-1 h-5 border-l border-slate-200" />
          <button type="button" title="Bold" aria-label="Bold" onClick={() => formatInline('bold', '**')} className={toolButtonClass}><Bold size={15} /></button>
          <button type="button" title="Italic" aria-label="Italic" onClick={() => formatInline('italic', '*')} className={toolButtonClass}><Italic size={15} /></button>
          <button type="button" title="Underline" aria-label="Underline" onClick={() => formatInline('underline', '<u>', '</u>')} className={toolButtonClass}><Underline size={15} /></button>
          <button type="button" title="Strikethrough" aria-label="Strikethrough" onClick={() => formatInline('strikeThrough', '~~')} className={toolButtonClass}><Strikethrough size={15} /></button>
          <button type="button" title="Inline code" aria-label="Inline code" onClick={insertInlineCode} className={toolButtonClass}><Code2 size={15} /></button>
          <span className="mx-1 h-5 border-l border-slate-200" />
          <button type="button" title="Heading 1" aria-label="Heading 1" onClick={() => applyTextStyle('h1')} className={toolButtonClass}><Heading1 size={15} /></button>
          <button type="button" title="Heading 2" aria-label="Heading 2" onClick={() => applyTextStyle('h2')} className={toolButtonClass}><Heading2 size={15} /></button>
          <button type="button" title="Heading 3" aria-label="Heading 3" onClick={() => applyTextStyle('h3')} className={toolButtonClass}><Heading3 size={15} /></button>
          <button type="button" title="Insert link" aria-label="Insert link" onClick={addLink} className={toolButtonClass}><Link2 size={15} /></button>
          <span className="mx-1 h-5 border-l border-slate-200" />
          <button type="button" title="Bulleted list" aria-label="Bulleted list" onClick={() => prefixSelectedLines('- ')} className={toolButtonClass}><List size={15} /></button>
          <button type="button" title="Numbered list" aria-label="Numbered list" onClick={() => prefixSelectedLines('', true)} className={toolButtonClass}><ListOrdered size={15} /></button>
          <button type="button" title="Quote" aria-label="Quote" onClick={() => prefixSelectedLines('> ')} className={toolButtonClass}><Quote size={15} /></button>
          {richText ? (
            <>
              <span className="mx-1 h-5 border-l border-slate-200" />
              <button type="button" title="Align left" aria-label="Align left" onClick={() => applyAlignment('left')} className={toolButtonClass}><TextAlignStart size={15} /></button>
              <button type="button" title="Align center" aria-label="Align center" onClick={() => applyAlignment('center')} className={toolButtonClass}><TextAlignCenter size={15} /></button>
              <button type="button" title="Align right" aria-label="Align right" onClick={() => applyAlignment('right')} className={toolButtonClass}><TextAlignEnd size={15} /></button>
              <button type="button" title="Justify" aria-label="Justify" onClick={() => applyAlignment('justify')} className={toolButtonClass}><TextAlignJustify size={15} /></button>
              <span className="mx-1 h-5 border-l border-slate-200" />
              <button type="button" title="Insert 3 × 3 table" aria-label="Insert 3 by 3 table" onClick={insertTable} className={toolButtonClass}><Table size={15} /></button>
              <button type="button" title="Add table row" aria-label="Add table row" onClick={addTableRow} className={toolButtonClass}><Rows3 size={15} /></button>
              <button type="button" title="Add table column" aria-label="Add table column" onClick={addTableColumn} className={toolButtonClass}><Columns3 size={15} /></button>
              <button type="button" title="Remove table row" aria-label="Remove table row" onClick={deleteTableRow} className={toolButtonClass}>
                <span className="relative inline-flex"><Rows3 size={15} /><Minus size={9} className="absolute -bottom-1 -right-1 rounded-full bg-slate-50" /></span>
              </button>
              <button type="button" title="Remove table column" aria-label="Remove table column" onClick={deleteTableColumn} className={toolButtonClass}>
                <span className="relative inline-flex"><Columns3 size={15} /><Minus size={9} className="absolute -bottom-1 -right-1 rounded-full bg-slate-50" /></span>
              </button>
              <MediaLibraryPicker
                onSelect={(assets) => { if (assets[0]) insertMediaImage(assets[0]) }}
                accept="image/jpeg,image/png,image/webp"
                allowedTypes={['image/jpeg', 'image/png', 'image/webp']}
                maxFileSizeBytes={4 * 1024 * 1024}
                triggerLabel="Insert image from media library"
                triggerClassName={toolButtonClass}
              >
                <Image size={15} aria-hidden="true" />
              </MediaLibraryPicker>
              <button type="button" title="Clear formatting" aria-label="Clear formatting" onClick={clearFormatting} className={toolButtonClass}><RemoveFormatting size={15} /></button>
            </>
          ) : null}
          <span className="mx-1 h-5 border-l border-slate-200" />
          <button type="button" title="Insert FAQ block" aria-label="Insert FAQ block" onClick={insertFaqBlock} className="inline-flex h-8 items-center rounded px-2 text-xs font-semibold text-slate-600 hover:bg-slate-200">FAQ</button>
          <button type="button" title="Add prompt item" aria-label="Add prompt item" onClick={() => addPromptBlock()} className="inline-flex h-8 items-center gap-1.5 rounded px-2 text-xs font-medium text-indigo-700 hover:bg-indigo-50">
            <ListPlus size={14} aria-hidden="true" /> Prompt block
          </button>
        </div>
        <input type="hidden" name="content" value={serializeContent(content, richText ? [] : promptBlocks)} readOnly />
        {!richText ? promptBlocks.map((block, index) => (
          <section key={index} className="my-1 rounded-md border border-slate-200 bg-white p-2">
            <div className="flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50 p-2">
              <span className="shrink-0 text-[10px] font-bold tracking-wide text-indigo-700">PROMPT</span>
              <input
                aria-label={`Prompt block ${index + 1} title`}
                value={block.title}
                onChange={(event) => updatePromptBlocks((blocks) => blocks.map((item, itemIndex) => itemIndex === index ? { ...item, title: event.target.value } : item))}
                placeholder="Prompt title (optional)"
                className="h-8 min-w-0 flex-1 rounded-full border border-slate-300 bg-white px-3 text-xs text-slate-700 placeholder:text-slate-400 focus:border-indigo-400 focus:outline-none"
              />
              <button type="button" onClick={() => updatePromptBlocks((blocks) => blocks.filter((_, itemIndex) => itemIndex !== index))} className="shrink-0 px-2 text-[11px] font-medium text-rose-700 hover:underline">Delete</button>
            </div>
            <div className="mt-1 overflow-hidden rounded-lg bg-[#202629] focus-within:ring-2 focus-within:ring-indigo-400">
              <textarea
                aria-label={`Prompt block ${index + 1} copy-ready prompt`}
                value={block.prompt}
                onChange={(event) => updatePromptBlocks((blocks) => blocks.map((item, itemIndex) => itemIndex === index ? { ...item, prompt: event.target.value } : item))}
                required
                rows={4}
                placeholder="Write the copy-ready prompt here..."
                className="block w-full resize-y border-0 bg-transparent px-4 py-3 font-mono text-xs leading-6 text-slate-100 placeholder:text-slate-400 focus:outline-none"
              />
            </div>
            <details className="mt-1">
              <summary className="cursor-pointer text-[11px] font-medium text-slate-500 hover:text-slate-800">Optional prompt details</summary>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <input aria-label={`Prompt block ${index + 1} description`} value={block.description} onChange={(event) => updatePromptBlocks((blocks) => blocks.map((item, itemIndex) => itemIndex === index ? { ...item, description: event.target.value } : item))} placeholder="Description" className="h-9 rounded-md border border-slate-300 px-3 text-xs" />
                <input aria-label={`Prompt block ${index + 1} image URL`} value={block.image} onChange={(event) => updatePromptBlocks((blocks) => blocks.map((item, itemIndex) => itemIndex === index ? { ...item, image: event.target.value } : item))} placeholder="Example image URL" className="h-9 rounded-md border border-slate-300 px-3 text-xs" />
                <input aria-label={`Prompt block ${index + 1} image alt text`} value={block.alt} onChange={(event) => updatePromptBlocks((blocks) => blocks.map((item, itemIndex) => itemIndex === index ? { ...item, alt: event.target.value } : item))} placeholder="Image alt text" className="h-9 rounded-md border border-slate-300 px-3 text-xs" />
                <input aria-label={`Prompt block ${index + 1} best for`} value={block.bestFor} onChange={(event) => updatePromptBlocks((blocks) => blocks.map((item, itemIndex) => itemIndex === index ? { ...item, bestFor: event.target.value } : item))} placeholder="Best for" className="h-9 rounded-md border border-slate-300 px-3 text-xs" />
                <input aria-label={`Prompt block ${index + 1} customization tip`} value={block.customization} onChange={(event) => updatePromptBlocks((blocks) => blocks.map((item, itemIndex) => itemIndex === index ? { ...item, customization: event.target.value } : item))} placeholder="Customization tip" className="h-9 rounded-md border border-slate-300 px-3 text-xs sm:col-span-2" />
              </div>
            </details>
          </section>
        )) : null}
        {richText ? (
          <div
            ref={richEditorRef}
            id="blog-content"
            role="textbox"
            aria-label="Article content"
            aria-multiline="true"
            contentEditable
            suppressContentEditableWarning
            data-placeholder="Write your blog post content here..."
            onPointerDown={handleTablePointerDown}
            onPointerMove={handleTablePointerMove}
            onPointerUp={handleTablePointerEnd}
            onPointerCancel={handleTablePointerEnd}
            onInput={handleRichInput}
            onKeyUp={saveRichSelection}
            onMouseUp={saveRichSelection}
            onClick={handleRichClick}
            onBlur={syncRichContent}
            className="min-h-[360px] overflow-x-auto whitespace-pre-wrap px-4 py-4 text-sm leading-7 text-slate-800 outline-none empty:before:content-[attr(data-placeholder)] empty:before:italic empty:before:text-slate-400 [&_h1]:my-4 [&_h1]:text-2xl [&_h1]:font-bold [&_h2]:my-4 [&_h2]:text-xl [&_h2]:font-semibold [&_h3]:my-3 [&_h3]:text-lg [&_h3]:font-semibold [&_h4]:my-3 [&_h4]:text-base [&_h4]:font-semibold [&_h5]:my-2 [&_h5]:text-sm [&_h5]:font-semibold [&_h6]:my-2 [&_h6]:text-xs [&_h6]:font-semibold [&_blockquote]:my-3 [&_blockquote]:border-l-4 [&_blockquote]:border-indigo-300 [&_blockquote]:pl-4 [&_blockquote]:text-slate-600 [&_ul]:my-3 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:my-3 [&_ol]:list-decimal [&_ol]:pl-6 [&_pre]:my-3 [&_pre]:whitespace-pre-wrap [&_pre]:rounded-lg [&_pre]:bg-[#202629] [&_pre]:p-4 [&_pre]:font-mono [&_pre]:text-xs [&_pre]:text-white [&_code]:rounded [&_code]:bg-slate-100 [&_code]:px-1 [&_code]:font-mono [&_code]:text-xs [&_table]:my-4 [&_table]:w-full [&_table]:border-collapse [&_th]:border [&_th]:border-slate-300 [&_th]:bg-slate-100 [&_th]:px-3 [&_th]:py-2 [&_th]:text-left [&_td]:border [&_td]:border-slate-300 [&_td]:px-3 [&_td]:py-2 [&_img]:my-3 [&_img]:max-h-[34rem] [&_img]:max-w-full [&_img]:rounded-xl [&_img]:object-contain"
          />
        ) : (
          <textarea
            ref={textareaRef}
            id="blog-content"
            aria-label="Article content"
            required={promptBlocks.length === 0}
            rows={18}
            value={content}
            onChange={(event) => updateContent(event.target.value)}
            placeholder="Write your blog post content here..."
            className="w-full resize-y border-0 px-4 py-4 font-sans text-sm leading-7 text-slate-800 placeholder:italic placeholder:text-slate-400 focus:outline-none focus:ring-0"
          />
        )}
      </div>
      {message ? <p role={messageType === 'success' ? 'status' : 'alert'} className={`mb-2 text-xs ${messageType === 'success' ? 'text-green-700' : 'text-red-700'}`}>{message}</p> : null}
      <p className="mt-2 text-[11px] leading-5 text-slate-500">
        Use the toolbar to format, align, add images or tables, and clear formatting. Drag any table cell border to resize a row or column. After a prompt block, continue writing in the white paragraph below it.
      </p>
    </div>
  )
}
