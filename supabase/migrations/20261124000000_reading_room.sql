-- Adds the Reading & Spelling room to the rooms that progress events and flagged moments may use.
alter table public.progress_events drop constraint if exists progress_events_room_check;
alter table public.progress_events
  add constraint progress_events_room_check
  check (room in ('ask', 'homework', 'math', 'story', 'reading', 'create', 'life'));

alter table public.flagged_moments drop constraint if exists flagged_moments_room_check;
alter table public.flagged_moments
  add constraint flagged_moments_room_check
  check (room in ('ask', 'homework', 'math', 'story', 'reading', 'create', 'life'));
