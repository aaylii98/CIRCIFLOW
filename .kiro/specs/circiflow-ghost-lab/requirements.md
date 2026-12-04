# Requirements Document

## Introduction

CIRCIFLOW is a Halloween "Ghost Lab" themed engineering lab management web app built on Next.js 16.5 with Supabase and Gemini AI. It enables a single demo student to manage an inventory of electronic components, build projects from those components, reserve parts via an atomic ledger, get AI-assisted diagnostics for hardware issues, and review past diagnostic sessions — all within a dark, spooky orange/purple aesthetic.

## Glossary

- **App**: The CIRCIFLOW Next.js web application
- **Student**: The single demo user who operates the App (no authentication required)
- **Component**: An electronic part stored in the lab inventory (e.g., resistor, sensor, Arduino Uno)
- **Consumable**: A Component that is used up when reserved (e.g., resistors, LEDs)
- **Reusable**: A Component that can be returned and re-used across projects (e.g., Arduino boards)
- **Inventory**: The full collection of Components tracked by the App
- **Stock_Ledger**: The Postgres table that records every stock change event (addition, reservation, return) for each Component
- **Available_Quantity**: The net quantity of a Component computed from all Stock_Ledger entries
- **Project**: A named set of Components with required quantities that the Student wants to build
- **Reservation**: An atomic deduction from Available_Quantity recorded in the Stock_Ledger
- **Availability_Status**: One of `available`, `partial`, or `missing`, computed per Component for a Project
- **Substitution**: An alternative Component suggested when a required Component has Availability_Status of `missing` or `partial`
- **Rule_Engine**: The deterministic TypeScript module in `src/lib/rules` that checks hardware configurations for known issues
- **Diagnostic_Session**: A single submission to the Engineering AI page including board, components, pin config, code, and error message
- **Diagnostic_History**: The persisted list of past Diagnostic_Sessions and their AI responses
- **Dashboard**: The landing page showing summary statistics across Inventory, Projects, and Diagnostics
- **Gemini**: The Google Generative AI model used to explain Rule_Engine findings
- **Schema**: The Postgres DDL file at `supabase/schema.sql`
- **Seed**: The Postgres DML file at `supabase/seed.sql` populating demo data

---

## Requirements

### Requirement 1: Inventory Management

**User Story:** As a Student, I want to list, search, add, and edit Components in the Inventory, so that I always know what parts are available in the lab.

#### Acceptance Criteria

1. THE App SHALL display an Inventory page listing all Components with their name, category, type (Consumable or Reusable), and Available_Quantity.
2. WHEN the Student enters text in the search field, THE App SHALL filter the displayed Component list to entries whose name or category contains the search text, case-insensitively.
3. WHEN the Student submits the add-Component form with a name, category, type, and initial quantity greater than zero, THE App SHALL insert a new Component record and a corresponding Stock_Ledger entry for the initial stock, then display the updated list.
4. WHEN the Student submits the edit-Component form for an existing Component, THE App SHALL update the Component's name, category, and type, then display the updated list.
5. IF the Student submits the add-Component form with any required field empty or with a quantity less than or equal to zero, THEN THE App SHALL display an inline validation error and SHALL NOT submit the form.
6. THE App SHALL display each Component's Available_Quantity computed as the sum of all Stock_Ledger entries for that Component.

---

### Requirement 2: Stock Ledger

**User Story:** As a Student, I want every stock change to be recorded as a ledger entry, so that I have a complete audit trail of all inventory movements.

#### Acceptance Criteria

1. THE Stock_Ledger SHALL record each stock event as a row containing: component_id, quantity_delta (positive for additions, negative for deductions), event_type (`initial_stock`, `reservation`, `return`, `manual_adjustment`), and a created_at timestamp.
2. WHEN a Reservation is made, THE App SHALL insert a Stock_Ledger entry with event_type `reservation` and a negative quantity_delta equal to the reserved quantity.
3. WHEN initial stock is added for a new Component, THE App SHALL insert a Stock_Ledger entry with event_type `initial_stock` and a positive quantity_delta.
4. THE App SHALL compute Available_Quantity for each Component as `SUM(quantity_delta)` over all Stock_Ledger rows for that component_id.

---

### Requirement 3: Projects

**User Story:** As a Student, I want to create Projects that list required Components and see which parts are available, so that I can plan builds before committing to reservations.

#### Acceptance Criteria

1. THE App SHALL display a Projects page listing all Projects with their name, description, and overall status.
2. WHEN the Student submits the create-project form with a name and at least one Component-quantity pair, THE App SHALL persist the Project and its component list, then display the updated Projects list.
3. WHEN the Student views a Project detail, THE App SHALL display each required Component with its required quantity, Available_Quantity, and Availability_Status.
4. THE App SHALL compute Availability_Status for each Component in a Project as:
   - `available` when Available_Quantity ≥ required quantity
   - `partial` when 0 < Available_Quantity < required quantity
   - `missing` when Available_Quantity = 0
5. IF the Student submits the create-project form with no Components added, THEN THE App SHALL display a validation error and SHALL NOT persist the Project.

---

### Requirement 4: Atomic Reservation

**User Story:** As a Student, I want to reserve available parts for a Project atomically, so that concurrent or partial updates never leave the inventory in an inconsistent state.

#### Acceptance Criteria

1. WHEN the Student clicks "Reserve Parts" on a Project with at least one Component in `available` or `partial` status, THE App SHALL call a single Postgres function that deducts all reservable quantities in one transaction and inserts the corresponding Stock_Ledger entries.
2. IF any Component's Available_Quantity would fall below zero during the reservation, THEN THE Postgres function SHALL abort the entire transaction and THE App SHALL display an error message without modifying any inventory.
3. WHEN the reservation succeeds, THE App SHALL update the displayed Availability_Status for all affected Components without requiring a page reload.
4. THE App SHALL only reserve up to the Available_Quantity for each Component (clamping to what is available for `partial` items).

---

### Requirement 5: Substitution Suggestions

**User Story:** As a Student, I want to see alternative Components suggested when a required part is missing or partially available, so that I can complete builds with what is in stock.

#### Acceptance Criteria

1. WHEN a Project contains a Component with Availability_Status `missing` or `partial`, THE App SHALL display a "Suggestions" section listing substitute Components sourced from the substitutes JSON file at `src/data/substitutes.json`.
2. THE App SHALL display each Substitution with the substitute Component name, available quantity, and a compatibility note loaded from `src/data/substitutes.json`.
3. WHERE a substitute Component exists in the Inventory, THE App SHALL show its current Available_Quantity alongside the suggestion.
4. IF no substitutions are defined for a missing Component, THEN THE App SHALL display a "No substitutions available" message for that Component.

---

### Requirement 6: Engineering AI Diagnostics

**User Story:** As a Student, I want to submit a hardware problem description and receive structured AI-generated diagnostic findings, so that I can identify and fix issues faster.

#### Acceptance Criteria

1. THE App SHALL display an Engineering AI page with input fields for: board model, list of components used, pin configuration, code snippet, and error description.
2. WHEN the Student submits the diagnostic form, THE Rule_Engine SHALL evaluate the submission against rules loaded from `src/data/rules.json` and produce a list of findings.
3. THE Rule_Engine SHALL detect I2C address conflicts when two or more components share the same I2C address in the pin configuration.
4. THE Rule_Engine SHALL detect voltage mismatches when a 5V component is connected to a 3.3V board pin.
5. THE Rule_Engine SHALL detect unsafe pin usage when a component is assigned to a pin marked as restricted in the rules data.
6. WHEN the Rule_Engine produces findings, THE App SHALL send those findings together with the original submission to the Gemini API via a Next.js server route (`/api/diagnose`).
7. THE Gemini API SHALL return a structured JSON response containing: a list of findings each with a `rule`, `severity`, and `explanation` field, plus a `disclaimer` field stating that the AI did not test the hardware.
8. THE App SHALL display the structured findings and disclaimer to the Student after the API response is received.
9. IF the Gemini API call fails or returns a non-JSON response, THEN THE App SHALL display an error message and SHALL retain the Rule_Engine findings for the Student to review.

---

### Requirement 7: Diagnostic History

**User Story:** As a Student, I want to save completed diagnostic sessions and browse past entries, so that I can reference previous solutions without re-running diagnostics.

#### Acceptance Criteria

1. WHEN a Diagnostic_Session completes successfully, THE App SHALL automatically persist the session inputs (board, components, pin config, code, error) and the Gemini response to the `diagnostic_history` Supabase table.
2. THE App SHALL display a Diagnostic History page listing all past Diagnostic_Sessions ordered by created_at descending, showing the board model, error summary, and timestamp for each entry.
3. WHEN the Student clicks a Diagnostic_Session in the history list, THE App SHALL display the full session inputs and the saved Gemini response.
4. IF saving the Diagnostic_Session to Supabase fails, THEN THE App SHALL display a warning and still show the diagnostic results to the Student.

---

### Requirement 8: Dashboard

**User Story:** As a Student, I want a summary dashboard showing key counts and statuses at a glance, so that I can quickly understand the state of the lab.

#### Acceptance Criteria

1. THE App SHALL display a Dashboard page as the default landing page (`/`).
2. THE Dashboard SHALL show the total number of distinct Component types in the Inventory.
3. THE Dashboard SHALL show the number of active Projects.
4. THE Dashboard SHALL show the number of Components whose Available_Quantity is zero (out-of-stock count).
5. THE Dashboard SHALL show the total number of saved Diagnostic_Sessions.
6. THE Dashboard SHALL provide navigation links to the Inventory, Projects, Engineering AI, and Diagnostic History pages.

---

### Requirement 9: Theme and Styling

**User Story:** As a Student, I want the app to have a Halloween "Ghost Lab" aesthetic, so that the experience is visually cohesive and engaging.

#### Acceptance Criteria

1. THE App SHALL apply a dark background color scheme using Tailwind CSS utility classes throughout all pages.
2. THE App SHALL use orange and purple as the primary accent colors for interactive elements, headings, and status indicators.
3. THE App SHALL display a consistent navigation bar across all pages with the CIRCIFLOW brand name and links to all main pages.
4. THE App SHALL render all Availability_Status values with distinct color coding: green-tinted for `available`, orange for `partial`, and red for `missing`.
5. WHERE a Component is a Reusable type, THE App SHALL display a distinct visual badge or label differentiating it from Consumable Components.

---

### Requirement 10: Database Schema and Seed Data

**User Story:** As a developer, I want complete SQL files for schema and seed data, so that the Supabase database can be set up and demoed without manual configuration.

#### Acceptance Criteria

1. THE Schema SHALL define tables for: `components`, `stock_ledger`, `projects`, `project_components`, and `diagnostic_history` with appropriate columns, primary keys, and foreign keys.
2. THE Schema SHALL define a Postgres function `reserve_parts(project_id uuid)` that atomically deducts quantities and inserts Stock_Ledger entries in a single transaction.
3. THE Seed SHALL populate at least eight Components across at least three categories with realistic names and quantities.
4. THE Seed SHALL populate at least two Projects each referencing multiple Components.
5. THE Seed SHALL populate at least three Diagnostic_Session entries in `diagnostic_history`.

---

### Requirement 11: Rules and Substitutes Data Files

**User Story:** As a non-coder lab administrator, I want rules and substitution data stored in editable JSON files, so that I can update them without touching application code.

#### Acceptance Criteria

1. THE App SHALL load diagnostic rules exclusively from `src/data/rules.json`, which SHALL contain an array of rule objects each with a `ruleId`, `type` (one of `i2c_conflict`, `voltage_mismatch`, `unsafe_pin`), and rule-specific parameters.
2. THE App SHALL load substitution suggestions exclusively from `src/data/substitutes.json`, which SHALL contain a mapping from component name to an array of substitute objects each with a `name` and `compatibilityNote`.
3. WHEN `src/data/rules.json` is modified with valid JSON, THE Rule_Engine SHALL apply the updated rules on the next diagnostic submission without requiring a code change.
4. WHEN `src/data/substitutes.json` is modified with valid JSON, THE App SHALL display the updated substitution suggestions on the next Project view without requiring a code change.

---

### Requirement 12: Automated Tests

**User Story:** As a developer, I want Vitest and fast-check tests covering the ledger reservation logic and Rule_Engine, so that regressions in core business rules are caught automatically.

#### Acceptance Criteria

1. THE test suite SHALL include at least one Vitest unit test verifying that the Rule_Engine detects an I2C address conflict given a crafted input.
2. THE test suite SHALL include at least one Vitest unit test verifying that the Rule_Engine detects a voltage mismatch.
3. THE test suite SHALL include at least one Vitest unit test verifying that the Rule_Engine detects an unsafe pin usage.
4. THE test suite SHALL include at least one fast-check property test verifying that for any two components sharing the same I2C address, the Rule_Engine always produces an `i2c_conflict` finding.
5. THE test suite SHALL include at least one fast-check property test verifying that Available_Quantity computed from an arbitrary sequence of Stock_Ledger entries equals the arithmetic sum of all quantity_delta values.
6. WHEN `vitest --run` is executed, THE test suite SHALL complete without failures.
