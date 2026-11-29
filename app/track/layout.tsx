import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Track Order",
  description: "Track your Heera Chargha delivery order using your order code and phone number.",
  alternates: { canonical: "/track" },
  robots: {
    index: false,
    follow: false,
  },
};

export default function TrackLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
