alter table public.prompt_templates
  drop constraint if exists prompt_templates_template_type_check;

alter table public.prompt_templates
  add constraint prompt_templates_template_type_check
  check (template_type in ('lesson_plan', 'question_paper', 'quiz', 'ppt_outline', 'word_brief', 'visual_notes', 'research_paper'));
