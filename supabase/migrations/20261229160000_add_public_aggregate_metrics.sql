begin;

create or replace function public.get_public_platform_metrics()
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
set row_security = off
as $$
  select jsonb_build_object(
    'professor_count', (select count(*) from public.profiles where role = 'professor'),
    'student_count', (select count(*) from public.profiles where role = 'student'),
    'generation_count', (select count(*) from public.generations where status = 'completed'),
    'recent_generation_count', (select count(*) from public.generations where status = 'completed' and created_at >= now() - interval '30 days'),
    'question_bank_count', (select count(*) from public.question_bank),
    'ready_source_count', (select count(*) from public.professor_documents where status = 'ready'),
    'grounded_generation_percent', coalesce((
      select round(avg(grounding_percentage)::numeric, 1)
      from public.generations
      where status = 'completed'
    ), 0),
    'average_nep_alignment_estimate', (
      select round(avg(nep_confidence)::numeric, 1)
      from public.generations
      where status = 'completed' and nep_confidence is not null
    )
  );
$$;

revoke all on function public.get_public_platform_metrics() from public;
grant execute on function public.get_public_platform_metrics() to anon, authenticated;

commit;
