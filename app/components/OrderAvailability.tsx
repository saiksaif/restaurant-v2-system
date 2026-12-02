"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { OnlineOrderingAvailability, PublicSiteConfig, getPublicSiteConfig, validatePublicCart } from "../lib/api";
import { clearCart, readCart, writeCart } from "../lib/cart";

type OrderAvailabilityContextValue = {
  config: PublicSiteConfig | null;
  onlineOrdering: OnlineOrderingAvailability | null;
  acceptingOrders: boolean;
  loading: boolean;
};

const OrderAvailabilityContext = createContext<OrderAvailabilityContextValue>({
  config: null,
  onlineOrdering: null,
  acceptingOrders: true,
  loading: true,
});

export function OrderAvailabilityProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<PublicSiteConfig | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    getPublicSiteConfig()
      .then((result) => {
        if (cancelled) return;
        setConfig(result);
        if (!result.onlineOrdering.acceptingOrders) {
          clearCart();
        } else {
          const cart = readCart();
          if (cart.length) {
            validatePublicCart(cart)
              .then((validation) => {
                if (!cancelled) writeCart(validation.items);
              })
              .catch(() => {});
          }
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const value = useMemo(() => ({
    config,
    onlineOrdering: config?.onlineOrdering || null,
    acceptingOrders: config?.onlineOrdering?.acceptingOrders !== false,
    loading,
  }), [config, loading]);

  return (
    <OrderAvailabilityContext.Provider value={value}>
      {config?.onlineOrdering && !config.onlineOrdering.acceptingOrders ? (
        <div className="order-status-banner">
          {config.onlineOrdering.message}
        </div>
      ) : null}
      {children}
    </OrderAvailabilityContext.Provider>
  );
}

export function useOrderAvailability() {
  return useContext(OrderAvailabilityContext);
}
