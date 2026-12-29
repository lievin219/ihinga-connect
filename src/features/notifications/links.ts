import type { Role } from "../../api/client";

export type NotificationData = Record<string, string | undefined> | null;

/** Where a notification leads, based on the ids the API puts in its data. */
export function notificationLink(data: NotificationData, role: Role): string | null {
  if (!data) return null;
  if (data.transportJobId && role === "driver") return `/transport/jobs/${data.transportJobId}`;
  // Drivers cannot open order pages: new and urgent loads lead to the job list.
  if (data.groupOrderId && role === "driver") return "/transport/jobs";
  if (data.driverUserId) return role === "admin" ? "/admin/drivers" : `/people/${data.driverUserId}`;
  if (data.inquiryId) return `/inbox/${data.inquiryId}`;
  if (data.disputeId) return `/disputes/${data.disputeId}`;
  if (data.groupOrderId) return `/orders/${data.groupOrderId}`;
  if (data.inputGroupOrderId) return `/inputs/group-orders/${data.inputGroupOrderId}`;
  if (data.questionId) return `/advice/questions/${data.questionId}`;
  if (data.counterfeitReportId) return role === "farmer" || role === "customer" ? "/verify/reports/mine" : "/verify/reports";
  if (data.pestAlertId) return "/advice/pests";
  if (data.pestReportId) return role === "farmer" ? "/advice/pests" : "/advice/pests/queue";
  if (data.plantingId) return "/advice/plantings";
  if (data.listingId) return `/market/listings/${data.listingId}`;
  if (data.priceAlertId) return "/market/prices";
  return null;
}
