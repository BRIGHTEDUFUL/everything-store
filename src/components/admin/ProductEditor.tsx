import { useState } from "react";
import { ImagePlus, Plus, Trash2 } from "lucide-react";
import { uploadPhoto } from "@/lib/admin-api";
import { useCurrency } from "@/lib/currency-context";
import type { AdminProductFull, CategoryFull, Variant } from "./types";
import { clean, docFields, errMsg, slugify } from "./types";
import {
  btnAltCls,
  btnCls,
  iconBtnCls,
  ImagePreview,
  inputCls,
  labelCls,
  Modal,
  textareaCls,
} from "./ui";

type VariantRow = {
  label: string;
  sku: string;
  priceDelta: string;
  stock: string;
  size: string;
  colour: string;
};

const toRow = (v: Variant): VariantRow => ({
  label: v.label ?? "",
  sku: v.sku ?? "",
  priceDelta: String(v.priceDelta ?? 0),
  stock: String(v.stock ?? 0),
  size: v.attributes?.size ?? "",
  colour: v.attributes?.colour ?? "",
});

const emptyRow: VariantRow = {
  label: "",
  sku: "",
  priceDelta: "0",
  stock: "0",
  size: "",
  colour: "",
};

export default function ProductEditor({
  product,
  categories,
  k,
  onClose,
  onSave,
}: {
  product: AdminProductFull;
  categories: CategoryFull[];
  k: string;
  onClose: () => void;
  onSave: (payload: Record<string, unknown>) => Promise<boolean>;
}) {
  const currency = useCurrency();
  const sym = currency.symbol.trim();
  const [f, setF] = useState<AdminProductFull>(product);
  const [tagsText, setTagsText] = useState((product.tags ?? []).join(", "));
  const [gallery, setGallery] = useState<string[]>(product.images ?? []);
  const [rows, setRows] = useState<VariantRow[]>((product.variants ?? []).map(toRow));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [section, setSection] = useState<"basics" | "pricing" | "media" | "options">("basics");

  const set = <K extends keyof AdminProductFull>(key: K, value: AdminProductFull[K]) =>
    setF((prev) => ({ ...prev, [key]: value }));

  const num = (
    key: "price" | "cost" | "stock" | "lowStock" | "compareAtPrice",
    label: string,
    step = "1",
  ) => (
    <label className={labelCls}>
      {label}
      <input
        type="number"
        step={step}
        value={(f[key] as number | undefined) ?? ""}
        onChange={(e) =>
          set(
            key,
            (e.target.value === ""
              ? undefined
              : Number(e.target.value)) as AdminProductFull[typeof key],
          )
        }
        className={inputCls}
      />
    </label>
  );

  const toggle = (key: "active" | "featured" | "isNew", label: string) => (
    <label className="flex items-center gap-2 text-sm">
      <input
        type="checkbox"
        checked={Boolean(f[key])}
        onChange={(e) => set(key, e.target.checked)}
        className="h-4 w-4 accent-[var(--accent)]"
      />
      {label}
    </label>
  );

  async function upload(file: File | undefined, target: "main" | "gallery") {
    if (!file) return;
    setBusy(true);
    setErr("");
    try {
      const url = await uploadPhoto(k, file);
      if (target === "main") setF((prev) => ({ ...prev, image: url }));
      else setGallery((prev) => [...prev, url]);
    } catch (e) {
      setErr(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  const rowUpdate = (i: number, patch: Partial<VariantRow>) =>
    setRows((prev) => prev.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));

  async function submit() {
    setErr("");
    if (!f.name.trim()) return setErr("Please give the product a name.");
    if (!f.category.trim()) return setErr("Choose or type a category.");

    const variants = rows
      .filter((r) => r.label.trim())
      .map((r) => {
        const attributes = clean({
          size: r.size.trim() || undefined,
          colour: r.colour.trim() || undefined,
        });
        return clean({
          label: r.label.trim(),
          sku: r.sku.trim() || undefined,
          priceDelta: Number(r.priceDelta) || 0,
          stock: Number(r.stock) || 0,
          attributes: Object.keys(attributes).length ? attributes : undefined,
        });
      });

    const payload = clean({
      ...docFields(f),
      ...(f._id ? { id: f._id as any } : {}),
      slug: f.slug.trim() || slugify(f.name),
      name: f.name.trim(),
      category: f.category.trim(),
      blurb: f.blurb ?? "",
      price: Number(f.price) || 0,
      image: f.image ?? "",
      stock: Number(f.stock) || 0,
      images: gallery.filter(Boolean),
      tags: tagsText
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
      variants,
    });

    const ok = await onSave(payload);
    if (ok) onClose();
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={f._id ? "Edit product" : "New product"}
      subtitle="Prices are in Ghana cedis. All fields are private except the shop-facing basics."
      wide
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
        className="space-y-5"
      >
        <div className="flex flex-wrap gap-2 border-b border-border pb-3">
          {(["basics", "pricing", "media", "options"] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setSection(s)}
              className={`rounded-full px-4 py-2 text-sm capitalize transition ${
                section === s ? "bg-primary text-primary-foreground" : "border border-border hover:border-primary"
              }`}
            >
              {s}
            </button>
          ))}
        </div>
        {section === "basics" && (
        <div className="grid gap-3 sm:grid-cols-2">
          <label className={`${labelCls} sm:col-span-2`}>
            Product name
            <input
              required
              value={f.name}
              onChange={(e) => set("name", e.target.value)}
              className={inputCls}
              placeholder="e.g. Halo Wireless Headphones"
            />
          </label>
          <label className={labelCls}>
            Web name
            <input
              value={f.slug}
              onChange={(e) => set("slug", e.target.value)}
              className={inputCls}
              placeholder="Leave blank to auto-fill"
            />
          </label>
          <label className={labelCls}>
            Category
            <select
              value={f.categoryId ?? ""}
              onChange={(e) => {
                const id = e.target.value;
                if (!id) return set("categoryId", undefined);
                const c = categories.find((x) => x._id === id);
                setF((prev) => ({ ...prev, categoryId: id, category: c?.name ?? prev.category }));
              }}
              className={inputCls}
            >
              <option value="">Custom category…</option>
              {categories.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          {!f.categoryId && (
            <label className={`${labelCls} sm:col-span-2`}>
              Custom category name
              <input
                value={f.category}
                onChange={(e) => set("category", e.target.value)}
                className={inputCls}
                placeholder="e.g. Tech"
              />
            </label>
          )}
          <label className={`${labelCls} sm:col-span-2`}>
            Description
            <textarea
              value={f.blurb}
              onChange={(e) => set("blurb", e.target.value)}
              className={textareaCls}
              placeholder="A short, inviting description"
            />
          </label>
        </div>
        )}

        {section === "pricing" && (
        <>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {num("price", `Price (${sym})`)}
          {num("compareAtPrice", `Compare-at price (${sym})`)}
          {num("cost", `Cost (private, ${sym})`)}
          {num("stock", "Stock")}
          {num("lowStock", "Low-stock warning")}
          <label className={labelCls}>
            Product code (SKU)
            <input
              value={f.sku ?? ""}
              onChange={(e) => set("sku", e.target.value || undefined)}
              className={inputCls}
            />
          </label>
        </div>

        <label className={labelCls}>
          Tags
          <input
            value={tagsText}
            onChange={(e) => setTagsText(e.target.value)}
            className={inputCls}
            placeholder="bestseller, gift, new-season"
          />
          <span className="text-[11px] normal-case text-muted-foreground">Comma separated</span>
        </label>

        <div className="flex flex-wrap gap-5 rounded-2xl bg-muted/50 p-4">
          {toggle("active", "Show in shop")}
          {toggle("featured", "Featured")}
          {toggle("isNew", "Mark as new")}
        </div>
        </>
        )}

        {section === "media" && (
        <div className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Photos
          </p>
          <div className="flex flex-wrap items-start gap-4">
            <ImagePreview src={f.image} alt="Product" className="h-24 w-24" />
            <div className="min-w-56 flex-1 space-y-2">
              <label className={labelCls}>
                Main photo URL
                <input
                  value={f.image}
                  onChange={(e) => set("image", e.target.value)}
                  className={inputCls}
                  placeholder="https://…"
                />
              </label>
              <label className={`${btnAltCls} cursor-pointer`}>
                <ImagePlus className="h-4 w-4" /> {busy ? "Uploading…" : "Upload main photo"}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  disabled={busy}
                  onChange={(e) => void upload(e.target.files?.[0], "main")}
                />
              </label>
            </div>
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">Additional photos</p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setGallery((g) => [...g, ""])}
                  className={btnAltCls}
                >
                  <Plus className="h-4 w-4" /> Add URL
                </button>
                <label className={`${btnAltCls} cursor-pointer`}>
                  <ImagePlus className="h-4 w-4" /> Upload
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    disabled={busy}
                    onChange={async (e) => {
                      const files = Array.from(e.target.files ?? []);
                      for (const file of files) await upload(file, "gallery");
                    }}
                  />
                </label>
              </div>
            </div>
            {gallery.length === 0 && (
              <p className="text-xs text-muted-foreground">No additional photos yet.</p>
            )}
            {gallery.map((url, i) => (
              <div key={i} className="flex items-center gap-2">
                <input
                  value={url}
                  onChange={(e) =>
                    setGallery((g) => g.map((u, idx) => (idx === i ? e.target.value : u)))
                  }
                  className={inputCls}
                  placeholder="https://…"
                />
                <button
                  type="button"
                  onClick={() => setGallery((g) => g.filter((_, idx) => idx !== i))}
                  aria-label="Remove photo"
                  className={iconBtnCls}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
        )}

        {section === "options" && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Variants
              </p>
              <p className="text-[11px] text-muted-foreground">
                Each option has its own SKU, price change and stock.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setRows((r) => [...r, { ...emptyRow }])}
              className={btnAltCls}
            >
              <Plus className="h-4 w-4" /> Add option
            </button>
          </div>
          {rows.length === 0 && (
            <p className="text-xs text-muted-foreground">
              No variants — this product has a single price and stock level.
            </p>
          )}
          <div className="space-y-3">
            {rows.map((row, i) => (
              <div
                key={i}
                className="grid gap-2 rounded-2xl border border-border p-3 sm:grid-cols-2 lg:grid-cols-3"
              >
                <label className={labelCls}>
                  Label
                  <input
                    value={row.label}
                    onChange={(e) => rowUpdate(i, { label: e.target.value })}
                    className={inputCls}
                    placeholder="e.g. Large / Red"
                  />
                </label>
                <label className={labelCls}>
                  SKU
                  <input
                    value={row.sku}
                    onChange={(e) => rowUpdate(i, { sku: e.target.value })}
                    className={inputCls}
                  />
                </label>
                <label className={labelCls}>
                  Price change ({sym})
                  <input
                    type="number"
                    step="any"
                    value={row.priceDelta}
                    onChange={(e) => rowUpdate(i, { priceDelta: e.target.value })}
                    className={inputCls}
                  />
                </label>
                <label className={labelCls}>
                  Stock
                  <input
                    type="number"
                    step="1"
                    value={row.stock}
                    onChange={(e) => rowUpdate(i, { stock: e.target.value })}
                    className={inputCls}
                  />
                </label>
                <label className={labelCls}>
                  Size
                  <input
                    value={row.size}
                    onChange={(e) => rowUpdate(i, { size: e.target.value })}
                    className={inputCls}
                  />
                </label>
                <div className="flex items-end gap-2">
                  <label className={`${labelCls} flex-1`}>
                    Colour
                    <input
                      value={row.colour}
                      onChange={(e) => rowUpdate(i, { colour: e.target.value })}
                      className={inputCls}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => setRows((r) => r.filter((_, idx) => idx !== i))}
                    aria-label="Remove option"
                    className={`${iconBtnCls} mb-0.5 text-destructive`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
        )}

        {err && <p className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">{err}</p>}

        <div className="flex justify-end gap-2 border-t border-border pt-4">
          <button type="button" onClick={onClose} className={btnAltCls}>
            Cancel
          </button>
          <button type="submit" disabled={busy} className={btnCls}>
            {busy ? "Uploading…" : "Save product"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
