import { useEffect, useState } from "react";
import { ImagePlus } from "lucide-react";
import { api, m, q, uploadPhoto, type ArgsOf } from "@/lib/admin-api";
import type { Run, SettingsFull } from "./types";
import { clean, defaultSettings, errMsg } from "./types";
import {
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
  const [s, setS] = useState<SettingsFull>(defaultSettings);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    let live = true;
    q(api.settings.get, {})
      .then((r: SettingsFull | null) => {
        if (live && r) setS((prev) => ({ ...prev, ...r }));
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
            await m(api.settings.update, {
              key: k,
              ...clean(s as unknown as Record<string, unknown>),
            } as ArgsOf<typeof api.settings.update>);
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
          <div className="grid gap-3 sm:grid-cols-2">
            <label className={labelCls}>
              Free shipping from (GH₵)
              <input
                type="number"
                step="any"
                value={s.freeShipping}
                onChange={(e) => set("freeShipping", Number(e.target.value))}
                className={inputCls}
              />
            </label>
            <label className={labelCls}>
              Flat shipping fee (GH₵)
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

        {err && <p className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">{err}</p>}

        <div className="flex justify-end">
          <button type="submit" disabled={busy} className={btnCls}>
            Save settings
          </button>
        </div>
      </form>
    </Panel>
  );
}
