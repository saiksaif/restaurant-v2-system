import type { Metadata } from "next";
import Link from "next/link";
import { DealGrid } from "../components/DealGrid";
import { MenuCartSummary } from "../components/MenuCartSummary";
import { MenuGrid } from "../components/MenuGrid";
import { MenuSectionTabs } from "../components/MenuSectionTabs";
import { PageShell } from "../components/SiteChrome";
import { getBranches, getDeals, getMenu, getPublicSiteConfig } from "../lib/api";
import { BranchGate } from "../components/BranchGate";
import { DEFAULT_OG_IMAGE } from "../lib/seo";

const menuDescription = "Browse Heera Chargha chargha, sajji, BBQ, karahi, rice, sides, drinks, deals, and delivery-ready meals.";

export const metadata: Metadata = {
  title: "Menu",
  description: menuDescription,
  alternates: { canonical: "/menu" },
  openGraph: {
    title: "Heera Chargha Menu",
    description: menuDescription,
    url: "/menu",
    images: [DEFAULT_OG_IMAGE],
  },
};

function sectionId(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "section";
}

export default async function MenuPage({ searchParams }: { searchParams?: Promise<{ branch?: string; q?: string }> }) {
  const params = await searchParams;
  const branch = params?.branch;
  const query = String(params?.q || "").trim().toLowerCase();

  if (!branch) {
    return (
      <PageShell>
        <main className="mx-auto max-w-7xl px-4 pb-12 pt-8 sm:px-6">
          <header className="menu-page-heading mb-8 max-w-3xl"><p className="home-eyebrow-dark">Order online</p><h1>Choose your branch first.</h1><p>Menus, prices, deals, and availability differ by branch. Select a kitchen to continue.</p></header>
          <BranchGate />
        </main>
      </PageShell>
    );
  }

  const [deals, menu, branches, siteConfig] = await Promise.all([getDeals(branch), getMenu(branch), getBranches(), getPublicSiteConfig()]);
  const dealsEnabled = siteConfig.websiteDealsEnabled;
  const selectedBranch = branches.find((item) => item.slug === branch);
  const filteredDeals = query ? deals.filter((deal) => `${deal.name} ${deal.description || ""}`.toLowerCase().includes(query)) : deals;
  const filteredMenu = query ? menu.filter((item) => `${item.name} ${item.category_name || ""} ${item.sub_category_name || ""} ${item.online_description || ""}`.toLowerCase().includes(query)) : menu;
  const grouped = new Map<string, typeof filteredMenu>();
  filteredMenu.forEach((item) => {
    const category = item.category_name || "House menu";
    grouped.set(category, [...(grouped.get(category) || []), item]);
  });
  const menuSections = [...grouped.entries()].map(([category, items]) => {
    const subCategories = Array.from(new Set(items.map((item) => item.sub_category_name).filter(Boolean) as string[]));
    return {
      id: sectionId(category),
      label: category,
      children: subCategories.map((subCategory) => ({
        id: sectionId(`${category}-${subCategory}`),
        label: subCategory,
      })),
    };
  });
  const sections = [...(dealsEnabled ? [{ id: "deals", label: "Deals", children: [] }] : []), ...menuSections];

  return (
    <PageShell>
      <main className="mx-auto max-w-7xl px-4 pb-12 pt-8 sm:px-6">
        <header className="menu-page-heading mb-8">
          <div><p className="home-eyebrow-dark">Order online</p><h1>{selectedBranch?.name || "Heera Chargha menu"}</h1><p>{selectedBranch?.address || "Choose from the branch menu and order for delivery or pickup."}</p></div>
          <div className="menu-branch-actions"><span>{selectedBranch?.ordering_enabled ? "Online ordering available" : "Ordering unavailable"}</span><Link href="/?changeBranch=1">Change branch</Link></div>
        </header>

        <form className="menu-search" action="/menu" method="get"><input aria-label="Search menu" name="q" defaultValue={params?.q || ""} placeholder="Search chargha, karahi, BBQ, rice…" /><input type="hidden" name="branch" value={branch} /><button type="submit">Search</button></form>

        <MenuSectionTabs sections={sections} />

        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
          <div className="grid gap-10">
            {dealsEnabled ? <section className="scroll-mt-44" id="deals">
              <div className="mb-4">
                <p className="text-sm font-semibold uppercase text-red-700">Deals</p>
                <h2 className="mt-1 text-2xl font-black text-stone-950">Deals</h2>
              </div>
              <DealGrid deals={filteredDeals} />
            </section> : null}

            {[...grouped.entries()].map(([category, items]) => {
              const categoryId = sectionId(category);
              const subGroups = new Map<string, typeof items>();
              items.forEach((item) => {
                if (item.sub_category_name) {
                  subGroups.set(item.sub_category_name, [...(subGroups.get(item.sub_category_name) || []), item]);
                }
              });
              return (
                <section className="scroll-mt-44" id={categoryId} key={category}>
                  <div className="mb-4">
                    <p className="text-sm font-semibold uppercase text-red-700">{category}</p>
                    <h2 className="mt-1 text-2xl font-black text-stone-950">{category}</h2>
                  </div>
                  {subGroups.size ? (
                    <div className="grid gap-8">
                      {[...subGroups.entries()].map(([subCategory, subItems]) => (
                        <section className="scroll-mt-52" id={sectionId(`${category}-${subCategory}`)} key={subCategory}>
                          <h3 className="mb-4 text-lg font-black text-stone-900">{subCategory}</h3>
                          <MenuGrid items={subItems} />
                        </section>
                      ))}
                    </div>
                  ) : (
                    <MenuGrid items={items} />
                  )}
                </section>
              );
            })}
            {!filteredMenu.length ? <MenuGrid items={[]} /> : null}
          </div>
          <MenuCartSummary />
        </div>
      </main>
    </PageShell>
  );
}
