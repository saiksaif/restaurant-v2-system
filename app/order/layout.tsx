import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Order Online",
  description: "Review your cart and place a Heera Chargha delivery or pickup order online.",
  alternates: { canonical: "/order" },
};

export default function OrderLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
