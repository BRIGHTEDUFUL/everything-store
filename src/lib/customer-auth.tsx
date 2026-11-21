import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { m, q, api } from "@/lib/admin-api";

export type Customer = {
  _id: string;
  email: string;
  name: string;
  phone: string;
  address: string;
  city: string;
  tags?: string[];
};

type Ctx = {
  customer: Customer | null;
  token: string;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  signup: (email: string, name: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
};

const AuthCtx = createContext<Ctx | null>(null);

export function CustomerAuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState(() =>
    typeof window !== "undefined" ? localStorage.getItem("customerToken") ?? "" : ""
  );
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!token) {
      setCustomer(null);
      return;
    }
    setLoading(true);
    q(api.customerAuth.me, { token })
      .then((c) => setCustomer(c as Customer | null))
      .catch(() => setCustomer(null))
      .finally(() => setLoading(false));
  }, [token]);

  async function login(email: string, password: string) {
    const t = (await m(api.customerAuth.login, { email, password })) as string;
    localStorage.setItem("customerToken", t);
    setToken(t);
  }

  async function signup(email: string, name: string, password: string) {
    const t = (await m(api.customerAuth.signup, { email, name, password })) as string;
    localStorage.setItem("customerToken", t);
    setToken(t);
  }

  async function logout() {
    if (token) await m(api.customerAuth.logout, { token }).catch(() => {});
    localStorage.removeItem("customerToken");
    setToken("");
    setCustomer(null);
  }

  return (
    <AuthCtx.Provider value={{ customer, token, loading, login, signup, logout }}>
      {children}
    </AuthCtx.Provider>
  );
}

export const useCustomerAuth = () => {
  const c = useContext(AuthCtx);
  if (!c) throw new Error("No CustomerAuthProvider");
  return c;
};
