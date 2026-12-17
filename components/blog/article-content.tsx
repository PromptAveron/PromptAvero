'use client'

import { useState } from 'react'
import Image from 'next/image'
import type { ReactNode } from 'react'
import { Check, Copy } from 'lucide-react'
import { copyText } from '@/lib/clipboard'
import { parseBlogMarkdown } from '@/lib/blog-markdown'

const headingTags = {
  1: 'h1',
  2: 'h2',
  3: 'h3',
  4: 'h4',
  5: 'h5',
  6: 'h6',
} as const

function inlineMarkdown(text: string): ReactNode[] {
  const pattern = /(\*\*[^*]+\*\*|__[^_]+__|~~[^~]+~~|`[^`]+`|<u>[\s\S]+?<\/u>|\*[^*\n]+\*|_[^_\n]+_|\[[^\]]+\]\([^)]+\))/g
  const parts: ReactNode[] = []
  let lastIndex = 0

  for (const match of text.matchAll(pattern)) {
    const value = match[0]
    const index = match.index ?? 0
    if (index > lastIndex) parts.push(text.slice(lastIndex, index))

    if (value.startsWith('**') || value.startsWith('__')) {
      parts.push(<strong key={index}>{value.slice(2, -2)}</strong>)
    } else if (value.startsWith('~~')) {
      parts.push(<del key={index}>{value.slice(2, -2)}</del>)
    } else if (value.startsWith('`')) {
      parts.push(<code key={index} className="rounded bg-muted px-1.5 py-0.5 text-[0.9em]">{value.slice(1, -1)}</code>)
    } else if (value.startsWith('<u>')) {
      parts.push(<u key={index}>{value.slice(3, -4)}</u>)
    } else if (value.startsWith('*') || value.startsWith('_')) {
      parts.push(<em key={index}>{value.slice(1, -1)}</em>)
    } else {
      const link = value.match(/^\[([^\]]+)\]\(([^)]+)\)$/)
      const href = link?.[2] ?? ''
      const safeLink = (href.startsWith('/') && !href.startsWith('//')) || href.startsWith('#') || /^https?:\/\//i.test(href) || /^mailto:/i.test(href)
      parts.push(safeLink && link
        ? <a key={index} href={href} className="text-primary underline underline-offset-2">{link[1]}</a>
        : value)
    }

    lastIndex = index + value.length
  }

  if (lastIndex < text.length) parts.push(text.slice(lastIndex))
  return parts
}

function CopyPrompt({ title, text }: { title: string; text: string }) {
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState('')
  async function copy() {
    const success = await copyText(text)
    setCopied(success)
    setError(success ? '' : 'Copy failed. Select and copy the prompt text manually.')
    if (success) window.setTimeout(() => setCopied(false), 1800)
  }
  return (
    <section className="my-7 overflow-hidden rounded-2xl border border-slate-800 bg-[#111827] text-slate-100 shadow-sm">
      <header className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
        <h3 className="text-sm font-semibold">{title || 'Copy-ready prompt'}</h3>
        <button type="button" onClick={copy} className="inline-flex items-center gap-2 rounded-lg border border-white/15 px-3 py-1.5 text-xs font-medium hover:bg-white/10">
          {copied ? <Check size={14} /> : <Copy size={14} />}
          {copied ? 'Copied' : 'Copy prompt'}
        </button>
      </header>
      <pre className="overflow-x-auto whitespace-pre-wrap px-4 py-4 text-sm leading-7"><code>{text}</code></pre>
      {error ? <p role="alert" className="px-4 pb-4 text-xs text-rose-300">{error}</p> : null}
    </section>
  )
}

export function ArticleContent({ content }: { content: string }) {
  const blocks = parseBlogMarkdown(content)
  return (
    <div className="blog-prose">
      {blocks.map((block, index) => {
        const style = block.align ? { textAlign: block.align } : undefined
        if (block.type === 'heading') {
          const Heading = headingTags[block.level]
          return <Heading key={index} id={block.text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')} style={style}>{inlineMarkdown(block.text)}</Heading>
        }
        if (block.type === 'paragraph') return <p key={index} style={style}>{inlineMarkdown(block.text)}</p>
        if (block.type === 'quote') return <blockquote key={index} style={style}>{inlineMarkdown(block.text)}</blockquote>
        if (block.type === 'list') {
          const List = block.ordered ? 'ol' : 'ul'
          return <List key={index} style={style}>{block.items.map((item, itemIndex) => <li key={itemIndex}>{inlineMarkdown(item)}</li>)}</List>
        }
        if (block.type === 'code') return <div key={index} style={style}><CopyPrompt title={block.title} text={block.text} /></div>
        if (block.type === 'image') {
          const safeSource = (block.src.startsWith('/') && !block.src.startsWith('//')) || /^https?:\/\//i.test(block.src)
          return safeSource ? (
            <figure key={index} className="my-7" style={style}>
              <img
                src={block.src}
                alt={block.alt}
                loading="lazy"
                decoding="async"
                className={`${block.align === 'justify' ? 'block w-full' : 'inline-block'} max-h-[34rem] max-w-full rounded-xl object-contain`}
              />
            </figure>
          ) : null
        }
        if (block.type === 'table') {
          const tableWidth = block.columnWidths?.slice(0, block.headers.length).reduce((total, width) => total + width, 0)
          return (
            <div key={index} className="my-7 overflow-x-auto" style={style}>
              <table
                className="w-full border-collapse text-left text-sm"
                style={tableWidth ? { tableLayout: 'fixed', width: `${tableWidth}px` } : undefined}
              >
                {block.columnWidths?.length ? (
                  <colgroup>{block.headers.map((_, cellIndex) => <col key={cellIndex} style={block.columnWidths?.[cellIndex] ? { width: `${block.columnWidths[cellIndex]}px` } : undefined} />)}</colgroup>
                ) : null}
                <thead>
                  <tr style={block.rowHeights?.[0] ? { height: `${block.rowHeights[0]}px` } : undefined}>
                    {block.headers.map((cell, cellIndex) => <th key={cellIndex} scope="col" className="border border-border bg-muted px-3 py-2 font-semibold">{inlineMarkdown(cell)}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {block.rows.map((row, rowIndex) => (
                    <tr key={rowIndex} style={block.rowHeights?.[rowIndex + 1] ? { height: `${block.rowHeights[rowIndex + 1]}px` } : undefined}>
                      {block.headers.map((_, cellIndex) => <td key={cellIndex} className="border border-border px-3 py-2">{inlineMarkdown(row[cellIndex] ?? '')}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        }
        if (block.type === 'prompt-item') {
          return (
            <section key={index} className="my-12" style={style}>
              {block.description ? <p className="mb-5 text-muted-foreground">{block.description}</p> : null}
              {block.image ? (
                <figure className="my-5 overflow-hidden rounded-2xl border border-border bg-card p-2 shadow-sm">
                  <Image
                    src={block.image}
                    alt={block.alt}
                    width={1200}
                    height={800}
                    className="mx-auto max-h-[34rem] w-auto max-w-full rounded-xl object-contain"
                  />
                  <figcaption className="px-2 pb-1 pt-3 text-xs text-muted-foreground">
                    AI-generated example image for demonstration purposes.
                  </figcaption>
                </figure>
              ) : null}
              <h3 className="mb-2 mt-6 text-base font-semibold">Copy-Paste Ready</h3>
              <CopyPrompt title={block.title} text={block.prompt} />
              {block.bestFor ? <p className="mt-4 text-sm leading-7"><strong>Best for:</strong> <span className="text-muted-foreground">{block.bestFor}</span></p> : null}
              {block.customization ? <p className="mt-2 text-sm leading-7"><strong>Customization tip:</strong> <span className="text-muted-foreground">{block.customization}</span></p> : null}
            </section>
          )
        }
        return (
          <section key={index} className="my-8 rounded-2xl border border-border bg-card p-5" style={style}>
            <h2 className="mb-4 text-xl font-semibold">Frequently asked questions</h2>
            <div className="divide-y divide-border">
              {block.items.map((item) => (
                <details key={item.question} className="py-4">
                  <summary className="font-medium">{item.question}</summary>
                  <p className="mb-0 mt-3 text-muted-foreground">{item.answer}</p>
                </details>
              ))}
            </div>
          </section>
        )
      })}
    </div>
  )
}
