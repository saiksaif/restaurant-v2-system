import type { Metadata } from "next";
import { PageShell } from "../components/SiteChrome";

export const metadata: Metadata = {
  title: "About",
  description: "Learn about Heera Chargha, a Lahore restaurant serving traditional chargha, BBQ, sajji, karahi, and quick local delivery.",
  alternates: { canonical: "/about" },
};

export default function AboutPage() {
  return (
    <PageShell>
      <main className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[1fr_420px]">
        <section>
          <p className="text-sm font-semibold uppercase text-red-700">About us</p>
          <h1 className="mt-2 text-4xl font-semibold">Restaurant food with deli speed.</h1>
          <p className="mt-5 max-w-3xl text-lg leading-8 text-stone-600">
            We run a compact kitchen focused on dependable everyday food: sandwiches, burgers, sides, drinks, and deli specials made for quick service and local delivery.
          </p>
          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            {["Fresh prep", "Local delivery", "Simple tracking"].map((item) => (
              <div className="rounded-md border border-stone-200 bg-white p-5 font-semibold" key={item}>{item}</div>
            ))}
          </div>
        </section>
        <img alt="Heera Chargha chargha, sajji, karahi, BBQ, naan, and traditional Pakistani food" className="h-full min-h-80 rounded-md object-cover" src="/heera-chargha-feast.png" />
      </main>
    </PageShell>
  );
}
