import type { Metadata } from "next";
import { DealGrid } from "../components/DealGrid";
import { MenuCartSummary } from "../components/MenuCartSummary";
import { PageShell } from "../components/SiteChrome";
import { getDeals } from "../lib/api";
import { BranchGate } from "../components/BranchGate";
import { DEFAULT_OG_IMAGE } from "../lib/seo";

const dealsDescription = "View Heera Chargha value deals, family meals, BBQ bundles, and featured Pakistani food offers.";
export const metadata: Metadata = { title: "Deals", description: dealsDescription, alternates: { canonical: "/deals" }, openGraph: { title: "Heera Chargha Deals", description: dealsDescription, url: "/deals", images: [DEFAULT_OG_IMAGE] } };

export default async function DealsPage({ searchParams }: { searchParams?: Promise<{ branch?: string }> }) {
  const branch = String((await searchParams)?.branch || "").trim();
  if (!branch) return <PageShell><main className="mx-auto max-w-7xl px-4 pb-12 pt-8 sm:px-6"><BranchGate /></main></PageShell>;
  const deals = await getDeals(branch);
  return <PageShell><main><section className="reference-section"><div className="reference-section-head"><div><p className="reference-eyebrow">Made for sharing</p><h1 className="about-title">Good food, better deals.</h1><p className="deals-intro">Family meals, generous bundles, and special offers from the Heera Chargha kitchen.</p></div></div><div className="deals-layout"><div><DealGrid deals={deals} /></div><MenuCartSummary /></div></section></main></PageShell>;
}
