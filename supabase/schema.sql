-- ============================================================
-- CIRCIFLOW Ghost Lab — Database Schema
-- ============================================================
-- Run this file against your Supabase project via the SQL editor
-- or Supabase CLI: supabase db push
-- ============================================================

-- Enable UUID generation
create extension if not exists "pgcrypto";

-- ============================================================
-- TABLE: components
-- Master catalogue of every electronic part in the lab.
-- available_quantity is computed from stock_movements (never stored here).
-- ============================================================
create table if not exists components (
  id          uuid        primary key default gen_random_uuid(),
  name        text        not null,
  category    text        not null,
  type        text        not null check (type in ('consumable', 'reusable')),
  description text        not null default '',
  unit        text        not null default 'pcs',   -- e.g. pcs, m, g
  created_at  timestamptz not null default now()
);

-- ============================================================
-- TABLE: stock_movements
-- Ledger of every quantity change for every component.
-- available_quantity = SUM(quantity_delta) per component.
-- ============================================================
create table if not exists stock_movements (
  id              uuid        primary key default gen_random_uuid(),
  component_id    uuid        not null references components(id) on delete cascade,
  quantity_delta  integer     not null,
  event_type      text        not null check (
                                event_type in (
                                  'initial_stock',
                                  'reservation',
                                  'return',
                                  'manual_adjustment'
                                )
                              ),
  reference_id    uuid        null,   -- optional FK to reservations.id
  note            text        not null default '',
  created_at      timestamptz not null default now()
);

-- Index for fast per-component ledger queries
create index if not exists stock_movements_component_id_idx
  on stock_movements (component_id);

-- ============================================================
-- TABLE: projects
-- A named build that requires a set of components.
-- ============================================================
create table if not exists projects (
  id          uuid        primary key default gen_random_uuid(),
  name        text        not null,
  description text        not null default '',
  status      text        not null default 'active'
                check (status in ('active', 'completed', 'archived')),
  created_at  timestamptz not null default now()
);

-- ============================================================
-- TABLE: project_components
-- Bill of materials — which components a project needs and how many.
-- ============================================================
create table if not exists project_components (
  id                uuid    primary key default gen_random_uuid(),
  project_id        uuid    not null references projects(id) on delete cascade,
  component_id      uuid    not null references components(id) on delete cascade,
  required_quantity integer not null check (required_quantity > 0),
  unique (project_id, component_id)
);

-- ============================================================
-- TABLE: reservations
-- Tracks each reserve_components() call so we can link ledger entries
-- back to a specific project/reservation event.
-- ============================================================
create table if not exists reservations (
  id          uuid        primary key default gen_random_uuid(),
  project_id  uuid        not null references projects(id) on delete cascade,
  status      text        not null default 'active'
                check (status in ('active', 'returned', 'cancelled')),
  reserved_at timestamptz not null default now(),
  note        text        not null default ''
);

-- ============================================================
-- TABLE: diagnostics
-- Persisted Engineering-AI diagnostic sessions.
-- ============================================================
create table if not exists diagnostics (
  id                uuid        primary key default gen_random_uuid(),
  board             text        not null,
  components_used   text[]      not null default '{}',
  pin_config        jsonb       not null default '{}',
  code_snippet      text        not null default '',
  error_description text        not null,
  gemini_response   jsonb       not null default '{}',
  created_at        timestamptz not null default now()
);

-- ============================================================
-- TABLE: substitutes
-- Stores suggested swap pairs for the substitution engine.
-- A non-coder can INSERT/UPDATE rows here instead of editing JSON.
-- ============================================================
create table if not exists substitutes (
  id                uuid primary key default gen_random_uuid(),
  component_name    text not null,          -- the missing/partial component
  substitute_name   text not null,          -- the suggested replacement
  compatibility_note text not null default '',
  unique (component_name, substitute_name)
);

-- ============================================================
-- VIEW: component_availability
-- Convenience view that joins components with computed available_quantity.
-- Use this in every query that needs current stock levels.
-- ============================================================
create or replace view component_availability as
  select
    c.id,
    c.name,
    c.category,
    c.type,
    c.description,
    c.unit,
    c.created_at,
    coalesce(sum(sm.quantity_delta), 0)::integer as available_quantity
  from components c
  left join stock_movements sm on sm.component_id = c.id
  group by c.id;

-- ============================================================
-- FUNCTION: reserve_components(p_project_id uuid)
-- Atomically reserves parts for a project in a single transaction.
--
-- Behaviour:
--   • For each component in project_components, computes current
--     available_quantity from stock_movements.
--   • Clamps reserve_qty to min(required_quantity, available_quantity).
--   • Skips components with available_quantity <= 0 (missing parts).
--   • Raises an exception and aborts if any delta would go below 0
--     (overdraw guard — should never trigger due to clamping, but
--     kept as a hard safety net).
--   • Inserts one stock_movements row per reserved component with
--     event_type = 'reservation' and negative quantity_delta.
--   • Inserts one reservations row and links ledger entries to it.
--
-- Returns: the new reservations.id as uuid.
-- ============================================================
create or replace function reserve_components(p_project_id uuid)
returns uuid
language plpgsql
as $$
declare
  v_reservation_id uuid;
  rec              record;
  current_qty      integer;
  reserve_qty      integer;
begin
  -- Create the reservation record first so we can link ledger entries
  insert into reservations (project_id)
  values (p_project_id)
  returning id into v_reservation_id;

  -- Iterate over every component required by this project
  for rec in
    select pc.component_id, pc.required_quantity
      from project_components pc
     where pc.project_id = p_project_id
  loop
    -- Compute current available quantity inside the same transaction
    select coalesce(sum(quantity_delta), 0)
      into current_qty
      from stock_movements
     where component_id = rec.component_id;

    -- Clamp to what is available (partial reservation is allowed)
    reserve_qty := least(rec.required_quantity, current_qty);

    -- Nothing to reserve for this component → skip
    if reserve_qty <= 0 then
      continue;
    end if;

    -- Hard safety guard: should never trigger with correct clamping
    if current_qty - reserve_qty < 0 then
      raise exception
        'Overdraw attempt on component % (available: %, requested: %)',
        rec.component_id, current_qty, reserve_qty;
    end if;

    -- Insert ledger deduction
    insert into stock_movements (
      component_id,
      quantity_delta,
      event_type,
      reference_id,
      note
    )
    values (
      rec.component_id,
      -reserve_qty,
      'reservation',
      v_reservation_id,
      'Reserved via reserve_components() for project ' || p_project_id::text
    );
  end loop;

  return v_reservation_id;
end;
$$;

-- ============================================================
-- SCHEMA ADDITIONS — electronics-spec-en.md columns
-- Added after initial schema to support the 36-component spec.
-- Safe to re-run (all use IF NOT EXISTS / OR REPLACE).
-- ============================================================

alter table components add column if not exists lab_code           text        not null default '';
alter table components add column if not exists logic_voltage      numeric(4,2) not null default 3.3;
alter table components add column if not exists five_v_tolerant    boolean     not null default false;
alter table components add column if not exists i2c_addresses      text[]      not null default '{}';
alter table components add column if not exists has_onboard_pullup boolean     not null default false;
alter table components add column if not exists interfaces         text[]      not null default '{}';
alter table components add column if not exists max_current_ma     integer     null;

-- Refresh view to include new columns
create or replace view component_availability as
  select
    c.id,
    c.name,
    c.category,
    c.type,
    c.description,
    c.unit,
    c.lab_code,
    c.logic_voltage,
    c.five_v_tolerant,
    c.i2c_addresses,
    c.has_onboard_pullup,
    c.interfaces,
    c.max_current_ma,
    c.created_at,
    coalesce(sum(sm.quantity_delta), 0)::integer as available_quantity
  from components c
  left join stock_movements sm on sm.component_id = c.id
  group by c.id;
