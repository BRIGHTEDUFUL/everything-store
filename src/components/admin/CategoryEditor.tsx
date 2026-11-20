import { useState } from "react";
import { ImagePlus } from "lucide-react";
import { uploadPhoto } from "@/lib/admin-api";
import type { CategoryFull } from "./types";
import { clean, errMsg, slugify } from "./types";
import { btnAltCls, btnCls, ImagePreview, inputCls, labelCls, Modal, textareaCls } from "./ui";

export default function CategoryEditor({
  category,
  categories,
  k,
  onClose,
  onSave,
}: {
  category: CategoryFull | null;
  categories: CategoryFull[];
  k: string;
  onClose: () => void;
  onSave: (payload: Record<string, unknown>) => Promise<boolean>;
}) {
  const [name, setName] = useState(category?.name ?? "");
  const [slug, setSlug] = useState(category?.slug ?? "");
  const [touched, setTouched] = useState(Boolean(category));
  const [description, setDescription] = useState(category?.description ?? "");
  const [image, setImage] = useState(category?.image ?? "");
  const [icon, setIcon] = useState(category?.icon ?? "");
  const [order, setOrder] = useState<string>(String(category?.order ?? 0));
  const [active, setActive] = useState(category?.active ?? true);
  const [parentId, setParentId] = useState(category?.parentId ?? "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const parents = categories.filter((c) => c._id !== category?._id && c.parentId !== category?._id);

  async function submit() {
    setErr("");
    if (!name.trim()) return setErr("Please give the category a name.");
    const payload = clean({
      ...(category ? { id: category._id as any } : {}),
      name: name.trim(),
      slug: slug.trim() || slugify(name),
      description: description.trim() || undefined,
      image: image.trim() || undefined,
      icon: icon.trim() || undefined,
      order: Number(order) || 0,
      active,
      parentId: parentId || undefined,
    });
    const ok = await onSave(payload);
    if (ok) onClose();
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={category ? "Edit category" : "New category"}
      subtitle="Categories group products in the shop navigation."
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
        className="space-y-4"
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <label className={labelCls}>
            Name
            <input
              required
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (!touched) setSlug(slugify(e.target.value));
              }}
              className={inputCls}
            />
          </label>
          <label className={labelCls}>
            Web name
            <input
              value={slug}
              onChange={(e) => {
                setTouched(true);
                setSlug(e.target.value);
              }}
              className={inputCls}
            />
          </label>
        </div>
        <label className={labelCls}>
          Description
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className={textareaCls}
          />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className={labelCls}>
            Parent category
            <select
              value={parentId}
              onChange={(e) => setParentId(e.target.value)}
              className={inputCls}
            >
              <option value="">None (top level)</option>
              {parents.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label className={labelCls}>
            Display order
            <input
              type="number"
              value={order}
              onChange={(e) => setOrder(e.target.value)}
              className={inputCls}
            />
          </label>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className={labelCls}>
            Icon (emoji or short text)
            <input
              value={icon}
              onChange={(e) => setIcon(e.target.value)}
              className={inputCls}
              placeholder="e.g. ✨"
            />
          </label>
          <div className="space-y-2">
            <span className="text-xs font-medium text-muted-foreground">Image</span>
            <div className="flex items-center gap-3">
              <ImagePreview src={image} className="h-16 w-16" />
              <div className="flex-1 space-y-2">
                <input
                  value={image}
                  onChange={(e) => setImage(e.target.value)}
                  className={inputCls}
                  placeholder="https://…"
                />
                <label className={`${btnAltCls} cursor-pointer`}>
                  <ImagePlus className="h-4 w-4" /> {busy ? "Uploading…" : "Upload"}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    disabled={busy}
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      setBusy(true);
                      try {
                        setImage(await uploadPhoto(k, file));
                      } catch (err) {
                        setErr(errMsg(err));
                      } finally {
                        setBusy(false);
                      }
                    }}
                  />
                </label>
              </div>
            </div>
          </div>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={active}
            onChange={(e) => setActive(e.target.checked)}
            className="h-4 w-4 accent-[var(--accent)]"
          />
          Active (show in shop)
        </label>
        {err && <p className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">{err}</p>}
        <div className="flex justify-end gap-2 border-t border-border pt-4">
          <button type="button" onClick={onClose} className={btnAltCls}>
            Cancel
          </button>
          <button type="submit" disabled={busy} className={btnCls}>
            Save category
          </button>
        </div>
      </form>
    </Modal>
  );
}
