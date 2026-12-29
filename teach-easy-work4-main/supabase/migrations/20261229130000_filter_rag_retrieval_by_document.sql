drop function if exists public.match_document_chunks(extensions.vector, integer);

create function public.match_document_chunks(
  query_embedding extensions.vector(1536),
  match_count integer default 8,
  document_ids uuid[] default null
)
returns table (
  id uuid,
  document_id uuid,
  title text,
  chunk_index integer,
  content text,
  source_metadata jsonb,
  similarity real
)
language sql
stable
security invoker
set hnsw.ef_search = 100
set search_path = public, extensions
as $$
  select c.id,
         c.document_id,
         d.title,
         c.chunk_index,
         c.content,
         c.source_metadata,
         (1 - (c.embedding <=> query_embedding))::real as similarity
  from public.document_chunks c
  join public.professor_documents d on d.id = c.document_id
  where c.embedding is not null
    and d.status = 'ready'
    and c.professor_id = auth.uid()
    and d.professor_id = auth.uid()
    and (document_ids is null or c.document_id = any(document_ids))
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role in ('professor', 'admin'))
  order by c.embedding <=> query_embedding
  limit greatest(1, least(coalesce(match_count, 8), 20));
$$;

revoke all on function public.match_document_chunks(extensions.vector, integer, uuid[]) from public, anon;
grant execute on function public.match_document_chunks(extensions.vector, integer, uuid[]) to authenticated;
