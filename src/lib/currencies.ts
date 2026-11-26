export type CurrencyOption = {
  code: string;
  symbol: string;
  name: string;
  decimals: number;
  locale: string;
  paystackSupported: boolean;
};

export const CURRENCIES: CurrencyOption[] = [
  { code: "GHS", symbol: "GH₵", name: "Ghana Cedis", decimals: 2, locale: "en-GH", paystackSupported: true },
  { code: "USD", symbol: "$", name: "US Dollar", decimals: 2, locale: "en-US", paystackSupported: true },
  { code: "EUR", symbol: "€", name: "Euro", decimals: 2, locale: "en-IE", paystackSupported: true },
  { code: "GBP", symbol: "£", name: "British Pound", decimals: 2, locale: "en-GB", paystackSupported: true },
  { code: "NGN", symbol: "₦", name: "Nigerian Naira", decimals: 2, locale: "en-NG", paystackSupported: true },
  { code: "KES", symbol: "KSh", name: "Kenyan Shilling", decimals: 2, locale: "en-KE", paystackSupported: true },
  { code: "ZAR", symbol: "R", name: "South African Rand", decimals: 2, locale: "en-ZA", paystackSupported: true },
  { code: "XOF", symbol: "CFA ", name: "West African CFA", decimals: 0, locale: "fr-SN", paystackSupported: false },
];

export const DEFAULT_CURRENCY: CurrencyOption = CURRENCIES[0]!;

export function getCurrencyByCode(code?: string): CurrencyOption {
  if (!code) return DEFAULT_CURRENCY;
  const upper = code.trim().toUpperCase();
  return CURRENCIES.find((c) => c.code === upper) ?? DEFAULT_CURRENCY;
}
