import { z } from 'zod'
import { jsonError, requireProfessor } from '@/lib/api-auth'
import { extractImageQueries } from '@/lib/content-segments'
import { createDocx, createPdf, createPptx, stockCaption, toExportImage, type ExportAssets, type ExportImage } from '@/lib/exporters'
import { downloadStockImage, searchStockImages } from '@/lib/stock-images'
import { extractQuestionPaperSection, markdownTableToCsv, markdownTableToXlsx, type QuestionPaperExportSection } from '@/lib/question-paper-output'

export const runtime = 'nodejs'
export const maxDuration = 60

const MAX_DIAGRAM_BYTES = 2 * 1024 * 1024
const MAX_IMAGES = 15

const requestSchema = z.object({
  generation_id: z.string().uuid(),
  format: z.enum(['pdf', 'docx', 'pptx', 'csv', 'xlsx']),
  section: z.enum(['student_paper', 'answer_key', 'matrix']).optional(),
  // PNG data URLs of the Mermaid diagrams rendered in the browser, in document order.
  diagrams: z.array(z.string().max(3_000_000).nullable()).max(30).default([]),
  include_images: z.boolean().default(true),
})

const MIME_TYPES = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  csv: 'text/csv; charset=utf-8',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
} as const

function decodeDiagram(dataUrl: string | null): ExportImage | null {
  const match = dataUrl?.match(/^data:image\/png;base64,([A-Za-z0-9+/=]+)$/)
  if (!match) return null
  const bytes = Buffer.from(match[1], 'base64')
  return bytes.length <= MAX_DIAGRAM_BYTES ? toExportImage(bytes) : null
}

async function loadStockImages(content: string) {
  const images = new Map<string, ExportImage>()
  const found = await searchStockImages(extractImageQueries(content).slice(0, MAX_IMAGES))
  await Promise.all(Array.from(found).map(async ([query, stock]) => {
    const bytes = await downloadStockImage(stock)
    const image = bytes ? toExportImage(bytes, stockCaption(stock)) : null
    if (image) images.set(query, image)
  }))
  return images
}

type StaffSession = Exclude<Awaited<ReturnType<typeof requireProfessor>>, { response: Response }>

async function handleExport(auth: StaffSession, input: z.infer<typeof requestSchema>) {
  try {
    const { data: generation, error: generationError } = await auth.supabase
      .from('generations')
      .select('id, template_type, target_language, generated_text')
      .eq('id', input.generation_id)
      .eq('user_id', auth.user.id)
      .maybeSingle()
    if (generationError) throw new Error(`Could not load generated content: ${generationError.message}`)
    if (!generation?.generated_text) return jsonError('Generated content was not found or is not owned by you.', 404)
    if (generation.generated_text.length > 200_000) return jsonError('Generated content is too large to export.', 413)

    let exportContent = generation.generated_text
    let sectionTitle = ''
    if (input.section) {
      if (generation.template_type !== 'question_paper') return jsonError('Separate section exports are available only for question papers.', 400)
      const selectedSection = extractQuestionPaperSection(exportContent, input.section as QuestionPaperExportSection)
      if (!selectedSection) return jsonError('The requested question-paper section is missing. Regenerate the paper before exporting.', 422)
      exportContent = selectedSection
      sectionTitle = input.section.replace(/_/g, ' ')
    }
    if (input.format === 'csv' || input.format === 'xlsx') {
      if (input.section !== 'matrix') return jsonError('Spreadsheet export is available only for the question-paper matrix.', 400)
      const output = input.format === 'csv'
        ? `\uFEFF${markdownTableToCsv(exportContent)}`
        : await markdownTableToXlsx(exportContent)
      if (!output || (typeof output === 'string' && output === '\uFEFF')) return jsonError('The question-paper matrix did not contain a valid table to export.', 422)
      return new Response(typeof output === 'string' ? output : new Uint8Array(output), {
        headers: {
          'Content-Type': MIME_TYPES[input.format],
          'Content-Disposition': `attachment; filename="teach-easy-${generation.id}-matrix.${input.format}"`,
          'Cache-Control': 'private, no-store',
        },
      })
    }

    const assets: ExportAssets = {
      diagrams: input.diagrams.map(decodeDiagram),
      images: input.include_images ? await loadStockImages(exportContent) : new Map(),
    }
    const title = `${generation.template_type.replace(/_/g, ' ')}${sectionTitle ? ` - ${sectionTitle}` : ''} (${generation.target_language})`
    const output = input.format === 'docx'
      ? await createDocx(title, exportContent, assets)
      : input.format === 'pdf'
        ? await createPdf(title, exportContent, assets)
        : await createPptx(title, exportContent, assets)

    return new Response(new Uint8Array(output), {
      headers: {
        'Content-Type': MIME_TYPES[input.format],
        'Content-Disposition': `attachment; filename="teach-easy-${generation.id}.${input.format}"`,
        'Cache-Control': 'private, no-store',
      },
    })
  } catch (error) {
    console.error('Export failed:', error)
    return jsonError(error instanceof Error ? error.message : 'Unexpected export error.', 500)
  }
}

export async function GET(request: Request) {
  const auth = await requireProfessor('export generated content')
  if ('response' in auth) return auth.response
  const parsed = requestSchema.safeParse(Object.fromEntries(new URL(request.url).searchParams))
  if (!parsed.success) return jsonError('A valid generation_id and export format are required.', 400)
  return handleExport(auth, parsed.data)
}

export async function POST(request: Request) {
  const auth = await requireProfessor('export generated content')
  if ('response' in auth) return auth.response
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return jsonError('Request body must be valid JSON.', 400)
  }
  const parsed = requestSchema.safeParse(body)
  if (!parsed.success) return jsonError(parsed.error.issues[0]?.message ?? 'A valid generation_id and export format are required.', 400)
  return handleExport(auth, parsed.data)
}
