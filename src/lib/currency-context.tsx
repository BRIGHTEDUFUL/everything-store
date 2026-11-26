import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { api, q } from "@/lib/admin-api";
import { DEFAULT_CURRENCY, getCurrencyByCode, type CurrencyOption } from "@/lib/currencies";
import { setActiveCurrency } from "@/lib/products";

export type CurrencyContextValue = CurrencyOption & {
  refresh: () => void;
};

export const CurrencyContext = createContext<CurrencyContextValue>({
  ...DEFAULT_CURRENCY,
  refresh: () => {},
});

export function useCurrency(): CurrencyContextValue {
  return useContext(CurrencyContext);
}

function resolveCurrency(r: {
  currency?: string;
  currencySymbol?: string;
  currencyDecimals?: number;
} | null): CurrencyOption {
  const base = getCurrencyByCode(r?.currency);
  return {
    ...base,
    symbol: r?.currencySymbol || base.symbol,
    decimals: r?.currencyDecimals ?? base.decimals,
  };
}

export function CurrencyProvider({ children }: { children: ReactNode }) {
  const [currency, setCurrency] = useState<CurrencyOption>(DEFAULT_CURRENCY);

  const load = useCallback(() => {
    q(api.settings.get, {})
      .then((r) => {
        if (!r) return;
        const next = resolveCurrency(r);
        setActiveCurrency({
          symbol: next.symbol,
          decimals: next.decimals,
          locale: next.locale,
        });
        setCurrency(next);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <CurrencyContext.Provider value={{ ...currency, refresh: load }}>
      {children}
    </CurrencyContext.Provider>
  );
}
