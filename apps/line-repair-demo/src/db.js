import { createClient } from "@supabase/supabase-js";
import crypto from "node:crypto";

let cachedSupabase = null;
export function getSupabase() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  }
  if (!cachedSupabase) {
    cachedSupabase = createClient(url, key, {
      auth: { persistSession: false },
    });
  }
  return cachedSupabase;
}

function generateTicketCode() {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const randPart = crypto.randomBytes(2).toString("hex").toUpperCase();
  return `REP-${datePart}-${randPart}`;
}

export async function createDraftRepair({
  lineGroupId,
  lineUserId,
  maskedText,
  extracted,
}) {
  const supabase = getSupabase();
  const ticketCode = generateTicketCode();

  const { data, error } = await supabase
    .from("repairs")
    .insert({
      ticket_code: ticketCode,
      line_group_id: lineGroupId || null,
      line_user_id: lineUserId,
      masked_text: maskedText,
      category: extracted.category,
      location: extracted.location,
      urgency: extracted.urgency,
      summary: extracted.summary,
      is_dangerous: Boolean(extracted.is_dangerous),
      status: "DRAFT",
    })
    .select()
    .single();

  if (error) {
    throw new Error(`Supabase insert failed: ${error.message}`);
  }
  return data;
}

export async function confirmRepair(id) {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("repairs")
    .update({
      status: "OPEN",
      confirmed_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("status", "DRAFT")
    .select()
    .maybeSingle();

  if (error) {
    throw new Error(`Supabase confirm failed: ${error.message}`);
  }
  return data;
}

export async function cancelRepair(id) {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("repairs")
    .update({ status: "CANCELLED" })
    .eq("id", id)
    .eq("status", "DRAFT")
    .select()
    .maybeSingle();

  if (error) {
    throw new Error(`Supabase cancel failed: ${error.message}`);
  }
  return data;
}
