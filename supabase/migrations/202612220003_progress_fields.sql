-- Lets progress count towards the four newer word lists: earth, energy, agriculture and linguistics.
alter table public.progress_events drop constraint if exists progress_events_field_check;
alter table public.progress_events add constraint progress_events_field_check
  check (field in ('physics', 'biology', 'chemistry', 'computer science', 'mathematics', 'engineering', 'psychology', 'sociology', 'earth', 'energy', 'agriculture', 'linguistics', 'general'));
