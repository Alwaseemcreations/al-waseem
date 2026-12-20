export const STAGES = [
  ["new_lead", "New lead"],
  ["researching", "Researching"],
  ["message_prepared", "Message prepared"],
  ["awaiting_approval", "Awaiting approval"],
  ["contacted", "Contacted"],
  ["awaiting_response", "Awaiting response"],
  ["responded", "Responded"],
  ["interested", "Interested"],
  ["negotiating", "Negotiating"],
  ["partnership_agreed", "Partnership agreed"],
  ["not_interested", "Not interested"],
] as const;
export type Stage = (typeof STAGES)[number][0];
export const stageLabel = (s: string) => STAGES.find((x) => x[0] === s)?.[1] ?? s;

export interface Agency {
  id: string;
  name: string;
  contact_person: string | null;
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  website: string | null;
  social_links: string | null;
  city: string | null;
  state: string | null;
  country: string;
  services: string[];
  offers_international: boolean | null;
  egypt_interest_signals: string | null;
  source: string;
  source_url: string | null;
  discovered_at: string;
  last_contacted_at: string | null;
  next_follow_up: string | null;
  status: Stage;
  lead_score: number | null;
  score_reason: string | null;
  score_method: string | null;
  notes: string | null;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
}

export interface OutreachMessage {
  id: string;
  agency_id: string;
  channel: "whatsapp" | "email";
  kind: "introduction" | "proposal" | "follow_up" | "reply" | "other";
  recipient: string | null;
  subject: string | null;
  body: string;
  status: "draft" | "awaiting_approval" | "approved" | "rejected" | "sent" | "cancelled";
  approval_id: string | null;
  generated_by: "owner" | "ai";
  ai_rationale: string | null;
  suggested_follow_up_days: number | null;
  sent_at: string | null;
  is_demo: boolean;
  created_at: string;
  agencies?: { name: string; status: string } | null;
}

export interface Approval {
  id: string;
  action_type: string;
  title: string;
  reason: string | null;
  consequences: string | null;
  details: Record<string, unknown>;
  target_table: string | null;
  target_id: string | null;
  fingerprint: string | null;
  status: "pending" | "approved" | "rejected" | "cancelled" | "executed";
  requested_by: string;
  decided_at: string | null;
  decision_note: string | null;
  is_demo: boolean;
  created_at: string;
}

export interface FollowUp {
  id: string;
  agency_id: string;
  due_date: string;
  reason: string | null;
  status: "pending" | "done" | "skipped";
  completed_at: string | null;
  is_demo: boolean;
  created_at: string;
  agencies?: Pick<Agency, "name" | "status" | "phone" | "whatsapp" | "email" | "city"> | null;
}

export interface Communication {
  id: string;
  agency_id: string;
  direction: "outbound" | "inbound" | "note";
  channel: string;
  summary: string;
  occurred_at: string;
  is_demo: boolean;
}

export const VISA_CATEGORIES = [
  ["visa_on_arrival_approval", "Visa on Arrival approval"],
  ["otb_only", "OTB only"],
  ["tourist_sticker", "Tourist sticker visa"],
  ["student", "Student visa"],
  ["business", "Business visa"],
  ["package", "Visa + travel package"],
  ["other", "Other"],
] as const;
export const visaLabel = (s: string) => VISA_CATEGORIES.find((x) => x[0] === s)?.[1] ?? s;

export interface CompetitorPrice {
  id: string;
  competitor_name: string;
  visa_category: string;
  advertised_price: number | null;
  currency: "NGN" | "USD" | "EGP";
  price_basis: "advertised_retail" | "quoted_on_enquiry";
  services_included: string | null;
  otb_mentioned: boolean | null;
  processing_time: string | null;
  source_url: string | null;
  source_description: string | null;
  checked_at: string;
  notes: string | null;
  is_demo: boolean;
}

export interface Settings {
  est_applications_per_partner_month: number | null;
  est_margin_per_application: number | null;
  est_currency: "NGN" | "USD" | "EGP";
  min_days_between_messages: number;
  max_unanswered_follow_ups: number;
  default_follow_up_days: number;
  ai_enabled: boolean;
  ai_daily_request_limit: number;
  ai_monthly_budget_usd: number;
  sender_name: string | null;
  sender_title: string | null;
  business_phone: string | null;
  business_email: string | null;
  business_website: string | null;
}

export interface DashboardStats {
  total: number;
  new_leads_30d: number;
  new_leads: number;
  contacted: number;
  contacted_this_month: number;
  pending_responses: number;
  interested: number;
  partners: number;
  not_interested: number;
  follow_ups_due: number;
  follow_ups_overdue: number;
  approvals_pending: number;
  demo_rows: number;
  by_status: Record<string, number>;
  revenue: null | {
    currency: string;
    per_partner: number;
    partners_monthly: number;
    pipeline_monthly: number;
    applications: number;
    margin: number;
  };
}
