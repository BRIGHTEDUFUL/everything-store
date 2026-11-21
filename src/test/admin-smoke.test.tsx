import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { emptyData } from "@/components/admin/types";
import Suppliers from "@/components/admin/Suppliers";
import Analytics from "@/components/admin/Analytics";
import ActivityLog from "@/components/admin/ActivityLog";

vi.mock("@/lib/admin-api", () => ({
  api: {},
  q: vi.fn(() => Promise.resolve({})),
  m: vi.fn(() => Promise.resolve(undefined)),
}));

const run = vi.fn(async (f: () => Promise<unknown>) => {
  await f();
  return true;
});

describe("admin panel smoke renders", () => {
  it("renders Suppliers empty state", () => {
    render(<Suppliers data={emptyData as any} k="k" run={run as any} />);
    expect(screen.getByText(/No suppliers/i)).toBeInTheDocument();
  });

  it("renders Analytics", () => {
    render(<Analytics k="k" />);
    expect(screen.getByText(/Analytics/i)).toBeInTheDocument();
  });

  it("renders ActivityLog empty state", () => {
    render(<ActivityLog k="k" audit={[]} />);
    expect(screen.getByText(/No activity yet/i)).toBeInTheDocument();
  });
});