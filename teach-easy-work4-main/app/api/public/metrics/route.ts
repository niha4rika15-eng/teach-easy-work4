import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

const metricsSchema = z.object({
  professor_count: z.number().int().nonnegative(),
  student_count: z.number().int().nonnegative(),
  generation_count: z.number().int().nonnegative(),
  recent_generation_count: z.number().int().nonnegative(),
  question_bank_count: z.number().int().nonnegative(),
  ready_source_count: z.number().int().nonnegative(),
  grounded_generation_percent: z.number().min(0).max(100),
  average_nep_alignment_estimate: z.number().min(0).max(100).nullable(),
})

export async function GET() {
  try {
    const supabase = await createClient()
    const { data, error } = await supabase.rpc('get_public_platform_metrics')
    if (error) {
      console.error('Public metrics RPC failed:', error.message)
      return Response.json({ error: 'Platform metrics are temporarily unavailable.' }, { status: 503 })
    }
    const parsed = metricsSchema.safeParse(data)
    if (!parsed.success) {
      console.error('Public metrics RPC returned an invalid shape:', parsed.error.issues)
      return Response.json({ error: 'Platform metrics are temporarily unavailable.' }, { status: 503 })
    }
    return Response.json(parsed.data, {
      headers: { 'Cache-Control': 'public, max-age=300, stale-while-revalidate=600' },
    })
  } catch (error) {
    console.error('Public metrics request failed:', error)
    return Response.json({ error: 'Platform metrics are temporarily unavailable.' }, { status: 503 })
  }
}
