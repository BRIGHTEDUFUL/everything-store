import { Link } from "@tanstack/react-router";
import { ArrowUpRight, ArrowRight, Shapes } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCategories } from "@/lib/categories-store";
import { categoryPhoto } from "@/lib/category-images";

export function CategorySection() {
  const categories = useCategories();

  return (
    <section aria-labelledby="categories-heading" className="mx-auto max-w-7xl px-5 pt-14 md:pt-20">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-5 border-b border-border pb-6 md:mb-9">
        <div>
          <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground">Shop by category</p>
          <h2 id="categories-heading" className="font-display text-4xl leading-none sm:text-5xl md:text-6xl">Find your <em className="text-accent">thing.</em></h2>
        </div>
        <Button asChild variant="ghost" className="h-10 gap-3 px-0 hover:bg-transparent hover:text-accent">
          <Link to="/shop">Shop everything <ArrowRight aria-hidden="true" /></Link>
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-x-4 gap-y-7 md:grid-cols-4 md:gap-x-6 md:gap-y-9">
        {categories.map((category) => (
          <Link
            key={category._id}
            to="/category/$slug"
            params={{ slug: category.slug }}
            className="group min-w-0 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-background"
          >
            <div className={`relative aspect-[4/3] overflow-hidden rounded-lg ${category.tone ?? "bg-tone-sand"}`}>
              {categoryPhoto(category) ? (
                <img src={categoryPhoto(category)} alt="" loading="lazy" width={1254} height={1254} className="h-full w-full object-cover transition-transform duration-500 motion-safe:group-hover:scale-105 motion-reduce:transition-none" />
              ) : (
                <div className="grid h-full place-items-center"><Shapes aria-hidden="true" className="h-12 w-12 text-foreground/50" /></div>
              )}
            </div>
            <div className="mt-3 flex min-h-10 items-center justify-between gap-2">
              <h3 className="min-w-0 break-words text-base font-semibold transition-colors group-hover:text-accent md:text-lg">{category.name}</h3>
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-border transition-colors group-hover:border-primary group-hover:bg-primary group-hover:text-primary-foreground">
                <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
              </span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}