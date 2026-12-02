import { Deal, dealImageUrl, money } from "../lib/api";
import { AddToCartButton } from "./AddToCartButton";
import { DealDetailsDialog } from "./DealDetailsDialog";
import { OptimizedImage } from "./OptimizedImage";

export function DealGrid({ deals, emptyText = "Deals will appear here when they are enabled from the admin panel." }: { deals: Deal[]; emptyText?: string }) {
  if (!deals.length) {
    return (
      <div className="rounded-md border border-dashed border-stone-300 bg-white p-8 text-center text-sm text-stone-500">
        {emptyText}
      </div>
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {deals.map((deal) => (
        <article className="deal-card" key={deal.id}>
          <div className="deal-card-image"><OptimizedImage alt={deal.name} className="h-full w-full object-cover" src={dealImageUrl(deal.image)} width={720} height={540} sizes="(min-width: 1280px) 33vw, (min-width: 640px) 50vw, 100vw" /></div>
          <div className="deal-card-body">
            <div>
              <div className="reference-eyebrow">
                  {deal.discountPercent ? `Save ${deal.discountPercent}%` : deal.isFeatured ? "Featured" : "Deal"}
              </div>
              <h3>{deal.name}</h3>
              <p>
                {deal.description || deal.products.map((product) => `${product.quantity}x ${product.name}`).join(", ")}
              </p>
            </div>
            <div className="deal-card-footer"><span className="product-card-price">{money(deal.salePrice)}</span><div className="flex items-center gap-3">
              <AddToCartButton item={deal} type="deal" className="add-button">
                Add deal
              </AddToCartButton>
              <DealDetailsDialog deal={deal} />
            </div></div>
          </div>
        </article>
      ))}
    </div>
  );
}
