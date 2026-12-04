// Shared database types used by the UI.
// Rule-engine types live in src/lib/rules/types.ts.

export interface Component {
  id: string;
  name: string;
  category: string;
  type: "consumable" | "reusable";
  description: string;
  unit: string;
  lab_code: string;
  logic_voltage: number;
  five_v_tolerant: boolean;
  i2c_addresses: string[];
  has_onboard_pullup: boolean;
  interfaces: string[];
  max_current_ma: number | null;
  created_at: string;
}

export interface ComponentWithQty extends Component {
  available_quantity: number;
}

export type AvailabilityStatus = "available" | "partial" | "missing";

export interface Project {
  id: string;
  name: string;
  description: string;
  status: "active" | "completed" | "archived";
  created_at: string;
}

export interface ProjectComponent {
  id: string;
  project_id: string;
  component_id: string;
  required_quantity: number;
}

export interface ProjectComponentDetail {
  id: string;
  project_id: string;
  component_id: string;
  required_quantity: number;
  component: ComponentWithQty;
  status: AvailabilityStatus;
}

export interface DiagnosticRecord {
  id: string;
  board: string;
  components_used: string[];
  pin_config: Record<string, string>;
  code_snippet: string;
  error_description: string;
  gemini_response: GeminiResponse;
  created_at: string;
}

export interface GeminiFinding {
  rule: string;
  severity: "CRITICAL" | "WARNING" | "INFO";
  explanation: string;
}

export interface GeminiResponse {
  findings: GeminiFinding[];
  disclaimer: string;
}

export function availabilityStatus(available: number, required: number): AvailabilityStatus {
  if (available <= 0) return "missing";
  if (available >= required) return "available";
  return "partial";
}
