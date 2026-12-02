-- "substitutiva": the substitute test, a kind of its own (shown in dark amber). Same keys as
-- lib/subjects/subjects.ts.
alter table public.assessments drop constraint assessments_kind_check;
alter table public.assessments add constraint assessments_kind_check check (
  kind in ('prova', 'pratica', 'substitutiva', 'exame', 'seminario', 'entrega')
);
