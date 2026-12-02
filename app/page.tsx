import type { Metadata } from "next";
import Link from "next/link";
import { AddToCartButton } from "./components/AddToCartButton";
import { OptimizedImage } from "./components/OptimizedImage";
import { PageShell } from "./components/SiteChrome";
import { BranchSelector } from "./components/BranchSelector";
import { getHomeData, money, productImageUrl } from "./lib/api";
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

function ArrowIcon() {
  return <svg aria-hidden="true" viewBox="0 0 16 16" fill="none"><path d="M3.5 12.5 12 4m0 0H5m7 0v7" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.4" /></svg>;
}

function DownIcon() {
  return <svg aria-hidden="true" viewBox="0 0 16 16" fill="none"><path d="M8 2.5v10m0 0 4-4m-4 4-4-4" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.4" /></svg>;
}

export default async function Home({
  searchParams,
}: {
  searchParams?: Promise<{ branch?: string }>;
}) {
  const branch = String((await searchParams)?.branch || "").trim();
  const { popularItems, categories } = await getHomeData(branch || undefined);

  return (
    <PageShell>
      <main className="home-page">
        {!branch ? <div className="home-branch-gate"><BranchSelector /></div> : null}

        <section className="home-hero">
          <OptimizedImage
            alt="A Heera Chargha feast with roasted chicken, BBQ, rice, and naan"
            className="home-hero-image"
            src="/heera-chargha-hero.png"
            fill
            priority
            sizes="100vw"
          />
          <div className="home-hero-shade" />
          <div className="home-hero-inner">
            <div className="home-hero-copy">
              <p className="home-hero-location">Heera Chargha <span /> Lahore</p>
              <h1>Chargha. BBQ.<br />All around<br />the table.</h1>
              <p className="home-hero-description">
                Gather around slow-roasted chargha, smoky BBQ, sajji, karahi,
                and the favourites that make a meal feel like home.
              </p>
              <div className="home-hero-actions">
                <Link className="home-primary-link" href="/menu">Explore the menu <ArrowIcon /></Link>
                <Link className="home-secondary-link" href="/track">Track your order</Link>
              </div>
            </div>
            <div className="home-hero-stamp" aria-hidden="true">
              <span>Gather</span><span>·</span><span>Eat</span><span>·</span><span>Repeat</span>
            </div>
          </div>
          <a className="home-hero-scroll" href="#popular">Discover the menu <DownIcon /></a>
        </section>

        <section className="home-intro-band">
          <p>From the first bite to the last naan, there’s always room at our table.</p>
          <Link href="/about">A little about us <ArrowIcon /></Link>
        </section>

        <section className="home-popular" id="popular">
          <div className="home-section-heading">
            <div>
              <p className="home-section-label">Made for the middle of the table</p>
              <h2>House favourites</h2>
            </div>
            <Link className="text-link" href="/menu">See the full menu <ArrowIcon /></Link>
          </div>

          {popularItems.length ? (
            <div className="home-food-grid">
              {popularItems.map((item, index) => (
                <article className={`home-food-card home-food-card-${index % 3}`} key={item.id}>
                  <Link className="home-food-image" href="/menu" aria-label={`Browse ${item.name} on the menu`}>
                    <OptimizedImage
                      alt={item.name}
                      className="home-food-img"
                      src={productImageUrl(item.online_image_url)}
                      width={720}
                      height={540}
                      sizes="(min-width: 960px) 25vw, (min-width: 600px) 50vw, 100vw"
                    />
                    <span className="home-food-category">{item.sub_category_name || item.category_name || "From our menu"}</span>
                  </Link>
                  <div className="home-food-details">
                    <div>
                      <h3>{item.name}</h3>
                      <p>{item.online_description || "Prepared fresh for the table."}</p>
                    </div>
                    <div className="home-food-order">
                      <span>{money(item.discounted_sale_price || item.sale_price)}</span>
                      <AddToCartButton item={item} type="product" className="home-add-button">Add <span aria-hidden="true">+</span></AddToCartButton>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="home-empty-state">Online menu items will appear here after products are enabled from the POS catalog.</div>
          )}
        </section>

        <section className="home-categories">
          <div className="home-categories-intro">
            <p className="home-section-label">There’s something for everyone</p>
            <h2>Find your<br />kind of feast.</h2>
            <Link className="home-dark-link" href="/menu">Browse every dish <ArrowIcon /></Link>
          </div>
          {categories.length ? (
            <div className="home-category-list">
              {categories.map((category) => (
                <Link className="home-category-link" href="/menu" key={category}>
                  <span>{category}</span>
                  <span className="home-category-arrow"><ArrowIcon /></span>
                </Link>
              ))}
            </div>
          ) : (
            <div className="home-empty-state">Categories will appear here when online menu items are available.</div>
          )}
        </section>

        <section className="home-location">
          <div className="home-location-copy">
            <p className="home-section-label">Come by or call it in</p>
            <h2>Good food’s<br /><em>close to home.</em></h2>
            <p>Visit Heera Chargha for traditional chargha, BBQ, sajji, karahi, and fresh Pakistani food.</p>
            <Link className="home-primary-link" href="/contact">Find us in Lahore <ArrowIcon /></Link>
          </div>
          <div className="home-map-frame">
            <iframe
              allowFullScreen
              loading="lazy"
              referrerPolicy="strict-origin-when-cross-origin"
              src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3399.862208742627!2d74.31369367512065!3d31.555395945412073!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x391904abc21e7a59%3A0x41b310db3ec280ff!2sHeera%20Chargha!5e0!3m2!1sen!2s!4v1795953331843!5m2!1sen!2s"
              title="Heera Chargha location on Google Maps"
            />
          </div>
        </section>
      </main>
    </PageShell>
  );
}
