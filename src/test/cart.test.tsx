import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

// The cart caps quantities using each product's `stock`. Provide a small,
// deterministic catalogue so the cap logic can be exercised without the network.
vi.mock("@/lib/products-store", () => ({
  CONVEX_URL: "https://mock.convex.cloud",
  useProducts: () => [
    { id: "capped", name: "Capped", category: "Tech", price: 100, image: "", tone: "", blurb: "", stock: 2 },
    { id: "unlimited", name: "Unlimited", category: "Home", price: 250, image: "", tone: "", blurb: "" },
  ],
}));

import { CartProvider, useCart } from "@/lib/cart";

function Probe() {
  const cart = useCart();
  return (
    <div>
      <span data-testid="count">{cart.count}</span>
      <span data-testid="total">{cart.total}</span>
      <span data-testid="lines">{JSON.stringify(cart.lines.map((l) => `${l.id}:${l.qty}`))}</span>
      <button onClick={() => cart.add("capped")}>add-capped</button>
      <button onClick={() => cart.add("unlimited")}>add-unlimited</button>
      <button onClick={() => cart.setQty("capped", 5)}>set-capped-5</button>
      <button onClick={() => cart.setQty("capped", 1)}>set-capped-1</button>
      <button onClick={() => cart.setQty("capped", 0)}>set-capped-0</button>
      <button onClick={() => cart.clear()}>clear</button>
    </div>
  );
}

function renderCart() {
  return render(
    <CartProvider>
      <Probe />
    </CartProvider>,
  );
}

const count = () => screen.getByTestId("count").textContent;
const total = () => screen.getByTestId("total").textContent;
const lines = () => screen.getByTestId("lines").textContent;

describe("CartProvider", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("starts empty", () => {
    renderCart();
    expect(count()).toBe("0");
    expect(total()).toBe("0");
    expect(lines()).toBe("[]");
  });

  it("adds items and accumulates quantity and total", () => {
    renderCart();
    fireEvent.click(screen.getByText("add-capped"));
    fireEvent.click(screen.getByText("add-capped"));
    expect(lines()).toBe('["capped:2"]');
    expect(count()).toBe("2");
    expect(total()).toBe("200");
  });

  it("never adds more than the available stock", () => {
    renderCart();
    for (let i = 0; i < 5; i += 1) fireEvent.click(screen.getByText("add-capped"));
    expect(lines()).toBe('["capped:2"]');
    expect(count()).toBe("2");
  });

  it("allows unlimited quantities when a product has no stock value", () => {
    renderCart();
    for (let i = 0; i < 3; i += 1) fireEvent.click(screen.getByText("add-unlimited"));
    expect(lines()).toBe('["unlimited:3"]');
    expect(total()).toBe("750");
  });

  it("caps setQty at the product stock", () => {
    renderCart();
    fireEvent.click(screen.getByText("add-capped"));
    fireEvent.click(screen.getByText("set-capped-5"));
    expect(lines()).toBe('["capped:2"]');
  });

  it("updates an existing line when setQty is within stock", () => {
    renderCart();
    fireEvent.click(screen.getByText("add-capped"));
    fireEvent.click(screen.getByText("add-capped"));
    fireEvent.click(screen.getByText("set-capped-1"));
    expect(lines()).toBe('["capped:1"]');
    expect(total()).toBe("100");
  });

  it("removes a line when setQty is zero or less", () => {
    renderCart();
    fireEvent.click(screen.getByText("add-capped"));
    fireEvent.click(screen.getByText("set-capped-0"));
    expect(lines()).toBe("[]");
    expect(count()).toBe("0");
  });

  it("clears the whole cart", () => {
    renderCart();
    fireEvent.click(screen.getByText("add-capped"));
    fireEvent.click(screen.getByText("add-unlimited"));
    fireEvent.click(screen.getByText("clear"));
    expect(lines()).toBe("[]");
    expect(count()).toBe("0");
  });

  it("persists lines to localStorage", () => {
    renderCart();
    fireEvent.click(screen.getByText("add-capped"));
    expect(JSON.parse(localStorage.getItem("cart") ?? "[]")).toEqual([{ id: "capped", qty: 1 }]);
  });

  it("restores persisted lines on mount", () => {
    localStorage.setItem("cart", JSON.stringify([{ id: "capped", qty: 2 }]));
    renderCart();
    expect(lines()).toBe('["capped:2"]');
    expect(total()).toBe("200");
  });
});
