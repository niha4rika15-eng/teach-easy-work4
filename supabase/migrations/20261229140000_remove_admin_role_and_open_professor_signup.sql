begin;

alter table public.profiles drop constraint if exists profiles_role_check;
update public.profiles
set role = case
  when lower(btrim(coalesce(role, ''))) in (
    'admin', 'administrator', 'superadmin', 'super_admin',
    'professor', 'teacher', 'faculty', 'instructor', 'educator', 'lecturer'
  ) then 'professor'
  else 'student'
end;

update auth.users
set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) - 'role'
where lower(coalesce(raw_app_meta_data ->> 'role', '')) in ('admin', 'administrator', 'superadmin', 'super_admin');

alter table public.profiles
  add constraint profiles_role_check check (role in ('professor', 'student'));
alter table public.profiles drop column if exists requested_role;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  insert into public.profiles (id, email, full_name, institution, role)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''), split_part(coalesce(new.email, ''), '@', 1)),
    nullif(new.raw_user_meta_data ->> 'institution', ''),
    case when new.raw_user_meta_data ->> 'requested_role' = 'professor' then 'professor' else 'student' end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop function if exists public.admin_set_role(uuid, text);

do $$
declare
  pol record;
begin
  for pol in select policyname from pg_policies where schemaname = 'public' and tablename = 'profiles' loop
    execute format('drop policy if exists %I on public.profiles', pol.policyname);
  end loop;
end $$;

create policy profiles_select_policy on public.profiles
  for select to authenticated using (id = auth.uid());
create policy profiles_update_policy on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists insert_templates on public.prompt_templates;
create policy insert_templates on public.prompt_templates
  for insert to authenticated
  with check (created_by = auth.uid() and exists (
    select 1 from public.profiles p where p.id = auth.uid() and p.role = 'professor'
  ));
drop policy if exists update_templates on public.prompt_templates;
create policy update_templates on public.prompt_templates
  for update to authenticated using (created_by = auth.uid())
  with check (created_by = auth.uid());
drop policy if exists delete_templates on public.prompt_templates;
create policy delete_templates on public.prompt_templates
  for delete to authenticated using (created_by = auth.uid());

drop policy if exists select_generations on public.generations;
create policy select_generations on public.generations
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists select_quizzes on public.quiz_forms;
create policy select_quizzes on public.quiz_forms
  for select to authenticated using (auth.uid() = user_id);

create or replace function public.can_read_shared_material(material public.shared_materials)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    material.professor_id = auth.uid()
    or (
      exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'student')
      and (jsonb_array_length(material.student_ids) = 0 or material.student_ids ? auth.uid()::text)
    );
$$;
revoke all on function public.can_read_shared_material(public.shared_materials) from public, anon;
grant execute on function public.can_read_shared_material(public.shared_materials) to authenticated;

drop policy if exists select_materials on public.shared_materials;
create policy select_materials on public.shared_materials
  for select to authenticated using (public.can_read_shared_material(shared_materials));
drop policy if exists insert_materials on public.shared_materials;
create policy insert_materials on public.shared_materials
  for insert to authenticated with check (
    professor_id = auth.uid()
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'professor')
    and (file_url is null or file_url ~* '^https://' or split_part(file_url, '/', 1) = auth.uid()::text)
  );

drop policy if exists select_notifications on public.notifications;
create policy select_notifications on public.notifications
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists select_logs on public.usage_logs;

drop policy if exists shared_material_upload_owner on storage.objects;
create policy shared_material_upload_owner on storage.objects
  for insert to authenticated with check (
    bucket_id = 'shared-materials'
    and (storage.foldername(name))[1] = auth.uid()::text
    and array_length(storage.foldername(name), 1) = 1
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'professor')
  );

drop policy if exists shared_material_delete_owner on storage.objects;
create policy shared_material_delete_owner on storage.objects
  for delete to authenticated using (
    bucket_id = 'shared-materials'
    and (storage.foldername(name))[1] = auth.uid()::text
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'professor')
  );

drop function if exists public.is_admin();

commit;
