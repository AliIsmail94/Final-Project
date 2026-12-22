// Row -> JSON shapes used by the API contract. password_hash is never part of any of them.
const userDto = (r) => ({
  id: r.user_id, fullName: r.full_name, email: r.email, phone: r.phone, role: r.role,
  entityId: r.entity_id, entityName: r.entity_name || null, notifyGate: !!r.notify_gate,
});
const vehicleDto = (r) => ({
  id: r.vehicle_id, userId: r.user_id, plateNumber: r.plate_number, makeModel: r.make_model, color: r.color,
  status: r.status, rejectionReason: r.rejection_reason, createdAt: r.created_at,
  ...(r.full_name !== undefined && { ownerName: r.full_name, ownerEmail: r.email }),
});
const notificationDto = (r) => ({
  id: r.notification_id, type: r.type, title: r.title, body: r.message, isRead: !!r.is_read, createdAt: r.sent_at,
});
module.exports = { userDto, vehicleDto, notificationDto };
