import type { Role } from "./api/client";
import type { IconName } from "./components/Icon";

export interface NavItem {
  to: string;
  labelKey: string;
  descriptionKey?: string;
  icon: IconName;
  /** Who sees it: listed roles, "guest" (signed out only) or every visitor when omitted. */
  roles?: Role[] | "guest";
  /** Shown in the bottom bar on phones: for everyone who sees it, or only for the listed roles. */
  primary?: boolean | Role[];
}

// Each feature adds its pages here.
export const SIGNED_IN: Role[] = [
  "farmer", "customer", "driver", "input_seller", "agronomist", "government_agent", "government", "admin",
];

export const navItems: NavItem[] = [
  { to: "/admin", labelKey: "admin.title", icon: "shield", descriptionKey: "admin.description", roles: ["admin"], primary: true },
  { to: "/stats", labelKey: "admin.stats", icon: "chart", descriptionKey: "admin.statsDescription", roles: ["admin", "government"], primary: ["government"] },
  { to: "/inputs", labelKey: "inputs.title", icon: "sprout", descriptionKey: "inputs.description", primary: true, roles: ["farmer"] },
  { to: "/inputs/shop", labelKey: "inputs.sellerProfileTitle", icon: "store", descriptionKey: "inputs.sellerProfileDescription", roles: ["input_seller"], primary: true },
  { to: "/inputs/group-orders", labelKey: "inputs.ordersTitle", icon: "clipboard", descriptionKey: "inputs.sellerOrdersDescription", roles: ["input_seller"], primary: true },
  { to: "/inputs/group-orders", labelKey: "inputs.ordersTitle", icon: "clipboard", descriptionKey: "inputs.ordersDescription", roles: ["farmer"] },
  { to: "/market/mine", labelKey: "market.mineTitle", icon: "basket", descriptionKey: "market.mineDescription", roles: ["farmer"], primary: true },
  { to: "/advice", labelKey: "advice.title", icon: "book", descriptionKey: "advice.description", primary: ["farmer"] },
  { to: "/market", labelKey: "market.title", icon: "market", descriptionKey: "market.description", primary: ["customer", "driver", "government", "government_agent"] },
  { to: "/orders", labelKey: "orders.title", icon: "cart", descriptionKey: "orders.description", roles: ["customer", "farmer"], primary: true },
  { to: "/transport/jobs", labelKey: "transport.jobsTitle", icon: "truck", descriptionKey: "transport.jobsDescription", roles: ["driver"], primary: true },
  { to: "/transport/profile", labelKey: "transport.profileTitle", icon: "idCard", descriptionKey: "transport.profileDescription", roles: ["driver"], primary: true },
  { to: "/inputs", labelKey: "inputs.title", icon: "sprout", descriptionKey: "inputs.description", roles: "guest" },
  { to: "/inputs/manage", labelKey: "inputs.manageTitle", icon: "store", descriptionKey: "inputs.manageDescription", roles: ["admin", "government", "government_agent"] },
  { to: "/verify", labelKey: "verify.title", icon: "verified", descriptionKey: "verify.description", roles: ["farmer", "customer", "input_seller", "agronomist"] },
  { to: "/verify", labelKey: "verify.title", icon: "verified", descriptionKey: "verify.description", roles: "guest" },
  { to: "/verify/reports/mine", labelKey: "verify.myReports", icon: "flag", descriptionKey: "verify.myReportsDescription", roles: ["farmer", "customer"] },
  { to: "/verify/reports", labelKey: "verify.reportsTitle", icon: "flag", descriptionKey: "verify.reportsDescription", roles: ["admin", "government", "government_agent"], primary: true },
  { to: "/verify/manage", labelKey: "verify.manageTitle", icon: "verified", descriptionKey: "verify.manageDescription", roles: ["admin", "government"] },
  { to: "/advice/questions", labelKey: "advice.myQuestions", icon: "chat", descriptionKey: "advice.questionsDescription", roles: ["farmer"] },
  { to: "/advice/pests", labelKey: "pests.title", icon: "bug", descriptionKey: "pests.description", roles: ["farmer"] },
  { to: "/advice/pests/queue", labelKey: "pests.queue", icon: "bug", descriptionKey: "pests.queueDescription", roles: ["agronomist", "government_agent", "admin"], primary: ["agronomist"] },
  { to: "/advice/plantings", labelKey: "advice.plantings", icon: "calendar", descriptionKey: "advice.plantingsDescription", roles: ["farmer"] },
  { to: "/advice/questions", labelKey: "advice.queue", icon: "chat", descriptionKey: "advice.queueDescription", roles: ["agronomist", "government_agent", "admin"], primary: true },
  { to: "/advice/manage", labelKey: "advice.manageTitle", icon: "book", descriptionKey: "advice.manageDescription", roles: ["agronomist", "admin"], primary: ["agronomist"] },
  { to: "/farm", labelKey: "farm.title", icon: "barn", descriptionKey: "farm.description", roles: ["farmer"] },
  { to: "/cooperatives", labelKey: "coop.title", icon: "users", descriptionKey: "coop.description", roles: ["farmer", "admin"] },
  { to: "/market/prices", labelKey: "market.pricesTitle", icon: "trend", descriptionKey: "market.pricesDescription" },
  { to: "/market/alerts", labelKey: "alerts.title", icon: "bellRing", descriptionKey: "alerts.description", roles: ["farmer", "customer"] },
  { to: "/market/requests", labelKey: "market.requestsTitle", icon: "clipboard", descriptionKey: "market.requestsDescription", roles: ["farmer", "customer", "admin"] },
  { to: "/payments", labelKey: "payments.title", icon: "wallet", descriptionKey: "payments.description", roles: ["farmer", "customer", "driver"] },
  { to: "/disputes", labelKey: "trust.disputesTitle", icon: "scale", roles: ["farmer", "customer", "driver"] },
  { to: "/inbox", labelKey: "inbox.title", icon: "inbox", descriptionKey: "inbox.description", roles: ["farmer", "customer"] },
  { to: "/notifications", labelKey: "notifications.title", icon: "bell", roles: SIGNED_IN },
];

export function isPrimary(item: NavItem, role: Role | null) {
  return item.primary === true || (Array.isArray(item.primary) && role !== null && item.primary.includes(role));
}

export function visibleItems(role: Role | null) {
  return navItems.filter((item) => {
    if (!item.roles) return true;
    if (item.roles === "guest") return role === null;
    return role !== null && item.roles.includes(role);
  });
}
