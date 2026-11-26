import { useEffect, useState } from "react";
import { ImagePlus, KeyRound, ShieldCheck } from "lucide-react";
import { api, m, q, uploadPhoto, type ArgsOf } from "@/lib/admin-api";
import { CURRENCIES, getCurrencyByCode } from "@/lib/currencies";
import { useCurrency } from "@/lib/currency-context";
import type { Run, SettingsFull } from "./types";
import { clean, defaultSettings, errMsg } from "./types";
import {
  Badge,
  btnAltCls,
  btnCls,
  cardCls,
  ImagePreview,
  inputCls,
  labelCls,
  Panel,
  textareaCls,
} from "./ui";

export default function Settings({ k, run }: { k: string; run: Run }) {
  const { refresh: refreshCurrency } = useCurrency();
  const [s, setS] = useState<SettingsFull>(defaultSettings);
  const [hasCustomOwnerKey, setHasCustomOwnerKey] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  // Admin email & password form
  const [adminEmail, setAdminEmail] = useState(() =>
    typeof window !== "undefined"
      ? sessionStorage.getItem("adminEmail") || "admin@everydaystore.com"
      : "admin@everydaystore.com",
  );
  const [newAdminEmail, setNewAdminEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [pwErr, setPwErr] = useState("");

  // Owner Key form
  const [newOwnerKey, setNewOwnerKey] = useState("");
  const [confirmOwnerKey, setConfirmOwnerKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [keyErr, setKeyErr] = useState("");

  useEffect(() => {
    let live = true;
    q(api.settings.get, {})
      .then((r: (SettingsFull & { hasCustomOwnerKey?: boolean }) | null) => {
        if (live && r) {
          setHasCustomOwnerKey(Boolean(r.hasCustomOwnerKey));
          setS((prev) => ({ ...prev, ...r }));
        }
      })
      .catch((e) => {
        if (live) setErr(errMsg(e));
      });
    return () => {
      live = false;
    };
  }, []);

  const set = <K extends keyof SettingsFull>(key: K, value: SettingsFull[K]) =>
    setS((prev) => ({ ...prev, [key]: value }));

  async function uploadLogo(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setErr("");
    try {
      set("logo", await uploadPhoto(k, file));
    } catch (e) {
      setErr(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel title="Settings" subtitle="Store identity, shipping, payments and opening hours">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void run(async () => {
            const raw = s as unknown as Record<string, unknown>;
            const { _id, _creationTime, hasCustomOwnerKey: _ignoredFlag, ownerKeyHash: _ignoredHash, ...rest } = raw;
            void _id;
            void _creationTime;
            void _ignoredFlag;
            void _ignoredHash;
            await m(api.settings.update, {
              key: k,
              ...clean(rest),
            } as ArgsOf<typeof api.settings.update>);
            refreshCurrency();
          }, "Settings saved");
        }}
        className="max-w-3xl space-y-5"
      >
        <div className={`${cardCls} space-y-4 p-6`}>
          <h3 className="font-display text-2xl">Store identity</h3>
          <div className="flex flex-wrap items-start gap-4">
            <ImagePreview src={s.logo} alt="Store logo" className="h-24 w-24" />
            <div className="min-w-56 flex-1 space-y-2">
              <label className={labelCls}>
                Logo URL
                <input
                  value={s.logo ?? ""}
                  onChange={(e) => set("logo", e.target.value)}
                  className={inputCls}
                  placeholder="https://… or leave blank"
                />
              </label>
              <label className={`${btnAltCls} cursor-pointer`}>
                <ImagePlus className="h-4 w-4" /> {busy ? "Uploading…" : "Upload logo"}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  disabled={busy}
                  onChange={(e) => void uploadLogo(e.target.files?.[0])}
                />
              </label>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className={labelCls}>
              Store name
              <input
                value={s.storeName}
                onChange={(e) => set("storeName", e.target.value)}
                className={inputCls}
              />
            </label>
            <label className={labelCls}>
              Top banner
              <input
                value={s.banner}
                onChange={(e) => set("banner", e.target.value)}
                className={inputCls}
              />
            </label>
          </div>
          <label className={labelCls}>
            Announcement
            <textarea
              value={s.announcement ?? ""}
              onChange={(e) => set("announcement", e.target.value)}
              className={textareaCls}
              placeholder="A short announcement shown to shoppers"
            />
          </label>
          <div className="flex flex-wrap gap-6">
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={s.open}
                onChange={(e) => set("open", e.target.checked)}
                className="h-4 w-4 accent-[var(--accent)]"
              />
              Shop is open
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={Boolean(s.maintenanceMode)}
                onChange={(e) => set("maintenanceMode", e.target.checked)}
                className="h-4 w-4 accent-[var(--accent)]"
              />
              Maintenance mode
            </label>
          </div>
        </div>

        <div className={`${cardCls} space-y-4 p-6`}>
          <h3 className="font-display text-2xl">Pricing & shipping</h3>
          {(() => {
            const activeCur = getCurrencyByCode(s.currency);
            return (
              <div className="space-y-2">
                <label className={labelCls}>
                  Store currency
                  <select
                    value={activeCur.code}
                    onChange={(e) => {
                      const next = getCurrencyByCode(e.target.value);
                      setS((prev) => ({
                        ...prev,
                        currency: next.code,
                        currencySymbol: next.symbol,
                        currencyDecimals: next.decimals,
                      }));
                    }}
                    className={inputCls}
                  >
                    {CURRENCIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.code} — {c.name} ({c.symbol.trim()})
                      </option>
                    ))}
                  </select>
                </label>
                <p className="text-xs text-muted-foreground">
                  Preview: {activeCur.symbol}1,250{activeCur.decimals > 0 ? `.${"0".repeat(activeCur.decimals)}` : ""}
                  {!activeCur.paystackSupported && (
                    <span className="ml-2 text-amber-600 dark:text-amber-400">
                      · Note: Paystack does not support {activeCur.code}; use manual payment methods or a Paystack-supported currency.
                    </span>
                  )}
                </p>
              </div>
            );
          })()}
          <div className="grid gap-3 sm:grid-cols-2">
            <label className={labelCls}>
              Free shipping from ({s.currencySymbol || getCurrencyByCode(s.currency).symbol})
              <input
                type="number"
                step="any"
                value={s.freeShipping}
                onChange={(e) => set("freeShipping", Number(e.target.value))}
                className={inputCls}
              />
            </label>
            <label className={labelCls}>
              Flat shipping fee ({s.currencySymbol || getCurrencyByCode(s.currency).symbol})
              <input
                type="number"
                step="any"
                value={s.shippingFee ?? 50}
                onChange={(e) => set("shippingFee", Number(e.target.value))}
                className={inputCls}
              />
            </label>
            <label className={labelCls}>
              Tax rate (%)
              <input
                type="number"
                step="any"
                min="0"
                max="100"
                value={(s.taxRate ?? 0) * 100}
                onChange={(e) => set("taxRate", Number(e.target.value) / 100)}
                className={inputCls}
              />
            </label>
            <label className={labelCls}>
              Default low-stock warning
              <input
                type="number"
                value={s.lowStockDefault}
                onChange={(e) => set("lowStockDefault", Number(e.target.value))}
                className={inputCls}
              />
            </label>
          </div>
        </div>

        <div className={`${cardCls} space-y-4 p-6`}>
          <h3 className="font-display text-2xl">Manual payment details</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className={labelCls}>
              MTN MoMo number
              <input
                value={s.momoMtn ?? ""}
                onChange={(e) => set("momoMtn", e.target.value)}
                className={inputCls}
              />
            </label>
            <label className={labelCls}>
              Telecel Cash number
              <input
                value={s.momoTelecel ?? ""}
                onChange={(e) => set("momoTelecel", e.target.value)}
                className={inputCls}
              />
            </label>
            <label className={labelCls}>
              AirtelTigo Money number
              <input
                value={s.momoAirteltigo ?? ""}
                onChange={(e) => set("momoAirteltigo", e.target.value)}
                className={inputCls}
              />
            </label>
            <label className={labelCls}>
              WhatsApp support number (e.g. 233...)
              <input
                value={s.whatsapp ?? ""}
                onChange={(e) => set("whatsapp", e.target.value)}
                className={inputCls}
                placeholder="233200000000"
              />
            </label>
          </div>
          <label className={labelCls}>
            Bank details (account name, number, bank)
            <textarea
              value={s.bankDetails ?? ""}
              onChange={(e) => set("bankDetails", e.target.value)}
              className={textareaCls}
            />
          </label>
          <label className={labelCls}>
            Cash on Delivery note
            <textarea
              value={s.codNote ?? ""}
              onChange={(e) => set("codNote", e.target.value)}
              className={textareaCls}
            />
          </label>
        </div>

        <div className={`${cardCls} space-y-4 p-6`}>
          <div>
            <h3 className="font-display text-2xl">Social media links</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Add your social profile URLs. Any link left blank will be hidden across the storefront.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className={labelCls}>
              Instagram URL
              <input
                value={s.instagram ?? ""}
                onChange={(e) => set("instagram", e.target.value)}
                className={inputCls}
                placeholder="https://instagram.com/akomamarket"
              />
            </label>
            <label className={labelCls}>
              TikTok URL
              <input
                value={s.tiktok ?? ""}
                onChange={(e) => set("tiktok", e.target.value)}
                className={inputCls}
                placeholder="https://tiktok.com/@akomamarket"
              />
            </label>
            <label className={labelCls}>
              Facebook URL
              <input
                value={s.facebook ?? ""}
                onChange={(e) => set("facebook", e.target.value)}
                className={inputCls}
                placeholder="https://facebook.com/akomamarket"
              />
            </label>
            <label className={labelCls}>
              X (Twitter) URL
              <input
                value={s.twitter ?? ""}
                onChange={(e) => set("twitter", e.target.value)}
                className={inputCls}
                placeholder="https://x.com/akomamarket"
              />
            </label>
            <label className={labelCls}>
              YouTube URL
              <input
                value={s.youtube ?? ""}
                onChange={(e) => set("youtube", e.target.value)}
                className={inputCls}
                placeholder="https://youtube.com/@akomamarket"
              />
            </label>
          </div>
        </div>

        <div className={`${cardCls} space-y-4 p-6`}>
          <h3 className="font-display text-2xl">Notifications</h3>
          <label className={labelCls}>
            Order & low-stock alert email
            <input
              type="email"
              value={s.alertEmail ?? ""}
              onChange={(e) => set("alertEmail", e.target.value)}
              className={inputCls}
              placeholder="owner@akomamarket.com"
            />
          </label>
        </div>

        {err && <p className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">{err}</p>}

        <div className="flex justify-end">
          <button type="submit" disabled={busy} className={btnCls}>
            Save settings
          </button>
        </div>
      </form>

      {/* Admin Security: Change Password / Email & Owner Key */}
      <div className="mt-8 max-w-3xl space-y-5">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setPwErr("");
            if (newPassword.length < 8) {
              setPwErr("Password must be at least 8 characters.");
              return;
            }
            if (newPassword !== confirmPassword) {
              setPwErr("Passwords do not match.");
              return;
            }
            const ok = await run(async () => {
              const res = await m(api.admin.changePassword, {
                key: k,
                currentEmail: adminEmail.trim(),
                newEmail: newAdminEmail.trim() || undefined,
                newPassword,
              });
              if (res?.email) {
                setAdminEmail(res.email);
                if (typeof window !== "undefined") {
                  sessionStorage.setItem("adminEmail", res.email);
                }
              }
            }, "Admin password updated");
            if (ok) {
              setNewAdminEmail("");
              setNewPassword("");
              setConfirmPassword("");
            }
          }}
          className={`${cardCls} space-y-4 p-6`}
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="flex items-center gap-2 font-display text-2xl">
                <KeyRound className="h-5 w-5 text-accent" /> Admin Login Credentials
              </h3>
              <p className="mt-1 text-xs text-muted-foreground">
                Change your Admin Console email or password. Updating this overrides the default password.
              </p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className={labelCls}>
              Current admin email
              <input
                type="email"
                required
                value={adminEmail}
                onChange={(e) => setAdminEmail(e.target.value)}
                className={inputCls}
                placeholder="admin@everydaystore.com"
              />
            </label>
            <label className={labelCls}>
              New admin email (optional)
              <input
                type="email"
                value={newAdminEmail}
                onChange={(e) => setNewAdminEmail(e.target.value)}
                className={inputCls}
                placeholder="Leave blank to keep current"
              />
            </label>
            <label className={labelCls}>
              <span className="flex items-center justify-between">
                <span>New password (min 8 chars)</span>
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  className="text-[11px] text-accent hover:underline"
                >
                  {showPw ? "Hide" : "Show"}
                </button>
              </span>
              <input
                type={showPw ? "text" : "password"}
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className={inputCls}
                placeholder="Enter new password"
              />
            </label>
            <label className={labelCls}>
              Confirm new password
              <input
                type={showPw ? "text" : "password"}
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className={inputCls}
                placeholder="Re-enter new password"
              />
            </label>
          </div>

          {pwErr && <p className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">{pwErr}</p>}

          <div className="flex justify-end">
            <button type="submit" className={btnCls}>
              Update Admin Password
            </button>
          </div>
        </form>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setKeyErr("");
            if (newOwnerKey.trim().length < 8) {
              setKeyErr("Owner key must be at least 8 characters.");
              return;
            }
            if (newOwnerKey !== confirmOwnerKey) {
              setKeyErr("Owner keys do not match.");
              return;
            }
            const ok = await run(async () => {
              await m(api.admin.changeOwnerKey, {
                key: k,
                newOwnerKey: newOwnerKey.trim(),
              });
              setHasCustomOwnerKey(true);
            }, "Owner key updated");
            if (ok) {
              setNewOwnerKey("");
              setConfirmOwnerKey("");
            }
          }}
          className={`${cardCls} space-y-4 p-6`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="flex items-center gap-2 font-display text-2xl">
                <ShieldCheck className="h-5 w-5 text-accent" /> Owner Key
              </h3>
              <p className="mt-1 text-xs text-muted-foreground">
                Set a custom private Owner Key for quick sign-in. Once set, the default fallback key is disabled.
              </p>
            </div>
            <Badge tone={hasCustomOwnerKey ? "success" : "warn"}>
              {hasCustomOwnerKey ? "Custom Key Active" : "Default Key Active"}
            </Badge>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className={labelCls}>
              <span className="flex items-center justify-between">
                <span>New Owner Key (min 8 chars)</span>
                <button
                  type="button"
                  onClick={() => setShowKey((v) => !v)}
                  className="text-[11px] text-accent hover:underline"
                >
                  {showKey ? "Hide" : "Show"}
                </button>
              </span>
              <input
                type={showKey ? "text" : "password"}
                required
                minLength={8}
                value={newOwnerKey}
                onChange={(e) => setNewOwnerKey(e.target.value)}
                className={inputCls}
                placeholder="Enter custom owner key"
              />
            </label>
            <label className={labelCls}>
              Confirm Owner Key
              <input
                type={showKey ? "text" : "password"}
                required
                minLength={8}
                value={confirmOwnerKey}
                onChange={(e) => setConfirmOwnerKey(e.target.value)}
                className={inputCls}
                placeholder="Re-enter owner key"
              />
            </label>
          </div>

          {keyErr && <p className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">{keyErr}</p>}

          <div className="flex justify-end">
            <button type="submit" className={btnAltCls}>
              Update Owner Key
            </button>
          </div>
        </form>
      </div>
    </Panel>
  );
}
