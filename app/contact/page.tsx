import type { Metadata } from "next";
import Link from "next/link";
import { PageShell } from "../components/SiteChrome";

const restaurantAddress = process.env.RESTAURANT_ADDRESS || "22 Temple Rd, Mozang Chungi, Lahore, 54000";
const restaurantPhone = process.env.RESTAURANT_PHONE || "0324 4442922";
const restaurantPhone2 = process.env.RESTAURANT_PHONE_2 || "03074444758";
const phoneHref = `tel:${restaurantPhone.replace(/[^\d+]/g, "")}`;
const phoneHref2 = `tel:${restaurantPhone2.replace(/[^\d+]/g, "")}`;
const mapHref = "https://maps.app.goo.gl/rdPdzkohM4QDDfH36";

export const metadata: Metadata = {
  title: "Contact",
  description: `Contact Heera Chargha at ${restaurantAddress} for pickup, delivery, order questions, and restaurant support.`,
  alternates: { canonical: "/contact" },
};

export default function ContactPage() {
  return (
    <PageShell>
      <main className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 lg:grid-cols-[minmax(0,1fr)_420px]">
        <section className="grid content-start gap-8">
          <div>
            <p className="text-sm font-semibold uppercase text-red-700">Contact</p>
            <h1 className="mt-2 max-w-3xl text-4xl font-semibold">Talk to Heera Chargha.</h1>
            <p className="mt-4 max-w-2xl leading-7 text-stone-600">
              Call us for order changes, pickup timing, delivery questions, or help tracking an online order.
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <section className="rounded-md border border-stone-200 bg-white p-6 shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-wide text-red-700">Phone</p>
              <a className="mt-3 block text-3xl font-semibold text-stone-950 hover:text-red-800" href={phoneHref}>
                {restaurantPhone}
              </a>
              <p className="mt-3 text-sm leading-6 text-stone-600">Best for urgent order changes, pickup confirmation, and delivery support.</p>
            </section>

            <section className="rounded-md border border-stone-200 bg-white p-6 shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-wide text-red-700">Phone 2</p>
              <a className="mt-3 block text-3xl font-semibold text-stone-950 hover:text-red-800" href={phoneHref2}>
                {restaurantPhone2}
              </a>
              <p className="mt-3 text-sm leading-6 text-stone-600">Alternative contact for order inquiries.</p>
            </section>
          </div>

          <section className="rounded-md border border-stone-200 bg-white p-6 shadow-sm">
            <h2 className="text-xl font-semibold">Location</h2>
            <h2 className="mt-3 text-2xl font-semibold leading-snug">{restaurantAddress}</h2>
              <a aria-label="Open Heera Chargha location in Google Maps" className="mt-4 inline-flex rounded-full border border-stone-300 px-5 py-2 text-sm font-semibold text-stone-800 hover:border-red-200 hover:text-red-800" href={mapHref} target="_blank" rel="noreferrer">
                Open in maps
              </a>
            </section>
          


          <section className="rounded-md border border-stone-200 bg-white p-6 shadow-sm">
            <h2 className="text-xl font-semibold">Order Help</h2>
            <div className="mt-5 grid gap-4 md:grid-cols-3">
              {[
                ["Pickup", "Place a pickup order online and collect it from the restaurant counter."],
                ["Delivery", "Select your address and map pin at checkout to confirm delivery availability."],
                ["Tracking", "Use your order code and phone number to check the latest status."],
              ].map(([title, body]) => (
                <div className="rounded-md border border-stone-200 bg-stone-50 p-4" key={title}>
                  <h3 className="font-semibold">{title}</h3>
                  <p className="mt-2 text-sm leading-6 text-stone-600">{body}</p>
                </div>
              ))}
            </div>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link className="rounded-full bg-red-700 px-5 py-3 text-sm font-semibold text-white hover:bg-red-800" href="/order">
                Place an order
              </Link>
              <Link className="rounded-full border border-stone-300 px-5 py-3 text-sm font-semibold text-stone-800 hover:border-red-200 hover:text-red-800" href="/track">
                Track order
              </Link>
            </div>
          </section>
        </section>

        <aside className="grid content-start gap-4 lg:sticky lg:top-28 lg:self-start">
          <section className="rounded-md border border-stone-200 bg-white p-6 shadow-sm">
            <h2 className="text-xl font-semibold">Visit Us</h2>
            <div className="mt-5 grid gap-4 text-sm">
              <div>
                <div className="font-semibold text-stone-950">Address</div>
                <p className="mt-1 leading-6 text-stone-600">{restaurantAddress}</p>
              </div>
              <div>
                <div className="font-semibold text-stone-950">Phone</div>
                <a className="mt-1 inline-flex text-red-800 hover:text-red-900" href={phoneHref}>{restaurantPhone} </a>
              </div>
              <div>
                <div className="font-semibold text-stone-950">Phone 2</div>
                <a className="mt-1 inline-flex text-red-800 hover:text-red-900" href={phoneHref2}>{restaurantPhone2} </a>
              </div>
              <div>
                <div className="font-semibold text-stone-950">Hours</div>
                <p className="mt-1 leading-6 text-stone-600">Open daily, 6:00 PM - 4:00 AM</p>
              </div>
            </div>
          </section>

          <section className="overflow-hidden rounded-md border border-stone-200 bg-white shadow-sm">
            <div className="aspect-[4/3] bg-[url('/heera-chargha-bbq.png')] bg-cover bg-center" />
            <div className="p-5">
              <h2 className="font-semibold">Pickup and Delivery</h2>
              <p className="mt-2 text-sm leading-6 text-stone-600">
                Order online for pickup or local delivery. For immediate changes after placing an order, call the restaurant directly.
              </p>
            </div>
          </section>
        </aside>
      </main>
    </PageShell>
  );
}
