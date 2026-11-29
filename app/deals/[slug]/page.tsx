import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AddToCartButton } from "../../components/AddToCartButton";
import { OptimizedImage } from "../../components/OptimizedImage";
import { PageShell } from "../../components/SiteChrome";
import { dealImageUrl, getDeal, money } from "../../lib/api";

type DealPageParams = { params: { slug: string } };

export async function generateMetadata({ params }: DealPageParams): Promise<Metadata> {
  const deal = await getDeal(params.slug);
  if (!deal) {
    return {
      title: "Deal not found",
      robots: { index: false, follow: false },
    };
  }

  const description = deal.description || `Order the ${deal.name} deal from Heera Chargha.`;
  const image = dealImageUrl(deal.image);

  return {
    title: deal.name,
    description,
    alternates: { canonical: `/deals/${deal.slug}` },
    openGraph: {
      title: `${deal.name} | Heera Chargha`,
      description,
      url: `/deals/${deal.slug}`,
      images: [{ url: image, alt: deal.name }],
    },
    twitter: {
      card: "summary_large_image",
      title: `${deal.name} | Heera Chargha`,
      description,
      images: [image],
    },
  };
}

export default async function DealDetailsPage({ params }: DealPageParams) {
  const deal = await getDeal(params.slug);
  if (!deal) notFound();
  return (
    <PageShell>
      <main className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 lg:grid-cols-[1fr_.8fr] lg:items-start">
        <OptimizedImage className="aspect-[4/3] w-full rounded-md border border-stone-200 object-cover shadow-sm" src={dealImageUrl(deal.image)} alt={deal.name} width={900} height={675} sizes="(min-width: 1024px) 50vw, 100vw" priority />
        <section className="rounded-md border border-stone-200 bg-white p-6 shadow-sm">
          <p className="text-sm font-semibold uppercase text-red-700">Deal</p>
          <h1 className="mt-2 text-4xl font-black">{deal.name}</h1>
          <div className="mt-2 text-sm font-semibold uppercase text-stone-500">#{deal.serialNumber}</div>
          <p className="mt-4 leading-7 text-stone-600">{deal.description || "Freshly prepared meal from Heera Chargha."}</p>
          <div className="mt-6 rounded-md bg-stone-50 p-4">
            <h2 className="font-black">This Deal Includes:</h2>
            <ul className="mt-3 grid gap-2 text-stone-700">
              {deal.products.map((product) => <li key={product.productId}>✓ {product.quantity} x {product.name}</li>)}
            </ul>
          </div>
          <div className="mt-6 flex items-end justify-between gap-4">
            <div>
              {deal.originalPrice ? <div className="text-lg text-stone-400 line-through">{money(deal.originalPrice)}</div> : null}
              <div className="text-3xl font-black text-red-700">{money(deal.salePrice)}</div>
            </div>
            <AddToCartButton item={deal} type="deal" checkout className="rounded-full bg-stone-950 px-6 py-3 font-black text-white hover:bg-red-800">Add and checkout</AddToCartButton>
          </div>
        </section>
      </main>
    </PageShell>
  );
}
