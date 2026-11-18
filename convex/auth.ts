// The owner key lives in the Convex dashboard as the ADMIN_KEY environment variable.
export function assertOwner(key: string) {
  const real = process.env.ADMIN_KEY;
  if (!real) throw new Error("ADMIN_KEY is not set in Convex");
  if (key !== real) throw new Error("Wrong owner key");
}
