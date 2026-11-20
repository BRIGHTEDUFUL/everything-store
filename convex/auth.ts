// The owner key lives in the Convex dashboard as the ADMIN_KEY environment variable.
// The assertion itself (raw key or signed session token) lives in ./admin_auth.
export { assertOwner, assertAdmin } from "./admin_auth";
