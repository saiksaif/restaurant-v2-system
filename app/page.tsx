import type { Metadata } from "next";
import Link from "next/link";
import { AddToCartButton } from "./components/AddToCartButton";
import { DealDetailsDialog } from "./components/DealDetailsDialog";
import { OptimizedImage } from "./components/OptimizedImage";
import { PageShell } from "./components/SiteChrome";
import { BranchSelector } from "./components/BranchSelector";
import { dealImageUrl, getHomeData, getPublicSiteConfig, money, productImageUrl } from "./lib/api";
import { DEFAULT_OG_IMAGE, SITE_DESCRIPTION, SITE_TITLE } from "./lib/seo";

export const metadata: Metadata = {
  title: SITE_TITLE,
  description: SITE_DESCRIPTION,
  alternates: { canonical: "/" },
  openGraph: {
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    url: "/",
    images: [DEFAULT_OG_IMAGE],
  },
};

const specialOffers = [
  [
    "Free delivery",
    "On orders above PKR 2,500 within our local delivery zone.",
  ],
  [
    "Student combo",
    "Show student ID at pickup and get a rotating weekday combo discount.",
  ],
  [
    "Late crunch",
    "Evening combo pricing on selected chicken burgers after 8 PM.",
  ],
];

function sectionDelay(index: number) {
  return { animationDelay: `${index * 90}ms` };
}

export default async function Home({
  searchParams,
}: {
  searchParams?: Promise<{ branch?: string }>;
}) {
  const branch = String((await searchParams)?.branch || "").trim();
  const [{ popularItems, deals: visibleDeals, categories }, siteConfig] = await Promise.all([
    getHomeData(branch || undefined),
    getPublicSiteConfig(),
  ]);
  const heroItem = popularItems[0];

  return (
    <PageShell>
      <main className="overflow-hidden bg-[#fbfaf7]">
        {!branch ? (
          <div className="px-4 pt-8 sm:px-6">
            <BranchSelector />
          </div>
        ) : null}
        <section className="home-hero relative min-h-[86vh] overflow-hidden bg-stone-950 text-white">
          <OptimizedImage
            alt="Heera Chargha chargha, BBQ, sajji, and traditional Pakistani food"
            className="object-cover"
            src="/heera-chargha-hero.png"
            fill
            priority
            sizes="100vw"
          />
          <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(12,10,9,.94),rgba(28,25,23,.72),rgba(68,64,60,.16))]" />
          <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#fbfaf7] to-transparent" />
          <div className="relative mx-auto grid min-h-[86vh] max-w-7xl items-center gap-10 px-4 pb-24 pt-16 sm:px-6 lg:grid-cols-[1.05fr_.75fr]">
            <div className="animate-rise max-w-3xl">
              <p className="text-sm font-bold uppercase tracking-[0.28em] text-amber-300">
                Heera Chargha
              </p>
              <h1 className="mt-5 max-w-4xl text-4xl font-black leading-[1.02] text-white sm:text-6xl lg:text-7xl">
                A name of healthy tasty foods.
              </h1>
              <p className="mt-6 max-w-2xl text-lg leading-8 text-stone-100">
                Authentic chargha, sajji, BBQ, karahi, rice, and Pakistani
                favorites prepared fresh for local delivery.
              </p>
              <div className="mt-9 flex flex-wrap gap-3">
                <Link
                  className="button-lift rounded-full bg-red-700 px-6 py-3 text-sm font-bold text-white shadow-xl shadow-red-950/30 hover:bg-red-800"
                  href="/order"
                >
                  View cart
                </Link>
                <Link
                  className="button-lift rounded-full border border-white/50 bg-white/10 px-6 py-3 text-sm font-bold text-white backdrop-blur hover:bg-white/20"
                  href="/menu"
                >
                  Explore menu
                </Link>
                <Link
                  className="button-lift rounded-full border border-amber-300/60 px-6 py-3 text-sm font-bold text-amber-200 hover:bg-amber-300 hover:text-stone-950"
                  href="/track"
                >
                  Track order
                </Link>
              </div>
            </div>

            {heroItem ? (
              <div className="animate-float-panel hidden rounded-md border border-white/15 bg-white/12 p-5 shadow-2xl shadow-stone-950/40 backdrop-blur md:block">
                <div className="overflow-hidden rounded-md bg-stone-950/40">
                  <OptimizedImage
                    alt={heroItem.name}
                    className="aspect-[4/3] w-full object-cover"
                    src={productImageUrl(heroItem.online_image_url)}
                    width={720}
                    height={540}
                    priority
                    sizes="(min-width: 768px) 36rem, 100vw"
                  />
                </div>
                <div className="mt-5 flex items-end justify-between gap-4">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.22em] text-amber-300">
                      Today&apos;s pick
                    </p>
                    <h2 className="mt-2 text-xl font-black">{heroItem.name}</h2>
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-stone-200">From</p>
                    <p className="text-xl font-black">
                      {money(
                        heroItem.discounted_sale_price || heroItem.sale_price,
                      )}
                    </p>
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        </section>

        {siteConfig.websiteDealsEnabled ? <section className="section-band mx-auto max-w-7xl px-4 py-16 sm:px-6">
          <div className="section-heading animate-rise">
            <p>Deals</p>
            <h2>
              Crispy combos for lunch breaks, night cravings, and table sharing.
            </h2>
          </div>
          <div className="mt-9 grid gap-4 md:grid-cols-3">
            {visibleDeals.map((deal, index) => (
              <article
                className="animate-card overflow-hidden rounded-md border border-stone-200 bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-xl"
                key={deal.id}
                style={sectionDelay(index)}
              >
                <OptimizedImage
                  alt={deal.name}
                  className="aspect-[4/3] w-full object-cover"
                  src={dealImageUrl(deal.image)}
                  width={720}
                  height={540}
                  sizes="(min-width: 768px) 33vw, 100vw"
                />
                <div className="p-6">
                  <div className="flex items-center justify-between gap-4">
                    <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-black uppercase text-amber-800">
                      {deal.discountPercent
                        ? `Save ${deal.discountPercent}%`
                        : deal.isFeatured
                          ? "Featured"
                          : "Deal"}
                    </span>
                    <span className="text-sm font-black text-stone-950">
                      {money(deal.salePrice)}
                    </span>
                  </div>
                  <h3 className="mt-6 text-xl font-black text-stone-950">
                    {deal.name}
                  </h3>
                  <p className="mt-3 line-clamp-2 text-sm leading-6 text-stone-600">
                    {deal.description ||
                      deal.products
                        .map(
                          (product) => `${product.quantity}x ${product.name}`,
                        )
                        .join(", ")}
                  </p>
                  <div className="mt-6 flex items-center gap-3">
                    <AddToCartButton
                      item={deal}
                      type="deal"
                      className="rounded-full bg-red-700 px-4 py-2 text-sm font-black text-white hover:bg-red-800"
                    >
                      Add deal
                    </AddToCartButton>
                    <DealDetailsDialog deal={deal} />
                  </div>
                </div>
              </article>
            ))}
          </div>
          {!visibleDeals.length ? (
            <div className="mt-9 rounded-md border border-dashed border-stone-300 bg-white p-8 text-center text-sm text-stone-500">
              Deals will appear here when they are enabled from the admin panel.
            </div>
          ) : null}
        </section> : null}

        <section className="bg-stone-950 py-16 text-white">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <div className="section-heading section-heading-dark animate-rise">
              <p>Popular Items</p>
              <h2>Our most-loved Pakistani food from the online menu.</h2>
            </div>
            {popularItems.length ? (
              <div className="mt-9 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {popularItems.map((item, index) => (
                  <article
                    className="animate-card group overflow-hidden rounded-md bg-white text-stone-950 shadow-xl shadow-black/20"
                    key={item.id}
                    style={sectionDelay(index)}
                  >
                    <div className="aspect-[4/3] overflow-hidden bg-stone-200">
                      <OptimizedImage
                        alt={item.name}
                        className="h-full w-full object-cover transition duration-700 group-hover:scale-110"
                        src={productImageUrl(item.online_image_url)}
                        width={720}
                        height={540}
                        sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
                      />
                    </div>
                    <div className="p-5">
                      <p className="text-xs font-black uppercase text-red-700">
                        {item.sub_category_name ||
                          item.category_name ||
                          "House menu"}
                      </p>
                      <h3 className="mt-2 text-xl font-black">{item.name}</h3>
                      <p className="mt-3 min-h-16 text-sm leading-6 text-stone-600">
                        {item.online_description ||
                          "Freshly prepared and packed for delivery."}
                      </p>
                      <div className="mt-5 flex items-center justify-between gap-3">
                        <span className="text-lg font-black">
                          {money(item.discounted_sale_price || item.sale_price)}
                        </span>
                        <AddToCartButton
                          item={item}
                          type="product"
                          className="button-lift rounded-full bg-stone-950 px-4 py-2 text-sm font-bold text-white hover:bg-red-800"
                        >
                          Add
                        </AddToCartButton>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="mt-9 rounded-md border border-dashed border-white/20 bg-white/10 p-8 text-center text-sm text-stone-200">
                Online menu items will appear here after products are enabled
                from the POS catalog.
              </div>
            )}
          </div>
        </section>

        <section className="section-band mx-auto max-w-7xl px-4 py-16 sm:px-6">
          <div className="section-heading animate-rise flex flex-col items-start gap-2">
            <div className="text-4xl font-bold">Categories</div>
            <h2>Move straight to your chicken, burgers, fries, and deals.</h2>
          </div>
          {categories.length ? (
            <div className="mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {categories.map((category, index) => (
                <Link
                  className="animate-card group flex min-h-36 items-end justify-between rounded-md border border-stone-200 bg-white p-6 shadow-sm transition duration-300 hover:-translate-y-1 hover:border-red-200 hover:shadow-xl"
                  href="/menu"
                  key={category}
                  style={sectionDelay(index)}
                >
                  <span>
                    <span className="text-xs font-black uppercase tracking-[0.2em] text-stone-400">
                      Browse
                    </span>
                    <span className="mt-2 block text-xl font-black text-stone-950">
                      {category}
                    </span>
                  </span>
                  <span className="grid h-10 w-10 place-items-center rounded-full bg-stone-100 text-xl font-black text-red-700 transition group-hover:bg-red-700 group-hover:text-white">
                    +
                  </span>
                </Link>
              ))}
            </div>
          ) : (
            <div className="mt-9 rounded-md border border-dashed border-stone-300 bg-white p-8 text-center text-sm text-stone-500">
              Categories will appear here when online menu items are available.
            </div>
          )}
        </section>

        {/* <section className="relative overflow-hidden bg-[#f0eee8] py-16">
          <div className="absolute inset-y-0 right-0 hidden w-1/2 bg-[url('/heera-chargha-bbq.png')] bg-cover bg-center opacity-25 lg:block" />
          <div className="relative mx-auto grid max-w-7xl gap-8 px-4 sm:px-6 lg:grid-cols-[.8fr_1fr] lg:items-center">
            <div className="section-heading animate-rise">
              <p>Special Offers</p>
              <h2>Extra reasons to make tonight a Heera Chargha night.</h2>
            </div>
            <div className="grid gap-4">
              {specialOffers.map(([title, description], index) => (
                <article className="animate-card rounded-md border border-white/80 bg-white/86 p-5 shadow-sm backdrop-blur transition duration-300 hover:-translate-x-1 hover:shadow-lg" key={title} style={sectionDelay(index)}>
                  <h3 className="text-xl font-black text-stone-950">{title}</h3>
                  <p className="mt-2 text-sm leading-6 text-stone-600">{description}</p>
                </article>
              ))}
            </div>
          </div>
        </section> */}

        <section className="section-band mx-auto max-w-7xl px-4 py-16 sm:px-6">
          <div className="grid gap-8 lg:grid-cols-[0.75fr_1fr] lg:items-center">
            <div className="section-heading animate-rise">
              <div className="text-4xl font-bold">Location</div>
              <h2>Find Heera Chargha near you.</h2>
              <div className="mt-6 grid gap-3 text-sm leading-6 text-stone-600">
                <p>
                  Visit Heera Chargha for traditional chargha, BBQ, sajji,
                  karahi, and fresh Pakistani food.
                </p>
                <p className="font-black uppercase tracking-[0.18em] text-red-700">
                  Heera Chargha
                </p>
              </div>
              <Link
                className="button-lift mt-7 inline-flex rounded-full bg-red-700 px-6 py-3 text-sm font-black text-white shadow-[4px_4px_0_#1c1917] hover:bg-red-800"
                href="/order"
              >
                View cart
              </Link>
            </div>

            <div className="animate-card overflow-hidden rounded-md border-4 border-stone-950 bg-stone-950 shadow-[10px_10px_0_#f7c928]">
              <iframe
                allowFullScreen
                className="h-[360px] w-full sm:h-[450px]"
                loading="lazy"
                referrerPolicy="strict-origin-when-cross-origin"
                src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3399.862208742627!2d74.31369367512065!3d31.555395945412073!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x391904abc21e7a59%3A0x41b310db3ec280ff!2sHeera%20Chargha!5e0!3m2!1sen!2s!4v1795953331843!5m2!1sen!2s"
                style={{ border: 0 }}
                title="Heera Chargha location on Google Maps"
              />
            </div>
          </div>
        </section>
      </main>
    </PageShell>
  );
}
