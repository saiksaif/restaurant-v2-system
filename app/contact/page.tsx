import type { Metadata } from "next";
import Link from "next/link";
import { PageShell } from "../components/SiteChrome";

const restaurantAddress = process.env.RESTAURANT_ADDRESS || "22 Temple Rd, Mozang Chungi, Lahore, 54000";
const restaurantPhone = process.env.RESTAURANT_PHONE || "0324 4442922";
const restaurantPhone2 = process.env.RESTAURANT_PHONE_2 || "03074444758";
const phoneHref = `tel:${restaurantPhone.replace(/[^\d+]/g, "")}`;
const phoneHref2 = `tel:${restaurantPhone2.replace(/[^\d+]/g, "")}`;
const mapHref = "https://maps.app.goo.gl/rdPdzkohM4QDDfH36";

export const metadata: Metadata = { title: "Contact", description: `Contact Heera Chargha at ${restaurantAddress}.`, alternates: { canonical: "/contact" } };

export default function ContactPage() {
  return <PageShell><main><section className="reference-section"><div className="reference-section-head"><div><p className="reference-eyebrow">Contact us</p><h1 className="about-title">Come hungry. Leave happy.</h1></div><img className="contact-logo-art" src="/logo.jpeg" alt="Heera Chargha logo" /></div><div className="contact-layout"><div className="contact-info-grid"><article><span className="reference-eyebrow">Phone</span><a href={phoneHref}>{restaurantPhone}</a><p>For order changes, pickup timing, and delivery support.</p></article><article><span className="reference-eyebrow">Alternative</span><a href={phoneHref2}>{restaurantPhone2}</a><p>For restaurant and order enquiries.</p></article><article><span className="reference-eyebrow">Visit</span><h2>{restaurantAddress}</h2><p>Open daily for delivery, pickup, and family meals.</p><a className="reference-button" href={mapHref} target="_blank" rel="noreferrer">Get directions</a></article><article><span className="reference-eyebrow">Order help</span><p>Need to change an order? Call us directly. To follow an active order, use your order code and phone number.</p><div className="reference-hero-actions"><Link className="reference-button-outline" href="/order">Place an order</Link><Link className="reference-button-outline" href="/track">Track order</Link></div></article></div><img className="contact-feast" src="/heera-chargha-bbq.png" alt="Heera Chargha BBQ platter" /></div></section></main></PageShell>;
}
