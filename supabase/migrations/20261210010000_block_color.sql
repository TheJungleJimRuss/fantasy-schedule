-- A block's colour on My calendar, from a fixed palette (see BLOCK_COLORS in src/data/types.ts).
alter table public.blocks
  add column color text not null default 'amber'
  check (color in ('amber', 'rose', 'violet', 'blue', 'green', 'slate'));
