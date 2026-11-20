import { useMemo, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { api, m, type ArgsOf } from "@/lib/admin-api";
import type { AdminData, CategoryFull } from "./types";
import type { Run } from "./types";
import { Badge, btnCls, cardCls, Empty, iconBtnCls, Panel } from "./ui";
import CategoryEditor from "./CategoryEditor";

export default function Categories({ data, k, run }: { data: AdminData; k: string; run: Run }) {
  const [edit, setEdit] = useState<CategoryFull | null | undefined>(undefined);

  const nameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of data.categories) map.set(c._id, c.name);
    return map;
  }, [data.categories]);

  const sorted = useMemo(
    () => [...data.categories].sort((a, b) => a.order - b.order),
    [data.categories],
  );

  function askDelete(c: CategoryFull) {
    const children = data.categories.filter((x) => x.parentId === c._id);
    if (children.length) {
      run(async () => {
        throw new Error("Remove or move its subcategories first");
      }, "");
      return;
    }
    const extra = c.productCount
      ? `\n\n${c.productCount} product${c.productCount === 1 ? "" : "s"} use this category. They will stay in the catalogue but lose their category link.`
      : "";
    if (window.confirm(`Delete "${c.name}"?${extra}`)) {
      void run(() => m(api.categories.remove, { key: k, id: c._id as any }), "Category deleted");
    }
  }

  const save = (payload: Record<string, unknown>) =>
    run(async () => {
      await m(api.categories.save, {
        key: k,
        ...payload,
      } as ArgsOf<typeof api.categories.save>);
    }, "Category saved");

  return (
    <Panel
      title="Categories"
      subtitle="Organise your catalogue and the shop navigation"
      actions={
        <button onClick={() => setEdit(null)} className={btnCls}>
          <Plus className="h-4 w-4" /> Add category
        </button>
      }
    >
      <div className={`${cardCls} overflow-hidden`}>
        {sorted.length === 0 ? (
          <Empty title="No categories yet" hint="Create a category to group your products." />
        ) : (
          <div className="divide-y divide-border">
            {sorted.map((c) => (
              <div
                key={c._id}
                className="flex flex-wrap items-center gap-4 p-4 transition hover:bg-muted/30"
              >
                <div className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-2xl bg-muted text-2xl">
                  {c.image ? (
                    <img src={c.image} alt="" className="h-full w-full object-cover" />
                  ) : (
                    c.icon || "✦"
                  )}
                </div>
                <div className="min-w-44 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium">{c.name}</p>
                    <Badge tone={c.active ? "success" : "neutral"}>
                      {c.active ? "Active" : "Hidden"}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    /{c.slug}
                    {c.parentId ? ` · under ${nameById.get(c.parentId) ?? "another category"}` : ""}
                  </p>
                  {c.description && (
                    <p className="mt-1 max-w-lg text-sm text-muted-foreground">{c.description}</p>
                  )}
                </div>
                <div className="flex items-center gap-5 text-sm">
                  <div className="text-center">
                    <p className="tabular font-semibold">{c.productCount}</p>
                    <p className="text-xs text-muted-foreground">Products</p>
                  </div>
                  <div className="text-center">
                    <p className="tabular font-semibold">{c.order}</p>
                    <p className="text-xs text-muted-foreground">Order</p>
                  </div>
                </div>
                <div className="flex gap-1.5">
                  <button
                    onClick={() => setEdit(c)}
                    aria-label={`Edit ${c.name}`}
                    className={iconBtnCls}
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => askDelete(c)}
                    aria-label={`Delete ${c.name}`}
                    className={`${iconBtnCls} text-destructive`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {edit !== undefined && (
        <CategoryEditor
          category={edit}
          categories={data.categories}
          k={k}
          onClose={() => setEdit(undefined)}
          onSave={save}
        />
      )}
    </Panel>
  );
}
