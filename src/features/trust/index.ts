import { listingActions } from "../market/ListingPages";
import { orderSections } from "../orders/OrderPages";
import { ListingTrustLink, OrderTrustSection } from "./TrustPages";

listingActions.push(ListingTrustLink);
orderSections.push(OrderTrustSection);

export { DisputeDetailPage, MyDisputesPage, TrustRecordPage } from "./TrustPages";
