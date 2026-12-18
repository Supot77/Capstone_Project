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

export async function getResident(lineUserId) {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("residents")
    .select("*")
    .eq("line_user_id", lineUserId)
    .maybeSingle();

  if (error) {
    throw new Error(`Supabase getResident failed: ${error.message}`);
  }
  return data;
}

export async function upsertResidentProfile({
  lineUserId,
  displayName,
  defaultLocation,
}) {
  const supabase = getSupabase();
  const payload = {
    line_user_id: lineUserId,
    pending_repair_text: null,
    pending_group_id: null,
    pending_updated_at: null,
    updated_at: new Date().toISOString(),
  };
  if (displayName) payload.display_name = displayName;
  if (defaultLocation) payload.default_location = defaultLocation;

  const { data, error } = await supabase
    .from("residents")
    .upsert(payload, { onConflict: "line_user_id" })
    .select()
    .single();

  if (error) {
    throw new Error(`Supabase upsertResidentProfile failed: ${error.message}`);
  }
  return data;
}

export async function setPendingRepair({
  lineUserId,
  pendingRepairText,
  pendingGroupId,
}) {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("residents")
    .upsert(
      {
        line_user_id: lineUserId,
        pending_repair_text: pendingRepairText,
        pending_group_id: pendingGroupId || null,
        pending_updated_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
      { onConflict: "line_user_id" }
    )
    .select()
    .single();

  if (error) {
    throw new Error(`Supabase setPendingRepair failed: ${error.message}`);
  }
  return data;
}

export async function clearPendingRepair(lineUserId) {
  const supabase = getSupabase();
  const { error } = await supabase
    .from("residents")
    .update({
      pending_repair_text: null,
      pending_group_id: null,
      pending_updated_at: null,
      updated_at: new Date().toISOString(),
    })
    .eq("line_user_id", lineUserId);

  if (error) {
    throw new Error(`Supabase clearPendingRepair failed: ${error.message}`);
  }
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
