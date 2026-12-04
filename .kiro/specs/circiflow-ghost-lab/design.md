# Design Document

## Overview

CIRCIFLOW Ghost Lab is a single-page-ish Next.js 16.5 App Router web application for a demo engineering lab. A single student (no authentication) manages an electronic component inventory, plans projects, makes atomic part reservations, runs AI-powered hardware diagnostics, and browses diagnostic history — all wrapped in a Halloween "Ghost Lab" dark aesthetic.

The app is backed by a Supabase Postgres database (hosted, no local setup) and the Google Generative AI SDK (Gemini). All pages are React Server Components by default; interactive islands (forms, filters, real-time updates) are Client Components marked with `"use client"`.

---

## Architecture

```
Browser
  └── Next.js App Router (src/app/)
        ├── Server Components — data fetching via supabase-js (service role or anon)
        ├── Client Components — forms, filters, optimistic UI
        └── API Route  /api/diagnose  — Gemini call (server-side only, hides API key)

Supabase (hosted Postgres)
  ├── components table
  ├── stock_ledger table
  ├── projects table
  ├── project_components table
  ├── diagnostic_history table
  └── reserve_parts(project_id uuid) — PL/pgSQL function (atomic transaction)

Google Gemini API  ← called only from /api/diagnose server route

Static JSON (src/data/)
  ├── rules.json       — Rule_Engine rule definitions
  └── substitutes.json — component substitution mapping
```

### Data flow — typical request

1. Browser requests a page (e.g., `/inventory`).
2. Next.js Server Component calls Supabase via `createServerClient` (from `@supabase/ssr`), reads rows, renders HTML.
3. Interactive mutations (add component, reserve parts, submit diagnostic) are handled by Client Components that call Next.js Server Actions or the `/api/diagnose` API route.
4. Server Actions call Supabase; `/api/diagnose` calls Gemini and returns structured JSON to the client.

---

## Components and Interfaces

### File and Folder Structure

```
src/
├── app/
│   ├── layout.tsx                   # Root layout — nav bar, global font/theme
│   ├── page.tsx                     # Dashboard (/)
│   ├── inventory/
│   │   └── page.tsx                 # Inventory list + add/edit forms
│   ├── projects/
│   │   ├── page.tsx                 # Projects list + create form
│   │   └── [id]/
│   │       └── page.tsx             # Project detail — availability + reserve
│   ├── ai/
│   │   └── page.tsx                 # Engineering AI diagnostics
│   ├── history/
│   │   └── page.tsx                 # Diagnostic History list
│   │   └── [id]/
│   │       └── page.tsx             # Diagnostic session detail
│   └── api/
│       └── diagnose/
│           └── route.ts             # POST /api/diagnose — Gemini server route
│
├── components/
│   ├── NavBar.tsx                   # Shared navigation bar
│   ├── StatusBadge.tsx              # Availability_Status color badge
│   ├── TypeBadge.tsx                # Consumable / Reusable badge
│   ├── inventory/
│   │   ├── ComponentTable.tsx       # Filtered component list (client)
│   │   ├── AddComponentForm.tsx     # Add component form (client)
│   │   └── EditComponentForm.tsx    # Edit component inline form (client)
│   ├── projects/
│   │   ├── ProjectCard.tsx          # Project summary card
│   │   ├── CreateProjectForm.tsx    # New project + component rows (client)
│   │   ├── ProjectComponentRow.tsx  # Per-component availability row
│   │   ├── ReserveButton.tsx        # Reserve Parts CTA (client)
│   │   └── SubstitutionPanel.tsx    # Substitution suggestions panel
│   ├── ai/
│   │   ├── DiagnosticForm.tsx       # Diagnostic input form (client)
│   │   └── FindingsPanel.tsx        # Structured findings display
│   └── history/
│       └── HistoryList.tsx          # Session list with timestamps
│
├── lib/
│   ├── supabase/
│   │   ├── client.ts                # Browser Supabase client (singleton)
│   │   └── server.ts                # Server Supabase client (per-request, @supabase/ssr)
│   ├── rules.ts                     # Rule_Engine — deterministic rule evaluation
│   ├── availability.ts              # Availability_Status computation helper
│   └── types.ts                     # Shared TypeScript types
│
├── data/
│   ├── rules.json                   # Diagnostic rule definitions
│   └── substitutes.json             # Component substitution mapping
│
supabase/
├── schema.sql                       # DDL — tables + reserve_parts function
└── seed.sql                         # DML — demo components, projects, history
```

### Key Component Interfaces

#### `NavBar.tsx`
- Always rendered from `layout.tsx`.
- Shows brand name "CIRCIFLOW", nav links: Dashboard, Inventory, Projects, Engineering AI, History.
- Highlights active route via `usePathname()` (Client Component).

#### `ComponentTable.tsx` (Client Component)
Props:
```ts
interface ComponentTableProps {
  components: ComponentWithQuantity[];
}
```
- Owns local search state; filters `components` array client-side by name/category (case-insensitive).
- Renders `TypeBadge` and `StatusBadge` per row.

#### `CreateProjectForm.tsx` (Client Component)
- Dynamic list of `{ componentId, requiredQty }` rows; student can add/remove rows.
- On submit calls a Server Action `createProject(formData)`.
- Validates: name required, at least one component row with qty > 0.

#### `ReserveButton.tsx` (Client Component)
- On click calls Server Action `reserveParts(projectId)`.
- Server Action calls `reserve_parts(project_id)` Postgres function via Supabase RPC.
- On success, calls `router.refresh()` to re-fetch availability.

#### `DiagnosticForm.tsx` (Client Component)
- Collects board, components (comma-separated), pin config (JSON text), code snippet, error description.
- On submit: `POST /api/diagnose` with the form payload.
- Renders `FindingsPanel` with response findings.

---

## Data Models

### TypeScript Types (`src/lib/types.ts`)

```ts
export type ComponentType = "consumable" | "reusable";
export type AvailabilityStatus = "available" | "partial" | "missing";
export type LedgerEventType =
  | "initial_stock"
  | "reservation"
  | "return"
  | "manual_adjustment";
export type RuleType = "i2c_conflict" | "voltage_mismatch" | "unsafe_pin";
export type Severity = "error" | "warning" | "info";

export interface Component {
  id: string;             // uuid
  name: string;
  category: string;
  type: ComponentType;
  created_at: string;
}

export interface ComponentWithQuantity extends Component {
  available_quantity: number;
}

export interface StockLedgerEntry {
  id: string;
  component_id: string;
  quantity_delta: number;
  event_type: LedgerEventType;
  created_at: string;
}

export interface Project {
  id: string;
  name: string;
  description: string;
  created_at: string;
}

export interface ProjectComponent {
  id: string;
  project_id: string;
  component_id: string;
  required_quantity: number;
}

export interface ProjectComponentDetail extends ProjectComponent {
  component: ComponentWithQuantity;
  availability_status: AvailabilityStatus;
}

export interface DiagnosticSession {
  id: string;
  board: string;
  components_used: string[];
  pin_config: Record<string, unknown>;
  code_snippet: string;
  error_description: string;
  gemini_response: GeminiDiagnosticResponse;
  created_at: string;
}

export interface GeminiFinding {
  rule: string;
  severity: Severity;
  explanation: string;
}

export interface GeminiDiagnosticResponse {
  findings: GeminiFinding[];
  disclaimer: string;
}

// Rule Engine types
export interface DiagnosticInput {
  board: string;
  components: ComponentUsage[];
  pinConfig: PinAssignment[];
  code: string;
  errorDescription: string;
}

export interface ComponentUsage {
  name: string;
  i2cAddress?: string;   // hex string e.g. "0x3C"
  voltage?: number;      // operating voltage e.g. 5 or 3.3
}

export interface PinAssignment {
  pin: string;
  componentName: string;
}

export interface RuleEngineRule {
  ruleId: string;
  type: RuleType;
  // i2c_conflict: no extra params (detected from duplicate addresses)
  // voltage_mismatch: boardVoltage param
  boardVoltage?: number;
  // unsafe_pin: restrictedPins list
  restrictedPins?: string[];
  description: string;
}

export interface RuleEngineFinding {
  ruleId: string;
  type: RuleType;
  severity: Severity;
  affectedComponents: string[];
  message: string;
}
```

### Supabase Schema (`supabase/schema.sql`)

```sql
-- Enable UUID extension
create extension if not exists "pgcrypto";

-- Components
create table components (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  category    text not null,
  type        text not null check (type in ('consumable', 'reusable')),
  created_at  timestamptz not null default now()
);

-- Stock Ledger
create table stock_ledger (
  id              uuid primary key default gen_random_uuid(),
  component_id    uuid not null references components(id) on delete cascade,
  quantity_delta  integer not null,
  event_type      text not null check (
                    event_type in ('initial_stock','reservation','return','manual_adjustment')
                  ),
  created_at      timestamptz not null default now()
);

-- Projects
create table projects (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  description text not null default '',
  created_at  timestamptz not null default now()
);

-- Project Components
create table project_components (
  id                uuid primary key default gen_random_uuid(),
  project_id        uuid not null references projects(id) on delete cascade,
  component_id      uuid not null references components(id) on delete cascade,
  required_quantity integer not null check (required_quantity > 0)
);

-- Diagnostic History
create table diagnostic_history (
  id                  uuid primary key default gen_random_uuid(),
  board               text not null,
  components_used     text[] not null default '{}',
  pin_config          jsonb not null default '{}',
  code_snippet        text not null default '',
  error_description   text not null,
  gemini_response     jsonb not null,
  created_at          timestamptz not null default now()
);

-- Available quantity view (convenience)
create or replace view component_availability as
  select
    c.id,
    c.name,
    c.category,
    c.type,
    c.created_at,
    coalesce(sum(sl.quantity_delta), 0)::integer as available_quantity
  from components c
  left join stock_ledger sl on sl.component_id = c.id
  group by c.id;

-- Atomic reservation function
create or replace function reserve_parts(p_project_id uuid)
returns void
language plpgsql
as $$
declare
  rec record;
  current_qty integer;
  reserve_qty integer;
begin
  for rec in
    select pc.component_id, pc.required_quantity
    from project_components pc
    where pc.project_id = p_project_id
  loop
    -- Compute current available quantity
    select coalesce(sum(quantity_delta), 0)
      into current_qty
      from stock_ledger
     where component_id = rec.component_id;

    -- Clamp to available (partial reservation)
    reserve_qty := least(rec.required_quantity, current_qty);

    if reserve_qty <= 0 then
      continue; -- nothing to reserve for this component
    end if;

    -- Guard: ensure we do not overdraw
    if current_qty - reserve_qty < 0 then
      raise exception 'Insufficient stock for component %', rec.component_id;
    end if;

    insert into stock_ledger (component_id, quantity_delta, event_type)
    values (rec.component_id, -reserve_qty, 'reservation');
  end loop;
end;
$$;
```

### rules.json structure (`src/data/rules.json`)

```json
[
  {
    "ruleId": "I2C-001",
    "type": "i2c_conflict",
    "description": "Two or more components share the same I2C address"
  },
  {
    "ruleId": "VOLT-001",
    "type": "voltage_mismatch",
    "boardVoltage": 3.3,
    "description": "5V component connected to 3.3V board"
  },
  {
    "ruleId": "PIN-001",
    "type": "unsafe_pin",
    "restrictedPins": ["D0", "D1", "TX", "RX"],
    "description": "Component assigned to a restricted serial/boot pin"
  }
]
```

### substitutes.json structure (`src/data/substitutes.json`)

```json
{
  "Arduino Uno": [
    { "name": "Arduino Nano", "compatibilityNote": "Same ATmega328P, 5V logic, smaller form factor" },
    { "name": "Arduino Mega", "compatibilityNote": "Same 5V logic, more I/O pins available" }
  ],
  "HC-SR04 Ultrasonic": [
    { "name": "VL53L0X ToF Sensor", "compatibilityNote": "I2C interface, 3.3V compatible, shorter range" }
  ]
}
```

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Available_Quantity equals sum of ledger deltas

*For any* arbitrary sequence of Stock_Ledger `quantity_delta` values associated with a single component, the `computeAvailableQuantity` function SHALL return a value equal to the arithmetic sum of all deltas in that sequence, including when the sequence is empty (result: 0).

**Validates: Requirements 1.6, 2.4**

### Property 2: Ledger entry sign matches event type

*For any* ledger entry produced by a reservation of quantity Q (where Q > 0), the `quantity_delta` SHALL be `-Q`. *For any* ledger entry produced by an initial stock addition of quantity Q, the `quantity_delta` SHALL be `+Q`. That is, the sign of the delta is fully determined by the event type.

**Validates: Requirements 2.2, 2.3**

### Property 3: I2C conflict detection is universal

*For any* diagnostic input containing two or more components that share the same I2C address string, the Rule_Engine SHALL produce at least one finding with `type === "i2c_conflict"`.

**Validates: Requirements 6.3, 12.4**

### Property 4: No false I2C conflicts for distinct addresses

*For any* diagnostic input where every component either has a unique I2C address or has no I2C address, the Rule_Engine SHALL produce zero findings with `type === "i2c_conflict"`.

**Validates: Requirements 6.3**

### Property 5: Voltage mismatch detection is universal

*For any* diagnostic input that includes a component with an operating voltage strictly greater than the board's voltage threshold defined in the matching rule, the Rule_Engine SHALL produce at least one finding with `type === "voltage_mismatch"`.

**Validates: Requirements 6.4, 12.2**

### Property 6: Unsafe pin detection is universal

*For any* diagnostic input where at least one pin assignment uses a pin name that appears in the `restrictedPins` list of the matching rule, the Rule_Engine SHALL produce at least one finding with `type === "unsafe_pin"`.

**Validates: Requirements 6.5, 12.3**

### Property 7: Availability_Status classification is exhaustive and correct

*For any* pair `(availableQty: number, requiredQty: number)` where `requiredQty > 0`, the `computeAvailabilityStatus` function SHALL return:
- `"available"` if and only if `availableQty >= requiredQty`
- `"partial"` if and only if `0 < availableQty < requiredQty`
- `"missing"` if and only if `availableQty <= 0`

**Validates: Requirements 3.4**

### Property 8: Reservation clamps to available quantity and never overdraws

*For any* component where `availableQty >= 0` and `requiredQty > 0`, the quantity actually reserved by `reserve_parts` SHALL equal `min(availableQty, requiredQty)`, and the resulting Available_Quantity after reservation SHALL never be negative.

**Validates: Requirements 4.2, 4.4**

### Property 9: Inventory search filter is complete and sound

*For any* component list and any non-empty search query string, the filtered result SHALL contain exactly the components whose `name` or `category` includes the query as a substring (case-insensitive), and no component outside that set.

**Validates: Requirements 1.2**

### Property 10: Diagnostic history is ordered newest-first

*For any* set of Diagnostic_Session records with distinct `created_at` timestamps, the list returned by the history query SHALL be ordered such that each entry's `created_at` is greater than or equal to the next entry's `created_at` (descending order).

**Validates: Requirements 7.2**

---

## Error Handling

### Supabase errors
- All Server Actions and Server Components wrap Supabase calls in `try/catch`.
- On error, Server Components render an inline error message in place of the data table (no crash).
- Server Actions return `{ error: string }` from which Client Components render an inline alert.

### Reservation conflicts
- If `reserve_parts()` raises a Postgres exception (overdraw guard), the Server Action catches it and returns `{ error: "Insufficient stock — reservation cancelled." }`.
- The client displays this message; no inventory state changes.

### Gemini API failures
- `/api/diagnose` wraps the Gemini call in `try/catch`.
- If the call fails or returns non-JSON, the route responds with `{ error: "AI service unavailable", ruleFindings: [...] }` (HTTP 200 with error field, so the client can still show Rule_Engine findings).
- The client renders the Rule_Engine findings and a dismissible warning banner.

### Diagnostic history save failure
- Saving to `diagnostic_history` is attempted after the Gemini response is returned to the client.
- Failure is logged server-side; the client receives a `saved: false` flag and renders a warning toast without blocking the findings display.

### Form validation
- All forms validate client-side before submission (required fields, qty > 0, at least one component row).
- Server Actions re-validate inputs as a second layer (never trust client-only validation).

---

## Testing Strategy

### Unit tests (Vitest)

Located in `src/lib/__tests__/`.

| Test file | What it covers |
|---|---|
| `rules.test.ts` | Rule_Engine: I2C conflict (example), voltage mismatch (example), unsafe pin (example) |
| `availability.test.ts` | `computeAvailability()` with specific ledger sequences; edge cases: empty ledger, single entry, mixed positive/negative |

### Property-based tests (Vitest + fast-check)

Also in `src/lib/__tests__/`.

| Test file | Property | fast-check arbitraries |
|---|---|---|
| `availability.property.test.ts` | Property 1: sum of arbitrary delta sequence equals computed quantity | `fc.array(fc.integer())` for delta sequences |
| `availability.property.test.ts` | Property 2: reservation delta is negative, initial stock delta is positive | `fc.integer({ min: 1 })` for quantities |
| `rules.property.test.ts` | Property 3: any two components sharing an I2C address → i2c_conflict | `fc.string()` for addresses, `fc.array()` for component lists |
| `rules.property.test.ts` | Property 4: all distinct I2C addresses → no i2c_conflict | `fc.uniqueArray(fc.hexaString())` for addresses |
| `rules.property.test.ts` | Property 5: component voltage > board voltage → voltage_mismatch | `fc.float({ min: 0.1 })` for voltages |
| `rules.property.test.ts` | Property 6: pin in restricted list → unsafe_pin | `fc.constantFrom(...restrictedPins)` for pins |
| `availability.property.test.ts` | Property 7: Availability_Status classification exhaustive | `fc.integer({ min: 0 })` for qty pairs |
| `availability.property.test.ts` | Property 8: reservation clamps and never overdraws | `fc.integer({ min: 0 })` for available, `fc.integer({ min: 1 })` for required |
| `inventory.property.test.ts` | Property 9: search filter is complete and sound | `fc.array(componentArb)`, `fc.string()` for query |
| `history.property.test.ts` | Property 10: history ordered newest-first | `fc.array(sessionArb)` with generated timestamps |

Each property test runs a minimum of 100 iterations (fast-check default is 100; set explicitly with `{ numRuns: 100 }`).

Tag format in test comments:
```ts
// Feature: circiflow-ghost-lab, Property 1: Available_Quantity equals sum of ledger deltas
```

### Integration-style smoke checks

These are example-based tests (not PBT) covering infrastructure wiring:
- Supabase client can be constructed without throwing (checks env vars are set).
- `/api/diagnose` route handler returns structured JSON when given a valid payload with mocked Gemini.

### Test execution

Run all tests with:
```
npx vitest --run
```
(Do not use watch mode in CI or automated contexts.)
