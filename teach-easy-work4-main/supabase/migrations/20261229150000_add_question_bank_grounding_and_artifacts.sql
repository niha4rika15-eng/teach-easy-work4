begin;

alter table public.generations
  add column if not exists grounding_status text not null default 'external',
  add column if not exists grounding_percentage integer not null default 0,
  add column if not exists grounding_summary jsonb not null default '{"status":"external","percentage":0,"threshold":0.72,"sections":[]}'::jsonb;

alter table public.generations drop constraint if exists generations_grounding_status_check;
alter table public.generations add constraint generations_grounding_status_check
  check (grounding_status in ('sourced', 'partial', 'external'));
alter table public.generations drop constraint if exists generations_grounding_percentage_check;
alter table public.generations add constraint generations_grounding_percentage_check
  check (grounding_percentage between 0 and 100);

create table if not exists public.generated_artifacts (
  id uuid primary key references public.generations(id) on delete cascade,
  professor_id uuid not null references public.profiles(id) on delete cascade,
  module_type text not null,
  form_inputs_json jsonb not null default '{}'::jsonb,
  output_json jsonb not null default '{}'::jsonb,
  source_references jsonb not null default '[]'::jsonb,
  grounding_status text not null default 'external' check (grounding_status in ('sourced', 'partial', 'external')),
  grounding_percentage integer not null default 0 check (grounding_percentage between 0 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.generated_artifacts enable row level security;
drop policy if exists generated_artifacts_owner_select on public.generated_artifacts;
create policy generated_artifacts_owner_select on public.generated_artifacts
  for select to authenticated using (professor_id = auth.uid());
drop policy if exists generated_artifacts_owner_delete on public.generated_artifacts;
create policy generated_artifacts_owner_delete on public.generated_artifacts
  for delete to authenticated using (professor_id = auth.uid());
revoke all on public.generated_artifacts from public, anon;
grant select, delete on public.generated_artifacts to authenticated;

create or replace function public.sync_generated_artifact()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.generated_artifacts (
    id, professor_id, module_type, form_inputs_json, output_json, source_references,
    grounding_status, grounding_percentage, created_at, updated_at
  )
  values (
    new.id, new.user_id, new.template_type, coalesce(new.input_variables, '{}'::jsonb),
    jsonb_build_object('text', coalesce(new.generated_text, ''), 'language', new.target_language),
    coalesce(new.source_citations, '[]'::jsonb), new.grounding_status,
    new.grounding_percentage, coalesce(new.created_at, now()), now()
  )
  on conflict (id) do update set
    professor_id = excluded.professor_id,
    module_type = excluded.module_type,
    form_inputs_json = excluded.form_inputs_json,
    output_json = excluded.output_json,
    source_references = excluded.source_references,
    grounding_status = excluded.grounding_status,
    grounding_percentage = excluded.grounding_percentage,
    updated_at = now();
  return new;
end;
$$;

drop trigger if exists sync_generated_artifact_after_change on public.generations;
create trigger sync_generated_artifact_after_change
  after insert or update of template_type, input_variables, generated_text, source_citations, grounding_status, grounding_percentage, target_language
  on public.generations
  for each row execute function public.sync_generated_artifact();

create table if not exists public.question_bank (
  id uuid primary key default gen_random_uuid(),
  professor_id uuid not null references public.profiles(id) on delete cascade,
  source_generation_id uuid references public.generations(id) on delete set null,
  course_code text not null check (char_length(course_code) between 1 and 80),
  question_text text not null check (char_length(question_text) between 10 and 8000),
  question_type text not null default 'Short Answer',
  unit text not null default '',
  marks numeric not null check (marks > 0 and marks <= 100),
  co_code text not null default '',
  blooms_level text not null check (blooms_level in ('BL1', 'BL2', 'BL3', 'BL4', 'BL5', 'BL6')),
  difficulty text not null check (difficulty in ('Easy', 'Medium', 'Hard')),
  created_at timestamptz not null default now()
);

create unique index if not exists question_bank_no_exact_duplicates
  on public.question_bank (professor_id, lower(course_code), lower(regexp_replace(question_text, '\s+', ' ', 'g')));
create index if not exists question_bank_course_lookup
  on public.question_bank (professor_id, lower(course_code), created_at desc);

alter table public.question_bank enable row level security;
drop policy if exists question_bank_owner_select on public.question_bank;
create policy question_bank_owner_select on public.question_bank
  for select to authenticated using (professor_id = auth.uid());
drop policy if exists question_bank_owner_insert on public.question_bank;
create policy question_bank_owner_insert on public.question_bank
  for insert to authenticated with check (
    professor_id = auth.uid()
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'professor')
  );
drop policy if exists question_bank_owner_update on public.question_bank;
create policy question_bank_owner_update on public.question_bank
  for update to authenticated using (professor_id = auth.uid())
  with check (
    professor_id = auth.uid()
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'professor')
  );
drop policy if exists question_bank_owner_delete on public.question_bank;
create policy question_bank_owner_delete on public.question_bank
  for delete to authenticated using (professor_id = auth.uid());
revoke all on public.question_bank from public, anon;
grant select, insert, update, delete on public.question_bank to authenticated;

drop policy if exists professor_documents_owner_select on public.professor_documents;
create policy professor_documents_owner_select on public.professor_documents
  for select to authenticated using (
    auth.uid() = professor_id
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'professor')
  );
drop policy if exists professor_documents_owner_insert on public.professor_documents;
create policy professor_documents_owner_insert on public.professor_documents
  for insert to authenticated with check (
    auth.uid() = professor_id
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'professor')
  );
drop policy if exists professor_documents_owner_update on public.professor_documents;
create policy professor_documents_owner_update on public.professor_documents
  for update to authenticated using (
    auth.uid() = professor_id
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'professor')
  ) with check (
    auth.uid() = professor_id
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'professor')
  );
drop policy if exists professor_documents_owner_delete on public.professor_documents;
create policy professor_documents_owner_delete on public.professor_documents
  for delete to authenticated using (
    auth.uid() = professor_id
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'professor')
  );

drop policy if exists document_chunks_owner_manage on public.document_chunks;
create policy document_chunks_owner_manage on public.document_chunks
  for all to authenticated
  using (
    auth.uid() = professor_id
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'professor')
  )
  with check (
    auth.uid() = professor_id
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'professor')
    and exists (select 1 from public.professor_documents d where d.id = document_id and d.professor_id = auth.uid())
  );

drop function if exists public.match_document_chunks(extensions.vector, integer, uuid[]);
create function public.match_document_chunks(
  query_embedding extensions.vector(1536),
  match_count integer default 8,
  document_ids uuid[] default null
)
returns table (
  id uuid, document_id uuid, title text, chunk_index integer, content text,
  source_metadata jsonb, similarity real
)
language sql
stable
security invoker
set hnsw.ef_search = 100
set search_path = public, extensions
as $$
  select c.id, c.document_id, d.title, c.chunk_index, c.content, c.source_metadata,
         (1 - (c.embedding <=> query_embedding))::real as similarity
  from public.document_chunks c
  join public.professor_documents d on d.id = c.document_id
  where c.embedding is not null
    and d.status = 'ready'
    and c.professor_id = auth.uid()
    and d.professor_id = auth.uid()
    and (document_ids is null or c.document_id = any(document_ids))
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'professor')
  order by c.embedding <=> query_embedding
  limit greatest(1, least(coalesce(match_count, 8), 20));
$$;
revoke all on function public.match_document_chunks(extensions.vector, integer, uuid[]) from public, anon;
grant execute on function public.match_document_chunks(extensions.vector, integer, uuid[]) to authenticated;

commit;
