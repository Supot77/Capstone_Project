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

export async function getRepairById(id) {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("repairs")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) {
    throw new Error(`Supabase getRepairById failed: ${error.message}`);
  }
  return data;
}

export async function listTechnicians() {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("technicians")
    .select("id, name, specialty, line_user_id, is_active, created_at")
    .order("created_at", { ascending: true });

  if (error) {
    throw new Error(`Supabase listTechnicians failed: ${error.message}`);
  }
  return data || [];
}

export async function findActiveTechnicianBySpecialty(specialty) {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("technicians")
    .select("id, name, specialty, line_user_id, is_active")
    .eq("specialty", specialty)
    .eq("is_active", true)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (error) {
    throw new Error(`Supabase findActiveTechnicianBySpecialty failed: ${error.message}`);
  }
  return data;
}

/**
 * Exclusive role-switch helper for demo testing:
 * unbinds caller's line_user_id from other technician rows before binding to target,
 * so a single LINE account tests one technician role at a time cleanly.
 */
export async function switchTechnicianRole({ name, lineUserId }) {
  const cleaned = (name || "").trim();
  const technicians = await listTechnicians();
  const target = technicians.find(
    (t) => t.name === cleaned || (!cleaned.startsWith("ช่าง") && t.name === `ช่าง${cleaned}`)
  );

  if (!target) {
    return { ok: false, reason: "not_found", technicians };
  }
  if (!target.is_active) {
    return { ok: false, reason: "inactive", technician: target, technicians };
  }

  const previousRoles = technicians.filter(
    (t) => t.line_user_id === lineUserId && t.id !== target.id
  );
  const replacedOtherUser = Boolean(target.line_user_id && target.line_user_id !== lineUserId);
  const alreadySameRole = target.line_user_id === lineUserId && previousRoles.length === 0;

  const supabase = getSupabase();
  const nowIso = new Date().toISOString();

  if (previousRoles.length > 0) {
    const { error: clearError } = await supabase
      .from("technicians")
      .update({ line_user_id: null, updated_at: nowIso })
      .eq("line_user_id", lineUserId)
      .neq("id", target.id);

    if (clearError) {
      throw new Error(`Supabase switchTechnicianRole clear failed: ${clearError.message}`);
    }
  }

  const { data: updated, error: bindError } = await supabase
    .from("technicians")
    .update({ line_user_id: lineUserId, updated_at: nowIso })
    .eq("id", target.id)
    .select("id, name, specialty, line_user_id, is_active")
    .single();

  if (bindError) {
    throw new Error(`Supabase switchTechnicianRole bind failed: ${bindError.message}`);
  }

  return {
    ok: true,
    technician: updated,
    previousRoles,
    replacedOtherUser,
    alreadySameRole,
  };
}

export async function unlinkTechnicianLineUser(lineUserId) {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("technicians")
    .update({ line_user_id: null, updated_at: new Date().toISOString() })
    .eq("line_user_id", lineUserId)
    .select("id, name, specialty");

  if (error) {
    throw new Error(`Supabase unlinkTechnicianLineUser failed: ${error.message}`);
  }
  return data || [];
}

export async function updateRepairNotification({
  id,
  technicianId,
  notifyStatus,
  notifiedAt = null,
}) {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("repairs")
    .update({
      assigned_technician_id: technicianId || null,
      notify_status: notifyStatus,
      notified_at: notifiedAt,
    })
    .eq("id", id)
    .select()
    .single();

  if (error) {
    throw new Error(`Supabase updateRepairNotification failed: ${error.message}`);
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
