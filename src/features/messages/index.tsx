import { inputOrderSections } from "../inputs/InputOrders";
import type { InputOrder } from "../inputs/types";
import { orderSections } from "../orders/OrderPages";
import type { GroupOrder } from "../orders/types";
import { GroupMessages } from "./GroupMessages";

function OrderMessages({ order }: { order: GroupOrder }) {
  // Members only: buyers in the order, the farmer, or admins.
  if (!order.participants || order.status === "cancelled") return null;
  return <GroupMessages context="group_order" id={order.id} />;
}

function InputOrderMessages({ order }: { order: InputOrder }) {
  if ((!order.members && !order.myMembership) || order.status === "cancelled") return null;
  return <GroupMessages context="input_group_order" id={order.id} />;
}

orderSections.push(OrderMessages);
inputOrderSections.push(InputOrderMessages);

export { GroupMessages };
