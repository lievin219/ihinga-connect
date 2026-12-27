import type { Role } from "./api/client";

export interface NavItem {
  to: string;
  labelKey: string;
  descriptionKey?: string;
  /** Who sees it: listed roles, "guest" (signed out only) or every visitor when omitted. */
  roles?: Role[] | "guest";
  /** Shown in the bottom bar on phones. */
  primary?: boolean;
}

// Each feature adds its pages here.
export const navItems: NavItem[] = [
  { to: "/notifications", labelKey: "notifications.title", roles: ["farmer", "customer", "driver", "input_seller", "agronomist", "government_agent", "government", "admin"] },
];

export function visibleItems(role: Role | null) {
  return navItems.filter((item) => {
    if (!item.roles) return true;
    if (item.roles === "guest") return role === null;
    return role !== null && item.roles.includes(role);
  });
}
