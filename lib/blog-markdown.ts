export type FaqEntry = { question: string; answer: string }

export type BlogAlignment = 'left' | 'center' | 'right' | 'justify'

type BlogBlockContent =
  | { type: 'paragraph'; text: string }
  | { type: 'heading'; level: 1 | 2 | 3 | 4 | 5 | 6; text: string }
  | { type: 'list'; ordered: boolean; items: string[] }
  | { type: 'quote'; text: string }
  | { type: 'code'; title: string; text: string; prompt: boolean }
  | { type: 'image'; src: string; alt: string }
  | { type: 'table'; headers: string[]; rows: string[][]; columnWidths?: number[]; rowHeights?: number[] }
  | { type: 'prompt-item'; title: string; description: string; image: string; alt: string; bestFor: string; customization: string; prompt: string }
  | { type: 'faq'; items: FaqEntry[] }

export type BlogBlock = BlogBlockContent & { align?: BlogAlignment }

function parseTableRow(line: string) {
  const cells: string[] = []
  let cell = ''
  const source = line.trim().replace(/^\|/, '').replace(/\|$/, '')
  for (let index = 0; index < source.length; index += 1) {
    const character = source[index]
    if (character === '\\' && ['|', '\\'].includes(source[index + 1] ?? '')) {
      cell += source[index + 1]
      index += 1
    } else if (character === '|') {
      cells.push(cell.trim())
      cell = ''
    } else {
      cell += character
    }
  }
  cells.push(cell.trim())
  return cells
}

function isTableDivider(line: string) {
  const cells = parseTableRow(line)
  return cells.length > 1 && cells.every((cell) => /^:?-{3,}:?$/.test(cell))
}

function parseTableAt(lines: string[], startIndex: number, columnWidths?: number[], rowHeights?: number[]) {
  if (!lines[startIndex]?.includes('|') || !lines[startIndex + 1] || !isTableDivider(lines[startIndex + 1].trim())) return null
  const headers = parseTableRow(lines[startIndex].trim())
  const rows: string[][] = []
  let endIndex = startIndex + 2
  while (endIndex < lines.length && lines[endIndex].trim().includes('|')) {
    rows.push(parseTableRow(lines[endIndex]))
    endIndex += 1
  }
  return {
    block: {
      type: 'table' as const,
      headers,
      rows,
      ...(columnWidths?.length ? { columnWidths } : {}),
      ...(rowHeights?.some((height) => height > 0) ? { rowHeights } : {}),
    },
    endIndex: endIndex - 1,
  }
}

function parseFaqLines(lines: string[]) {
  const entries: FaqEntry[] = []
  let question = ''
  let answer = ''
  const flush = () => {
    if (question && answer) entries.push({ question, answer })
    question = ''
    answer = ''
  }
  for (const rawLine of lines) {
    const line = rawLine.trim()
    if (/^Q:\s*/i.test(line)) {
      flush()
      question = line.replace(/^Q:\s*/i, '')
    } else if (/^A:\s*/i.test(line)) {
      answer = line.replace(/^A:\s*/i, '')
    } else if (answer && line) {
      answer += ` ${line}`
    }
  }
  flush()
  return entries
}

export function parseBlogMarkdown(markdown: string): BlogBlock[] {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n')
  const blocks: BlogBlock[] = []
  let paragraph: string[] = []
  let list: string[] = []
  let listOrdered = false
  let faqLines: string[] = []
  let inFaq = false
  let faqHeading = ''

  const flushParagraph = () => {
    const text = paragraph.join(' ').trim()
    if (text) blocks.push({ type: 'paragraph', text })
    paragraph = []
  }
  const flushList = () => {
    if (list.length) blocks.push({ type: 'list', ordered: listOrdered, items: list })
    list = []
  }
  const flushFaq = () => {
    const items = parseFaqLines(faqLines)
    if (items.length) blocks.push({ type: 'faq', items })
    else if (faqHeading) blocks.push({ type: 'heading', level: 2, text: faqHeading })
    faqLines = []
    faqHeading = ''
  }

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index]
    const trimmed = line.trim()
    const alignment = trimmed.match(/^:::align\s+(left|center|right|justify)$/i)
    if (alignment) {
      flushParagraph()
      flushList()
      const alignedLines: string[] = []
      index += 1
      while (index < lines.length && lines[index].trim() !== ':::') {
        alignedLines.push(lines[index])
        index += 1
      }
      const alignedBlocks = parseBlogMarkdown(alignedLines.join('\n'))
      blocks.push(...alignedBlocks.map((block) => ({ ...block, align: alignment[1].toLowerCase() as BlogAlignment })))
      continue
    }
    if (trimmed.startsWith('```')) {
      flushParagraph()
      flushList()
      const marker = trimmed.slice(3).trim()
      const codeLines: string[] = []
      index += 1
      while (index < lines.length && !lines[index].trim().startsWith('```')) {
        codeLines.push(lines[index])
        index += 1
      }
      const prompt = marker.toLowerCase().startsWith('prompt')
      blocks.push({
        type: 'code',
        title: prompt ? marker.slice(6).trim() : marker,
        text: codeLines.join('\n').trim(),
        prompt,
      })
      continue
    }
    const tableSize = trimmed.match(/^:::table-size(?:\s+columns=([0-9,]+))?(?:\s+rows=([0-9,]+))?$/)
    if (tableSize) {
      flushParagraph()
      flushList()
      const columnWidths = tableSize[1]?.split(',').map(Number).filter((width) => Number.isFinite(width) && width > 0)
      const rowHeights = tableSize[2]?.split(',').map(Number).filter((height) => Number.isFinite(height) && height >= 0)
      const table = parseTableAt(lines, index + 1, columnWidths, rowHeights)
      if (table) {
        blocks.push(table.block)
        index = table.endIndex
        continue
      }
    }
    if (trimmed === ':::prompt-item') {
      flushParagraph()
      flushList()
      const fields: Record<string, string> = {}
      const promptLines: string[] = []
      let readingPrompt = false
      index += 1
      while (index < lines.length && lines[index].trim() !== ':::') {
        const blockLine = lines[index]
        if (readingPrompt) {
          promptLines.push(blockLine)
        } else if (blockLine.trim() === 'prompt:') {
          readingPrompt = true
        } else {
          const field = blockLine.match(/^([a-z-]+):\s*(.*)$/i)
          if (field) fields[field[1].toLowerCase()] = field[2].trim()
        }
        index += 1
      }
      blocks.push({
        type: 'prompt-item',
        title: fields.title ?? 'Copy-paste prompt',
        description: fields.description ?? '',
        image: fields.image ?? '',
        alt: fields.alt ?? fields.title ?? 'AI-generated example image',
        bestFor: fields['best-for'] ?? '',
        customization: fields.customization ?? '',
        prompt: promptLines.join('\n').trim(),
      })
      continue
    }
    if (/^##\s+frequently asked questions/i.test(trimmed)) {
      flushParagraph()
      flushList()
      if (inFaq) flushFaq()
      inFaq = true
      faqHeading = trimmed.replace(/^##\s+/, '')
      continue
    }
    if (inFaq && !trimmed) continue
    if (inFaq && (/^Q:\s*/i.test(trimmed) || /^A:\s*/i.test(trimmed) || (faqLines.length && trimmed))) {
      faqLines.push(trimmed)
      continue
    }
    if (inFaq) {
      flushFaq()
      inFaq = false
    }
    if (!trimmed) {
      flushParagraph()
      flushList()
      continue
    }
    const table = parseTableAt(lines, index)
    if (table) {
      flushParagraph()
      flushList()
      blocks.push(table.block)
      index = table.endIndex
      continue
    }
    const image = trimmed.match(/^!\[([^\]]*)\]\((.+)\)$/)
    if (image) {
      flushParagraph()
      flushList()
      blocks.push({
        type: 'image',
        alt: image[1].replace(/\\([\]\\])/g, '$1'),
        src: image[2].replace(/\\([()\\])/g, '$1'),
      })
      continue
    }
    const heading = trimmed.match(/^(#{1,6})\s+(.+)$/)
    if (heading) {
      flushParagraph()
      flushList()
      blocks.push({ type: 'heading', level: heading[1].length as 1 | 2 | 3 | 4 | 5 | 6, text: heading[2] })
      continue
    }
    if (trimmed.startsWith('> ')) {
      flushParagraph()
      flushList()
      blocks.push({ type: 'quote', text: trimmed.slice(2) })
      continue
    }
    const unordered = trimmed.match(/^[-*]\s+(.+)$/)
    const ordered = trimmed.match(/^\d+[.)]\s+(.+)$/)
    if (unordered || ordered) {
      flushParagraph()
      const isOrdered = Boolean(ordered)
      if (list.length && listOrdered !== isOrdered) flushList()
      listOrdered = isOrdered
      list.push((unordered ?? ordered)?.[1] ?? '')
      continue
    }
    flushList()
    paragraph.push(trimmed)
  }

  flushParagraph()
  flushList()
  if (inFaq) flushFaq()
  return blocks
}

export function extractFaqs(markdown: string): FaqEntry[] {
  return parseBlogMarkdown(markdown).flatMap((block) => block.type === 'faq' ? block.items : [])
}
