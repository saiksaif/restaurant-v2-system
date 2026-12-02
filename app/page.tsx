import type { Metadata } from "next";
import Link from "next/link";
import { AddToCartButton } from "./components/AddToCartButton";
import { BranchSelector } from "./components/BranchSelector";
import { DealDetailsDialog } from "./components/DealDetailsDialog";
import { OptimizedImage } from "./components/OptimizedImage";
import { PageShell } from "./components/SiteChrome";
import { dealImageUrl, getHomeData, money, productImageUrl } from "./lib/api";
import { DEFAULT_OG_IMAGE, SITE_DESCRIPTION, SITE_TITLE } from "./lib/seo";

export const metadata: Metadata = { title: SITE_TITLE, description: SITE_DESCRIPTION, alternates: { canonical: "/" }, openGraph: { title: SITE_TITLE, description: SITE_DESCRIPTION, url: "/", images: [DEFAULT_OG_IMAGE] } };

const steps = [
  ["01", "Select location", "Choose the branch and delivery area closest to you."],
  ["02", "Choose your feast", "Pick your favourites from the selected branch menu."],
  ["03", "Place your order", "Choose delivery or pickup and confirm in a few clicks."],
  ["04", "Enjoy the meal", "Track your order while we prepare it fresh."],
];

function sectionDelay(index: number) { return { animationDelay: `${index * 70}ms` }; }

export default async function Home({ searchParams }: { searchParams?: Promise<{ branch?: string; changeBranch?: string }> }) {
  const params = await searchParams;
  const branch = String(params?.branch || "").trim();
  const changeBranch = params?.changeBranch === "1";

  if (!branch) {
    return <PageShell><main className="branch-selection-page"><BranchSelector forceOpen={changeBranch} /></main></PageShell>;
  }

  const { popularItems, deals, categories } = await getHomeData(branch);
  const featuredItems = popularItems.slice(0, 4);
  const popular = popularItems.slice(0, 8);
  const branchQuery = `?branch=${encodeURIComponent(branch)}`;

  return <PageShell>
    <main>
      <section className="reference-hero">
        <div className="reference-hero-inner">
          <div className="reference-hero-copy animate-rise"><p className="reference-eyebrow">Heera Chargha · Lahore</p><h1>Taste the tradition, served fresh daily.</h1><p>Discover the rich flavours of traditional Pakistani cuisine, prepared with passion and served with care.</p><div className="reference-hero-actions"><Link className="reference-button" href="/order">Order now</Link><Link className="reference-button-outline" href={`/menu${branchQuery}`}>Explore menu</Link></div><div className="reference-hero-meta"><span>●</span><span>Delivery & pickup</span><span>●</span><span>Freshly prepared</span></div></div>
          <div className="reference-hero-art animate-card"><img src="/heera-chargha-hero.png" alt="Chargha, sajji rice, BBQ and naan from Heera Chargha" /><div className="reference-hero-stamp"><strong>Fresh daily</strong><span>Traditional taste, nearby</span></div></div>
        </div>
      </section>

      <section className="reference-section" id="popular"><div className="reference-section-head"><div><p className="reference-eyebrow">From our kitchen</p><h2>Our most loved dishes.</h2></div><p>Every dish is made for generous portions, warm tables, and the cravings that bring everyone together.</p></div><div className="reference-card-grid">{featuredItems.map((item, index) => <article className="reference-product-card animate-card" key={item.id} style={sectionDelay(index)}><div className="reference-product-card-image"><OptimizedImage alt={item.name} className="h-full w-full object-cover" src={productImageUrl(item.online_image_url)} width={720} height={540} sizes="(min-width: 900px) 25vw, 50vw" /></div><div className="reference-product-card-body"><p className="reference-eyebrow">{item.category_name || "Chef selection"}</p><h3>{item.name}</h3><p>{item.online_description || "Freshly prepared and packed with care."}</p><div className="reference-product-card-footer"><span className="reference-product-price">{money(item.discounted_sale_price || item.sale_price)}</span><AddToCartButton item={item} type="product" className="reference-add-button">Add to cart</AddToCartButton></div></div></article>)}</div></section>

      <section className="reference-section soft"><div className="reference-section-head"><div><p className="reference-eyebrow">A simple way to order</p><h2>From our kitchen to your table.</h2></div><Link className="reference-button-outline" href="/track">Track an order</Link></div><div className="reference-steps">{steps.map(([number, title, body]) => <article className="reference-step" key={number}><span>{number}</span><h3>{title}</h3><p>{body}</p></article>)}</div></section>

      <section className="reference-section"><div className="reference-section-head"><div><p className="reference-eyebrow">The heritage menu</p><h2>Find your favourite.</h2></div><Link className="reference-button-outline" href="/menu">View full menu</Link></div><div className="reference-category-grid">{categories.slice(0, 6).map((category, index) => <Link className="reference-category" href="/menu" key={category}><small>0{index + 1}</small><span>{category}</span><span>+</span></Link>)}</div></section>

      <section className="reference-section soft"><div className="reference-section-head"><div><p className="reference-eyebrow">Favourites worth sharing</p><h2>Popular at the table.</h2></div><Link className="reference-button-outline" href="/menu">Browse menu</Link></div><div className="reference-card-grid">{popular.map((item, index) => <article className="reference-product-card animate-card" key={item.id} style={sectionDelay(index)}><div className="reference-product-card-image"><OptimizedImage alt={item.name} className="h-full w-full object-cover" src={productImageUrl(item.online_image_url)} width={720} height={540} sizes="(min-width: 900px) 25vw, 50vw" /></div><div className="reference-product-card-body"><p className="reference-eyebrow">{item.sub_category_name || item.category_name || "House menu"}</p><h3>{item.name}</h3><p>{item.online_description || "Freshly prepared and packed for delivery."}</p><div className="reference-product-card-footer"><span className="reference-product-price">{money(item.discounted_sale_price || item.sale_price)}</span><AddToCartButton item={item} type="product" className="reference-add-button">Add to cart</AddToCartButton></div></div></article>)}</div></section>

      {deals.length ? <section className="reference-section"><div className="reference-section-head"><div><p className="reference-eyebrow">Special occasions</p><h2>Good food, better deals.</h2></div><Link className="reference-button-outline" href="/deals">See all deals</Link></div><div className="reference-promo-grid">{deals.slice(0, 3).map((deal, index) => <article className="reference-promo" key={deal.id} style={sectionDelay(index)}><OptimizedImage alt={deal.name} className="h-full w-full object-cover" src={dealImageUrl(deal.image)} width={900} height={600} sizes="(min-width: 900px) 33vw, 100vw" /><div className="reference-promo-content"><span>{deal.isFeatured ? "Featured" : "Heera Chargha deal"}</span><h3>{deal.name}</h3><p>{deal.description || "A generous meal made for sharing."}</p><div className="reference-hero-actions"><AddToCartButton item={deal} type="deal" className="reference-add-button">Add deal</AddToCartButton><DealDetailsDialog deal={deal} /></div></div></article>)}</div></section> : null}

      <section className="reference-section soft"><div className="reference-editorial"><div><p className="reference-eyebrow">Our story</p><h2>A table built around tradition.</h2><p>Heera Chargha brings the warmth of a Pakistani family table to every order: honest ingredients, time-tested recipes, and food prepared with care.</p><Link className="reference-button" href="/about">Discover our story</Link></div><img src="/heera-chargha-feast.png" alt="Traditional Heera Chargha feast" /></div></section>

      <section className="reference-final-cta"><p className="reference-eyebrow">Ready when you are</p><h2>Bring the Heera Chargha table home.</h2><p>Order your favourites for delivery or pickup and make tonight memorable.</p><Link className="reference-button" href="/order">Proceed to order</Link></section>
    </main>
  </PageShell>;
}
