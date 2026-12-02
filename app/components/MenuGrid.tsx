import { MenuItem, money, productImageUrl } from "../lib/api";
import { AddToCartButton } from "./AddToCartButton";
import { OptimizedImage } from "./OptimizedImage";

export function MenuGrid({ items, limit }: { items: MenuItem[]; limit?: number }) {
  const visible = typeof limit === "number" ? items.slice(0, limit) : items;
  if (!visible.length) {
    return (
      <div className="rounded-md border border-dashed border-stone-300 bg-white p-8 text-center text-sm text-stone-500">
        Online menu items will appear here after products are enabled from the POS catalog.
      </div>
    );
  }
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {visible.map((item) => (
        <article className="product-card" key={item.id}>
          <div className="product-card-image">
            <OptimizedImage alt={item.name} className="h-full w-full object-cover" src={productImageUrl(item.online_image_url)} width={720} height={540} sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" />
          </div>
          <div className="product-card-body">
            <div>
              <div className="reference-eyebrow">{item.sub_category_name || item.category_name || "House menu"}</div>
              <h3>{item.name}</h3>
              <p>
                {item.online_description || "Freshly prepared and packed for delivery."}
              </p>
            </div>
            <div className="product-card-footer">
              <div className="product-card-price">
                {money(item.discounted_sale_price || item.sale_price)}
                {Number(item.discount_percent || 0) > 0 ? <del>{money(item.sale_price)}</del> : null}
              </div>
              <AddToCartButton item={item} type="product" className="add-button">
                Add
              </AddToCartButton>
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}
