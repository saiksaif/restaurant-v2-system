import type { Metadata } from "next";
import Link from "next/link";
import { AddToCartButton } from "./components/AddToCartButton";
import { DealDetailsDialog } from "./components/DealDetailsDialog";
import { OptimizedImage } from "./components/OptimizedImage";
import { BranchSelector } from "./components/BranchSelector";
import { PageShell } from "./components/SiteChrome";
import { dealImageUrl, getHomeData, money, productImageUrl } from "./lib/api";
import { DEFAULT_OG_IMAGE, SITE_DESCRIPTION, SITE_TITLE } from "./lib/seo";

export const metadata: Metadata = {
  title: SITE_TITLE,
  description: SITE_DESCRIPTION,
  alternates: { canonical: "/" },
  openGraph: { title: SITE_TITLE, description: SITE_DESCRIPTION, url: "/", images: [DEFAULT_OG_IMAGE] },
};

const steps = [
  ["01", "Select location", "Choose the branch and delivery area closest to you."],
  ["02", "Choose your feast", "Pick from chargha, sajji, BBQ, karahi, rice, and family meals."],
  ["03", "Place your order", "Review your cart, choose delivery or pickup, and confirm."],
  ["04", "Enjoy the meal", "Track your order while we prepare your food fresh."],
];

function sectionDelay(index: number) {
  return { animationDelay: `${index * 80}ms` };
}

export default async function Home() {
  const { popularItems, deals: visibleDeals, categories } = await getHomeData();
  const heroItem = popularItems[0];
  const featuredItems = popularItems.slice(0, 4);
  const menuItems = popularItems.slice(0, 8);

  return (
    <PageShell>
      <main className="home-page overflow-hidden">
        <div className="home-order-strip"><div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6"><div className="flex items-center gap-2 text-xs font-black uppercase tracking-[0.16em]"><span className="home-live-dot" /> Open today · delivery and pickup</div><div className="flex items-center gap-2 text-xs font-bold"><span className="hidden text-white/70 sm:inline">Craving something authentic?</span><Link className="home-strip-link" href="/order">Place an order</Link></div></div></div>

        <section className="home-hero relative overflow-hidden">
          <OptimizedImage alt="Heera Chargha chargha, sajji rice, BBQ, naan, and seekh kebab" className="object-cover" src="/heera-chargha-hero.png" fill priority sizes="100vw" />
          <div className="home-hero-shade absolute inset-0" />
          <div className="relative mx-auto grid min-h-[700px] max-w-7xl items-end gap-10 px-4 pb-14 pt-20 sm:px-6 lg:grid-cols-[1fr_390px] lg:items-center lg:pb-20">
            <div className="animate-rise max-w-2xl text-white"><p className="home-eyebrow">Authentic taste from Lahore</p><h1 className="mt-5 text-5xl font-black leading-[0.95] tracking-[-0.06em] sm:text-7xl">The feast begins here.</h1><p className="mt-6 max-w-xl text-base leading-7 text-white/80 sm:text-lg">Slow-roasted chargha, fragrant sajji rice, smoky BBQ, and family favorites prepared fresh for your table.</p><div className="mt-8 flex flex-wrap gap-3"><Link className="home-primary-button" href="/menu">Explore the menu</Link><Link className="home-secondary-button" href="/order">Start an order</Link></div><div className="mt-8 flex flex-wrap gap-5 text-xs font-bold uppercase tracking-[0.16em] text-white/65"><span>Freshly prepared</span><span>•</span><span>Local delivery</span><span>•</span><span>Easy tracking</span></div></div>
            <div className="home-hero-card animate-float-panel hidden md:block"><div className="flex items-center justify-between gap-3"><span className="home-card-kicker">Today&apos;s pick</span><span className="home-card-status">Fresh</span></div><div className="mt-4 overflow-hidden rounded-2xl"><OptimizedImage alt={heroItem?.name || "Heera Chargha signature platter"} className="aspect-[4/3] w-full object-cover" src={heroItem ? productImageUrl(heroItem.online_image_url) : "/heera-chargha-feast.png"} width={720} height={540} priority sizes="390px" /></div><div className="mt-4 flex items-end justify-between gap-4 text-white"><div><p className="text-xs text-white/60">From the kitchen</p><h2 className="mt-1 text-xl font-black">{heroItem?.name || "Heera Chargha feast"}</h2></div>{heroItem ? <span className="text-lg font-black">{money(heroItem.discounted_sale_price || heroItem.sale_price)}</span> : null}</div></div>
          </div>
        </section>

        <section className="home-branch-wrap px-4 sm:px-6"><BranchSelector /></section>

        <section className="home-section mx-auto max-w-7xl px-4 sm:px-6"><div className="home-section-heading"><div><p className="home-eyebrow-dark">Featured from the tandoor</p><h2>Made for sharing.</h2></div><Link className="home-text-link" href="/menu">View all menu</Link></div><div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{featuredItems.map((item, index) => <article className="home-food-card animate-card" key={item.id} style={sectionDelay(index)}><div className="home-food-image"><OptimizedImage alt={item.name} className="h-full w-full object-cover transition duration-700 group-hover:scale-105" src={productImageUrl(item.online_image_url)} width={720} height={540} sizes="(min-width: 1024px) 25vw, 100vw" /></div><div className="p-5"><p className="home-card-kicker">{item.category_name || "Chef selection"}</p><h3 className="mt-2 text-xl font-black text-stone-950">{item.name}</h3><div className="mt-5 flex items-center justify-between gap-3"><span className="font-black text-stone-950">{money(item.discounted_sale_price || item.sale_price)}</span><AddToCartButton item={item} type="product" className="home-small-button">Add</AddToCartButton></div></div></article>)}</div></section>

        <section className="home-how-section"><div className="mx-auto max-w-7xl px-4 sm:px-6"><div className="home-section-heading home-section-heading-light"><div><p className="home-eyebrow">A better way to order</p><h2>From our kitchen to your table.</h2></div><Link className="home-secondary-button" href="/track">Track an order</Link></div><div className="mt-10 grid gap-4 md:grid-cols-4">{steps.map(([number, title, body]) => <article className="home-step" key={number}><span className="home-step-number">{number}</span><h3>{title}</h3><p>{body}</p></article>)}</div></div></section>

        <section className="home-section mx-auto max-w-7xl px-4 sm:px-6"><div className="home-section-heading"><div><p className="home-eyebrow-dark">Popular items</p><h2>The table&apos;s favorites.</h2></div><Link className="home-text-link" href="/menu">Browse menu</Link></div><div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{menuItems.map((item, index) => <article className="home-popular-card animate-card" key={item.id} style={sectionDelay(index)}><div className="h-48 overflow-hidden"><OptimizedImage alt={item.name} className="h-full w-full object-cover transition duration-700 hover:scale-105" src={productImageUrl(item.online_image_url)} width={720} height={540} sizes="(min-width: 1024px) 25vw, 100vw" /></div><div className="p-5"><p className="text-xs font-black uppercase tracking-[0.16em] text-stone-400">{item.sub_category_name || item.category_name || "House menu"}</p><h3 className="mt-2 text-lg font-black text-stone-950">{item.name}</h3><div className="mt-4 flex items-center justify-between gap-3"><span className="font-black text-stone-950">{money(item.discounted_sale_price || item.sale_price)}</span><AddToCartButton item={item} type="product" className="home-small-button">Add</AddToCartButton></div></div></article>)}</div>{!menuItems.length ? <div className="home-empty-state">Online menu items will appear here when products are enabled from the POS catalog.</div> : null}</section>

        <section className="home-category-section mx-auto max-w-7xl px-4 sm:px-6"><div className="home-section-heading"><div><p className="home-eyebrow-dark">Find your craving</p><h2>Shop by category.</h2></div><Link className="home-text-link" href="/menu">See full menu</Link></div><div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">{categories.slice(0, 6).map((category, index) => <Link className="home-category-card" href="/menu" key={category} style={sectionDelay(index)}><span className="home-category-number">0{index + 1}</span><span>{category}</span><span className="home-category-plus">+</span></Link>)}</div></section>

        {visibleDeals.length ? <section className="home-promos mx-auto max-w-7xl px-4 sm:px-6"><div className="home-section-heading"><div><p className="home-eyebrow-dark">Gather around</p><h2>Good food, better deals.</h2></div><Link className="home-text-link" href="/deals">See all deals</Link></div><div className="mt-8 grid gap-5 lg:grid-cols-3">{visibleDeals.slice(0, 3).map((deal, index) => <article className="home-promo-card" key={deal.id} style={sectionDelay(index)}><OptimizedImage alt={deal.name} className="h-full w-full object-cover" src={dealImageUrl(deal.image)} width={900} height={600} sizes="(min-width: 1024px) 33vw, 100vw" /><div className="home-promo-overlay"><span>{deal.isFeatured ? "Featured" : "Heera Chargha deal"}</span><h3>{deal.name}</h3><p>{deal.description || "A generous meal made for sharing."}</p><div className="mt-4 flex items-center gap-3"><AddToCartButton item={deal} type="deal" className="home-primary-button">Add deal</AddToCartButton><DealDetailsDialog deal={deal} /></div></div></article>)}</div></section> : null}

        <section className="home-final-cta"><div className="mx-auto max-w-4xl px-4 text-center sm:px-6"><p className="home-eyebrow">Ready when you are</p><h2>Bring the Heera Chargha table home.</h2><p>Order your favorites for delivery or pickup and enjoy a proper Pakistani feast tonight.</p><Link className="home-primary-button mt-8 inline-flex" href="/order">Proceed to order</Link></div></section>
      </main>
    </PageShell>
  );
}
