import type { Metadata } from "next";
import { DealGrid } from "../components/DealGrid";
import { MenuCartSummary } from "../components/MenuCartSummary";
import { PageShell } from "../components/SiteChrome";
import { getDeals } from "../lib/api";
import { DEFAULT_OG_IMAGE } from "../lib/seo";

const dealsDescription = "View Heera Chargha value deals, family meals, BBQ bundles, and featured Pakistani food offers.";

export const metadata: Metadata = {
  title: "Deals",
  description: dealsDescription,
  alternates: { canonical: "/deals" },
  openGraph: {
    title: "Heera Chargha Deals",
    description: dealsDescription,
    url: "/deals",
    images: [DEFAULT_OG_IMAGE],
  },
};

export default async function DealsPage() {
  const deals = await getDeals();

  return (
    <PageShell>
      <main className="mx-auto max-w-7xl px-4 pb-12 pt-8 sm:px-6">
        <header className="mb-8 max-w-3xl">
          <p className="text-sm font-semibold uppercase text-red-700">Value meals</p>
          <h1 className="mt-2 text-4xl font-semibold">Deals</h1>
          <p className="mt-3 leading-7 text-stone-600">
            Browse combo meals, family bundles, and limited-time offers, then add your favorites to the cart.
          </p>
        </header>

        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
          <DealGrid deals={deals} />
          <MenuCartSummary />
        </div>
      </main>
    </PageShell>
  );
}
