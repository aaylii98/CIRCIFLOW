# Implementation Plan: CIRCIFLOW Ghost Lab

## Overview

Build the full CIRCIFLOW Next.js 16.5 application incrementally: foundation first (types, Supabase clients, theme), then the database layer, then the static data files and core business-logic libraries, then each UI page, and finally the automated test suite. Every task targets a specific set of files and can be verified in isolation before the next task starts.

## Tasks

- [ ] 1. Project foundation — TypeScript types, Supabase clients, Tailwind theme, root layout
  - Create `src/lib/types.ts` with all shared TypeScript interfaces and union types (`Component`, `ComponentWithQuantity`, `StockMovement`, `Project`, `ProjectComponent`, `ProjectComponentDetail`, `Reservation`, `Diagnostic`, `GeminiFinding`, `GeminiDiagnosticResponse`, `DiagnosticInput`, `ComponentUsage`, `PinAssignment`, `RuleEngineRule`, `RuleEngineFinding`, and all literal union types including `MovementEventType`)
  - Create `src/lib/supabase/client.ts` — browser singleton using `createBrowserClient` from `@supabase/ssr`
  - Create `src/lib/supabase/server.ts` — per-request server client using `createServerClient` from `@supabase/ssr` and Next.js `cookies()`
  - Update `src/app/globals.css` to establish the dark background and import Tailwind; define CSS custom properties for the orange/purple accent palette
  - Update `src/app/layout.tsx`: set `<html>` dark background class, include `<NavBar />` placeholder (can be a stub returning `null` until Task 3), apply Ghost Lab font/theme
  - _Requirements: 9.1, 9.2_

- [ ] 2. Database schema and seed
  - [ ] 2.1 Create `supabase/schema.sql` with all seven table DDLs (`components`, `stock_movements`, `projects`, `project_components`, `reservations`, `diagnostics`, `substitutes`), the `component_availability` view, and the `reserve_components(p_project_id uuid) returns uuid` PL/pgSQL function (returns the new `reservations.id`) exactly as specified in the design
    - Add all check constraints and foreign keys
    - _Requirements: 10.1, 10.2, 2.1, 4.1_
  - [ ] 2.2 Create `supabase/seed.sql` with at least eight components across at least three categories, at least two projects each referencing multiple components, `stock_movements` `initial_stock` entries for every seeded component, at least three `diagnostics` rows, and at least five rows in the `substitutes` table
    - _Requirements: 10.3, 10.4, 10.5_

- [ ] 3. Static data files
  - [ ] 3.1 Create `src/data/rules.json` with the three canonical rules: `I2C-001` (i2c_conflict), `VOLT-001` (voltage_mismatch, boardVoltage 3.3), and `PIN-001` (unsafe_pin, restrictedPins `["D0","D1","TX","RX"]`) matching the structure in the design
    - _Requirements: 11.1, 11.3_
  - [ ] 3.2 Create `src/data/substitutes.json` with substitution entries for at least two component names (e.g., `"Arduino Uno"` and `"HC-SR04 Ultrasonic"`) matching the structure in the design
    - _Requirements: 11.2, 11.4_

- [ ] 4. Core library — availability helpers
  - [ ] 4.1 Create `src/lib/availability.ts` implementing:
    - `computeAvailableQuantity(deltas: number[]): number` — returns sum of deltas (empty → 0)
    - `computeAvailabilityStatus(availableQty: number, requiredQty: number): AvailabilityStatus` — exact three-branch classification from Requirement 3.4
    - _Requirements: 1.6, 2.4, 3.4_
  - [ ]* 4.2 Write property tests for availability helpers
    - **Property 1: Available_Quantity equals sum of ledger deltas**
    - **Validates: Requirements 1.6, 2.4**
    - **Property 7: Availability_Status classification is exhaustive and correct**
    - **Validates: Requirements 3.4**
    - **Property 8: Reservation clamps to available quantity and never overdraws**
    - **Validates: Requirements 4.2, 4.4**
    - Place tests in `src/lib/__tests__/availability.property.test.ts`

- [ ] 5. Core library — Rule Engine
  - [ ] 5.1 Create `src/lib/rules.ts` implementing `runRuleEngine(input: DiagnosticInput, rules: RuleEngineRule[]): RuleEngineFinding[]`
    - Detect I2C address conflicts: group `input.components` by `i2cAddress`; any group with count ≥ 2 produces an `i2c_conflict` finding
    - Detect voltage mismatches: for each rule of type `voltage_mismatch`, flag any component whose `voltage` is strictly greater than `rule.boardVoltage`
    - Detect unsafe pins: for each rule of type `unsafe_pin`, flag any `PinAssignment` whose `pin` appears in `rule.restrictedPins`
    - _Requirements: 6.2, 6.3, 6.4, 6.5, 11.1, 11.3_
  - [ ]* 5.2 Write unit tests for Rule Engine
    - Test I2C conflict with two components sharing address `"0x3C"`
    - Test voltage mismatch with a 5V component on a 3.3V board rule
    - Test unsafe pin with pin `"TX"` in the restricted list
    - Place tests in `src/lib/__tests__/rules.test.ts`
    - _Requirements: 12.1, 12.2, 12.3_
  - [ ]* 5.3 Write property tests for Rule Engine
    - **Property 3: I2C conflict detection is universal**
    - **Validates: Requirements 6.3, 12.4**
    - **Property 4: No false I2C conflicts for distinct addresses**
    - **Validates: Requirements 6.3**
    - **Property 5: Voltage mismatch detection is universal**
    - **Validates: Requirements 6.4, 12.2**
    - **Property 6: Unsafe pin detection is universal**
    - **Validates: Requirements 6.5, 12.3**
    - Place tests in `src/lib/__tests__/rules.property.test.ts`
    - _Requirements: 12.4_

- [ ] 6. Checkpoint — verify library tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 7. Shared UI components
  - [ ] 7.1 Create `src/components/NavBar.tsx` as a Client Component using `usePathname()` for active-link highlighting; render brand name "CIRCIFLOW" and links to Dashboard (`/`), Inventory (`/inventory`), Projects (`/projects`), Engineering AI (`/ai`), and History (`/history`); apply dark background and orange/purple accents
    - Update `src/app/layout.tsx` to render `<NavBar />` for real
    - _Requirements: 9.3_
  - [ ] 7.2 Create `src/components/StatusBadge.tsx` — renders Availability_Status with green-tinted (`available`), orange (`partial`), and red (`missing`) color coding; accepts `status: AvailabilityStatus` prop
    - _Requirements: 9.4_
  - [ ] 7.3 Create `src/components/TypeBadge.tsx` — renders a distinct visual badge for `"reusable"` vs `"consumable"`; accepts `type: ComponentType` prop
    - _Requirements: 9.5_

- [ ] 8. Inventory page
  - [ ] 8.1 Create `src/components/inventory/ComponentTable.tsx` as a Client Component; accepts `components: ComponentWithQuantity[]`; owns local search state and filters client-side by name or category (case-insensitive); renders `TypeBadge` and `StatusBadge` per row
    - _Requirements: 1.1, 1.2_
  - [ ] 8.2 Create `src/components/inventory/AddComponentForm.tsx` as a Client Component; collects name, category, type (select), and initial quantity; validates all fields required and qty > 0 with inline errors; on submit calls Server Action `addComponent`; define `addComponent` Server Action in `src/app/inventory/actions.ts` — inserts into `components` and `stock_movements` (event_type `initial_stock`) via Supabase, returns `{ error? }`, calls `revalidatePath`
    - _Requirements: 1.3, 1.5, 2.3_
  - [ ] 8.3 Create `src/components/inventory/EditComponentForm.tsx` as a Client Component; collects updated name, category, and type; calls Server Action `editComponent` in `src/app/inventory/actions.ts` — updates `components` row, returns `{ error? }`, calls `revalidatePath`
    - _Requirements: 1.4_
  - [ ] 8.4 Create `src/app/inventory/page.tsx` as a Server Component; fetches all rows from the `component_availability` view via Supabase; renders `ComponentTable`, `AddComponentForm`, and inline edit triggers; apply Ghost Lab dark theme
    - _Requirements: 1.1, 1.6_
  - [ ]* 8.5 Write property test for inventory search filter
    - **Property 9: Inventory search filter is complete and sound**
    - **Validates: Requirements 1.2**
    - Place tests in `src/lib/__tests__/inventory.property.test.ts` — test the pure filter logic extracted from `ComponentTable` (extract as a standalone `filterComponents` function in `src/lib/availability.ts` or inline in the component file)

- [ ] 9. Projects page
  - [ ] 9.1 Create `src/components/projects/ProjectCard.tsx` — renders project name, description, and overall status badge
    - _Requirements: 3.1_
  - [ ] 9.2 Create `src/components/projects/CreateProjectForm.tsx` as a Client Component; dynamic list of `{ componentId, requiredQty }` rows (add/remove); validates name required and at least one component row with qty > 0 with inline errors; on submit calls Server Action `createProject` in `src/app/projects/actions.ts` — inserts `projects` and `project_components` rows, returns `{ error? }`, calls `revalidatePath`
    - _Requirements: 3.2, 3.5_
  - [ ] 9.3 Create `src/app/projects/page.tsx` as a Server Component; fetches all projects from Supabase; renders project list using `ProjectCard` and `CreateProjectForm`; also fetches component list to populate the form's component select dropdown
    - _Requirements: 3.1, 3.2_
  - [ ] 9.4 Create `src/components/projects/ProjectComponentRow.tsx` — renders a single component's name, required quantity, Available_Quantity, `StatusBadge`, and a substitution trigger
    - _Requirements: 3.3, 3.4_
  - [ ] 9.5 Create `src/components/projects/SubstitutionPanel.tsx` — reads `substitutes.json` (passed as prop or imported directly); for a given component name renders substitute name, available quantity, and compatibility note; shows "No substitutions available" when list is empty
    - _Requirements: 5.1, 5.2, 5.3, 5.4_
  - [ ] 9.6 Create `src/components/projects/ReserveButton.tsx` as a Client Component; on click calls Server Action `reserveComponents(projectId)` in `src/app/projects/actions.ts` — calls `supabase.rpc("reserve_components", { p_project_id })`, catches Postgres exceptions and returns `{ error? }`, calls `revalidatePath`; on success calls `router.refresh()`; display success/error inline feedback
    - _Requirements: 4.1, 4.2, 4.3_
  - [ ] 9.7 Create `src/app/projects/[id]/page.tsx` as a Server Component; fetches project row, all `project_components` with their `component_availability` data, and computes `ProjectComponentDetail` (including `availability_status` via `computeAvailabilityStatus`); renders `ProjectComponentRow` for each component, `SubstitutionPanel` for missing/partial items, and `ReserveButton`
    - _Requirements: 3.3, 3.4, 4.3, 5.1_

- [ ] 10. Engineering AI page
  - [ ] 10.1 Create `src/app/api/diagnose/route.ts` — POST handler; accepts `DiagnosticInput`; runs `runRuleEngine` to get findings; calls Gemini API with rule findings + original input; parses structured JSON response into `GeminiDiagnosticResponse`; on Gemini failure returns `{ error, ruleFindings }` (HTTP 200); on success saves session to the `diagnostics` Supabase table and returns `{ response, saved }`
    - _Requirements: 6.6, 6.7, 6.9, 7.1, 7.4_
  - [ ] 10.2 Create `src/components/ai/FindingsPanel.tsx` — renders list of `GeminiFinding` items (rule, severity badge, explanation) and disclaimer; also renders a warning banner when `saved: false` or `error` is present alongside Rule_Engine findings fallback
    - _Requirements: 6.8, 6.9, 7.4_
  - [ ] 10.3 Create `src/components/ai/DiagnosticForm.tsx` as a Client Component; collects board, components (comma-separated), pin config (JSON text area), code snippet, and error description; on submit POSTs to `/api/diagnose`; renders `FindingsPanel` with response; show loading state during fetch
    - _Requirements: 6.1, 6.8_
  - [ ] 10.4 Create `src/app/ai/page.tsx` as a Server Component wrapper that renders `DiagnosticForm`; apply Ghost Lab dark theme
    - _Requirements: 6.1_

- [ ] 11. Diagnostic History page
  - [ ] 11.1 Create `src/components/history/HistoryList.tsx` — renders list of `Diagnostic` summary rows (board model, error summary truncated to ~80 chars, timestamp); each row is a link to `/history/[id]`
    - _Requirements: 7.2_
  - [ ] 11.2 Create `src/app/history/page.tsx` as a Server Component; fetches all `diagnostics` rows ordered by `created_at` descending via Supabase; renders `HistoryList`
    - _Requirements: 7.2_
  - [ ] 11.3 Create `src/app/history/[id]/page.tsx` as a Server Component; fetches single `diagnostics` row by id; renders full session inputs (board, components, pin config, code, error) and the saved `gemini_response` via `FindingsPanel`
    - _Requirements: 7.3_
  - [ ]* 11.4 Write property test for history ordering
    - **Property 10: Diagnostic history is ordered newest-first**
    - **Validates: Requirements 7.2**
    - Place tests in `src/lib/__tests__/history.property.test.ts` — test a pure sort/ordering function extracted from the history fetch logic

- [ ] 12. Dashboard page
  - Create `src/app/page.tsx` as a Server Component; run four Supabase queries in parallel (`Promise.all`):
    - Count of distinct component types (`components` table row count)
    - Count of active projects (`projects` table row count)
    - Count of out-of-stock components (`component_availability` where `available_quantity = 0`)
    - Count of saved diagnostic sessions (`diagnostics` table row count)
  - Render four stat cards with the counts using Ghost Lab accent colors
  - Render navigation links to Inventory, Projects, Engineering AI, and History pages
  - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.6_

- [ ] 13. Final checkpoint — full test suite
  - Run `npx vitest --run` and ensure all tests pass without failures
  - Ensure all tests pass, ask the user if questions arise.
  - _Requirements: 12.6_

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster MVP; core tasks without `*` must be implemented first
- Property tests reference specific property numbers from the design's "Correctness Properties" section — each property test file should include the tag comment `// Feature: circiflow-ghost-lab, Property N: <title>`
- All Server Actions live in `actions.ts` co-located with their page (e.g., `src/app/inventory/actions.ts`) and are marked `"use server"`
- Supabase queries use the `component_availability` view (not the `components` table) wherever Available_Quantity is needed
- The Gemini API key is read from `process.env.GEMINI_API_KEY` server-side only; never expose it to the client
- Run tests with `npx vitest --run` (single-pass, no watch mode)
- Each task references specific requirements for traceability

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1"] },
    { "id": 1, "tasks": ["2.1", "3.1", "3.2"] },
    { "id": 2, "tasks": ["2.2"] },
    { "id": 3, "tasks": ["4.1", "5.1"] },
    { "id": 4, "tasks": ["4.2", "5.2", "5.3"] },
    { "id": 5, "tasks": ["6"] },
    { "id": 6, "tasks": ["7.1", "7.2", "7.3"] },
    { "id": 7, "tasks": ["8.1", "8.2", "8.3"] },
    { "id": 8, "tasks": ["8.4", "8.5"] },
    { "id": 9, "tasks": ["9.1", "9.2", "9.4", "9.5"] },
    { "id": 10, "tasks": ["9.3", "9.6"] },
    { "id": 11, "tasks": ["9.7"] },
    { "id": 12, "tasks": ["10.1"] },
    { "id": 13, "tasks": ["10.2", "10.3"] },
    { "id": 14, "tasks": ["10.4", "11.1", "11.2"] },
    { "id": 15, "tasks": ["11.3", "11.4"] },
    { "id": 16, "tasks": ["12"] },
    { "id": 17, "tasks": ["13"] }
  ]
}
```
