/**
 * Route confirmed (OPEN) repair tickets to the matching active technician
 * by loading the latest repair record and technician row from Supabase.
 */
export async function dispatchRepairToTechnician(repairId, deps) {
  const {
    getRepairById,
    findActiveTechnicianBySpecialty,
    updateRepairNotification,
    pushMessage,
    buildAlertMessage,
    now = () => new Date().toISOString(),
    logger = console,
  } = deps;

  const repair = await getRepairById(repairId);
  if (!repair) {
    return { status: "MISSING_REPAIR", repair: null, technician: null };
  }

  // Safety guard: never notify technicians for DRAFT or CANCELLED tickets.
  if (repair.status !== "OPEN") {
    return { status: "SKIPPED_NOT_OPEN", repair, technician: null };
  }

  const technician = await findActiveTechnicianBySpecialty(repair.category);
  if (!technician) {
    await updateRepairNotification({
      id: repair.id,
      technicianId: null,
      notifyStatus: "UNASSIGNED",
      notifiedAt: null,
    });
    return { status: "UNASSIGNED", repair, technician: null };
  }

  if (!technician.line_user_id) {
    await updateRepairNotification({
      id: repair.id,
      technicianId: technician.id,
      notifyStatus: "PENDING",
      notifiedAt: null,
    });
    return { status: "PENDING", repair, technician };
  }

  try {
    await pushMessage({
      to: technician.line_user_id,
      messages: [buildAlertMessage(repair, technician)],
    });
    const notifiedAt = now();
    await updateRepairNotification({
      id: repair.id,
      technicianId: technician.id,
      notifyStatus: "SENT",
      notifiedAt,
    });
    return { status: "SENT", repair, technician, notifiedAt };
  } catch (err) {
    logger.error?.("Technician push alert failed:", err);
    await updateRepairNotification({
      id: repair.id,
      technicianId: technician.id,
      notifyStatus: "FAILED",
      notifiedAt: null,
    });
    return {
      status: "FAILED",
      repair,
      technician,
      error: err?.message || "Push failed",
    };
  }
}
