import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import {
  IconArrowBigUp,
  IconBuildingWarehouse,
  IconCalculator,
  IconCash,
  IconCreditCard,
  IconCreditCardPay,
  IconMinus,
  IconNote,
  IconPackage,
  IconPaperBag,
  IconPencilPlus,
  IconPlus,
  IconReceipt,
  IconRosetteDiscount,
  IconShoppingCart,
  IconShoppingBag,
  IconToolsKitchen2,
  IconTrash,
  IconTruckDelivery,
  IconUserDollar,
} from "@tabler/icons-react";
import { Modal } from "../components/Modal";
import { LoadingButton } from "../components/LoadingButton";
import { ProgressiveImage } from "../components/ProgressiveImage";
import { ReceiptPrintModal } from "../components/ReceiptPrintModal";
import { api, productImageSrc } from "../lib/api";
import { calculateTax, cents, formatMinorAmount, taxRateForMethod } from "../lib/money";
import { canEdit } from "../lib/permissions";
import { printReceiptViaWebUsb } from "../lib/receiptPrinter";

function integerAmountInput(value) {
  return String(value || "").replaceAll(",", "").split(".")[0].replace(/[^\d]/g, "");
}

function integerAmountDisplay(value) {
  return String(Math.max(0, Math.round(Number(value) || 0)));
}

export function Pos({ data, cart, setCart, request, flash, formatRs, receipt, setReceipt, isActionPending, user, location, navigate }) {
  const [search, setSearch] = useState("");
  const [catalogTab, setCatalogTab] = useState("products");
  const [includeWarehouse, setIncludeWarehouse] = useState(false);
  const [saleType, setSaleType] = useState("retail");
  const [orderType, setOrderType] = useState("takeaway");
  const [customerId, setCustomerId] = useState("");
  const [stockLocationId, setStockLocationId] = useState("");
  const [dineInMode, setDineInMode] = useState("table");
  const [tableId, setTableId] = useState("");
  const allowEdit = canEdit(user, "pos");
  const [orderLabel, setOrderLabel] = useState("");
  const [payLater, setPayLater] = useState(false);
  const [billDiscount, setBillDiscount] = useState(0);
  const [billNote, setBillNote] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [settleMethod, setSettleMethod] = useState("cash");
  const [amountReceived, setAmountReceived] = useState(0);
  const [calcExpression, setCalcExpression] = useState("");
  const [calcResult, setCalcResult] = useState("");
  const [showReceipt, setShowReceipt] = useState(false);
  const [showCalculator, setShowCalculator] = useState(false);
  const [showCustomerModal, setShowCustomerModal] = useState(false);
  const [openNoteProductId, setOpenNoteProductId] = useState(null);
  const [editingOrder, setEditingOrder] = useState(null);
  const [settlingOrder, setSettlingOrder] = useState(null);
  const [customerForm, setCustomerForm] = useState({ name: "", phone: "", address: "" });
  const catalogRequestRef = useRef(0);
  const searchInputRef = useRef(null);
  const amountInputRef = useRef(null);
  const dealsEnabled = data.settings?.website_deals_enabled !== "false";
  const stockRequired = data.settings?.stock_required !== "false";
  const productRows = data.products || [];
  const customerRows = data.customers || [];
  const menuWideDiscountPercent = data.settings?.menu_wide_discount_enabled === "false" || data.settings?.menu_wide_discount_website_only === "true" ? 0 : Math.min(100, Math.max(0, Number(data.settings?.menu_wide_discount_percent || 0)));

  const query = search.trim().toLowerCase();
  const numericProductSearch = /^\d+$/.test(query);
  const hasFrontStock = (product) => Number(product.component_count || 0) > 0 ? Number(product.recipe_front_available || 0) > 0 : Number(product.front_stock || 0) > 0;
  const hasWarehouseStock = (product) => Number(product.component_count || 0) > 0 ? Number(product.recipe_warehouse_available || 0) > 0 : Number(product.warehouse_stock || 0) > 0;
  const isStockCategory = (product) => [product.category_name, product.parent_category_name].some((name) => String(name || "").trim().toLowerCase() === "stock");
  const catalogProducts = productRows.filter((product) => {
    if (!product.is_active) return false;
    if (catalogTab === "all") return !stockRequired || hasFrontStock(product) || hasWarehouseStock(product);
    if (catalogTab !== "products") return true;
    if (isStockCategory(product)) return false;
    if (!stockRequired) return true;
    if (includeWarehouse) return hasFrontStock(product) || hasWarehouseStock(product);
    return hasFrontStock(product);
  });

  useEffect(() => {
    if (!dealsEnabled && catalogTab === "deals") setCatalogTab("products");
  }, [catalogTab, dealsEnabled]);
  const productSearchGroups = catalogProducts.reduce((groups, p) => {
    if (!p.is_active) return groups;
    if (!query) {
      if (Number(p.quick_add) !== 0) groups.text.push(p);
      return groups;
    }
    const id = String(p.id);
    const barcode = String(p.barcode || "").trim();
    if (numericProductSearch) {
      if (id === query || barcode === query) groups.exact.push(p);
      else if (id.includes(query) || barcode.includes(query)) groups.similar.push(p);
      return groups;
    }
    if (`${p.name} ${p.barcode || ""} ${p.category_name || ""} ${p.sub_category_name || ""} ${p.category_search_text || ""} ${p.id}`.toLowerCase().includes(query)) groups.text.push(p);
    return groups;
  }, { exact: [], similar: [], text: [] });
  const products = numericProductSearch ? [...productSearchGroups.exact, ...productSearchGroups.similar] : productSearchGroups.text;
  const groupedAllItems = !query && catalogTab === "all"
    ? products.reduce((groups, product) => {
      const category = product.category_name || "Uncategorized";
      groups[category] = [...(groups[category] || []), product];
      return groups;
    }, {})
    : null;
  const deals = (data.deals || []).filter((deal) => {
    if (!deal.isActive) return false;
    if (!query) return true;
    return `${deal.name} ${deal.serialNumber || ""} ${deal.description || ""} ${deal.products?.map((item) => item.name).join(" ")}`.toLowerCase().includes(query);
  });
  const subtotal = useMemo(() => cart.reduce((sum, item) => sum + item.price * item.quantity, 0), [cart]);
  const itemDiscount = useMemo(() => cart.reduce((sum, item) => sum + item.discount, 0), [cart]);
  const billDiscountCents = cents(billDiscount);
  const taxable = Math.max(0, subtotal - itemDiscount - billDiscountCents);
  const tax = calculateTax(data.settings, taxable, paymentMethod);
  const grand = Math.max(0, taxable + tax);
  const checkoutGrand = settlingOrder ? Number(settlingOrder.balance_amount || settlingOrder.grand_total || grand) : grand;
  const defaultReceivedAmount = integerAmountDisplay(Math.ceil(checkoutGrand / 100));
  const amountReceivedValue = integerAmountDisplay(amountReceived || defaultReceivedAmount);
  const received = cents(amountReceivedValue);
  const cashPaymentShort = (orderType !== "dine_in" && paymentMethod === "cash" || Boolean(settlingOrder)) && received < checkoutGrand;
  const activeDineInOrders = [...(data.openTableOrders || []), ...(data.nonTableDineInOrders || [])];
  const sellableLocations = (data.stockLocations || []).filter((location) => Number(location.is_sellable) !== 0);
  const defaultSaleLocation = sellableLocations.find((location) => location.code === (orderType === "delivery" ? "dispatch" : "front")) || sellableLocations[0];
  const selectedStockLocationId = stockLocationId || (defaultSaleLocation ? String(defaultSaleLocation.id) : "");

  useEffect(() => {
    const saleId = location?.state?.editSaleId;
    if (!saleId || String(editingOrder?.id || "") === String(saleId)) return;
    loadOrderForEdit(saleId, { settle: String(location?.state?.settleActiveOrderId || "") === String(saleId) });
  }, [location?.state?.editSaleId]);

  useEffect(() => {
    let active = true;
    const requestId = catalogRequestRef.current + 1;
    catalogRequestRef.current = requestId;
    const params = new URLSearchParams({
      tab: catalogTab,
      page_size: "all"
    });
    if (search.trim()) params.set("search", search.trim());
    if (includeWarehouse) params.set("include_warehouse", "true");
    api(`/api/pos/catalog?${params.toString()}`, { method: "GET" })
      .then((catalog) => {
        if (!active || catalogRequestRef.current !== requestId) return;
        request.replaceData({ products: catalog.products || [], deals: catalog.deals || [] });
      })
      .catch((err) => {
        if (!active || catalogRequestRef.current !== requestId) return;
        flash(err.message, true);
      });
    return () => {
      active = false;
    };
  }, [catalogTab, includeWarehouse, search]);

  useEffect(() => {
    function handleSearchShortcut(event) {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      if (showReceipt || showCalculator || showCustomerModal) return;
      if (!event.shiftKey || !matchesDigitShortcut(event, 1)) return;
      event.preventDefault();
      focusSearchInput();
    }

    window.addEventListener("keydown", handleSearchShortcut);
    return () => window.removeEventListener("keydown", handleSearchShortcut);
  }, [showReceipt, showCalculator, showCustomerModal, flash]);

  useEffect(() => {
    function handleOptionShortcut(event) {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || !event.shiftKey) return;
      if (showReceipt || showCalculator || showCustomerModal) return;
      const action = {
        F2: () => reprice("retail"),
        F4: () => reprice("wholesale"),
        F7: () => changeOrderType("takeaway"),
        F8: () => changeOrderType("dine_in"),
        F9: () => changeOrderType("delivery")
      }[event.key];
      if (!action) return;
      event.preventDefault();
      action();
    }

    window.addEventListener("keydown", handleOptionShortcut);
    return () => window.removeEventListener("keydown", handleOptionShortcut);
  }, [showReceipt, showCalculator, showCustomerModal, editingOrder, productRows]);

  useEffect(() => {
    function handlePaymentShortcut(event) {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || !event.shiftKey) return;
      if (showReceipt || showCalculator || showCustomerModal) return;
      if (matchesDigitShortcut(event, 2)) {
        event.preventDefault();
        focusAmountInput();
        return;
      }
      const action = {
        3: () => orderType !== "dine_in" && !payLater && setPaymentMethod("cash"),
        4: () => orderType !== "dine_in" && !payLater && setPaymentMethod("card"),
        5: () => orderType !== "dine_in" && !payLater && setPaymentMethod("customer_account"),
        0: () => saveCurrentSale()
      }[shortcutDigit(event)];
      if (!action) return;
      event.preventDefault();
      action();
    }

    window.addEventListener("keydown", handlePaymentShortcut);
    return () => window.removeEventListener("keydown", handlePaymentShortcut);
  }, [showReceipt, showCalculator, showCustomerModal, cart, orderType, dineInMode, tableId, orderLabel, payLater, paymentMethod, received, grand, isActionPending, flash]);

  useEffect(() => {
    function handleCartShortcut(event) {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || !event.shiftKey) return;
      if (showReceipt || showCalculator || showCustomerModal) return;
      const action = {
        6: () => clearCart(),
        7: () => incrementEveryCartItem(),
        8: () => incrementLastCartItem()
      }[shortcutDigit(event)];
      if (!action) return;
      event.preventDefault();
      action();
    }

    window.addEventListener("keydown", handleCartShortcut);
    return () => window.removeEventListener("keydown", handleCartShortcut);
  }, [showReceipt, showCalculator, showCustomerModal, cart, productRows, flash]);

  useEffect(() => {
    function handleCatalogShortcut(event) {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || !event.shiftKey) return;
      if (showReceipt || showCalculator || showCustomerModal) return;
      const nextTab = {
        F10: "products",
        ...(dealsEnabled ? { F11: "deals" } : {}),
        F12: "all"
      }[event.key];
      if (!nextTab) return;
      event.preventDefault();
      setCatalogTab(nextTab);
    }

    window.addEventListener("keydown", handleCatalogShortcut);
    return () => window.removeEventListener("keydown", handleCatalogShortcut);
  }, [showReceipt, showCalculator, showCustomerModal, dealsEnabled]);

  function focusSearchInput() {
    window.requestAnimationFrame(() => {
      searchInputRef.current?.focus({ preventScroll: true });
    });
  }

  function focusAmountInput() {
    window.requestAnimationFrame(() => {
      amountInputRef.current?.focus({ preventScroll: true });
      amountInputRef.current?.select();
    });
  }

  function shortcutDigit(event) {
    const match = String(event.code || "").match(/^(?:Digit|Numpad)(\d)$/);
    if (!match) return null;
    if (event.code.startsWith("Numpad") && event.getModifierState && !event.getModifierState("NumLock") && !event.repeat && !event.__posNumpadWarned) {
      event.__posNumpadWarned = true;
      flash("Num Lock appears to be off. Turn it on if numpad shortcuts behave differently.", true);
    }
    return Number(match[1]);
  }

  function matchesDigitShortcut(event, digit) {
    return shortcutDigit(event) === digit;
  }

  function changeOrderType(value) {
    if (Boolean(editingOrder) && value !== "dine_in") return;
    setOrderType(value);
    setStockLocationId("");
    if (value !== "dine_in") {
      setPayLater(false);
      setTableId("");
      setOrderLabel("");
    }
  }

  function clearCart() {
    setCart([]);
    setReceipt(null);
    setOpenNoteProductId(null);
  }

  function incrementCartItem(item) {
    const source = item.type === "deal" ? null : productRows.find((p) => p.id === item.product_id);
    const quantity = item.quantity + 1;
    const unitDiscount = item.type === "deal" ? dealUnitDiscount(item.price) : Math.round(item.price * effectiveProductDiscountPercent(source) / 100);
    return { ...item, quantity, discount: unitDiscount * quantity };
  }

  function incrementEveryCartItem() {
    setCart((items) => items.map(incrementCartItem));
  }

  function incrementLastCartItem() {
    setCart((items) => items.map((item, index) => index === items.length - 1 ? incrementCartItem(item) : item));
  }

  function activeOrderById(saleId) {
    return activeDineInOrders.find((order) => String(order.id) === String(saleId));
  }

  async function loadOrderForEdit(saleId, { settle = false } = {}) {
    try {
      const result = await request(`/api/receipt?id=${saleId}`, null, "GET", `pos:edit-load:${saleId}`);
      const sale = result.receiptData?.sale;
      if (!sale || sale.order_type !== "dine_in" || sale.payment_status === "paid") throw new Error("Only active dine-in orders can be edited");
      const nextCart = (result.receiptData.items || []).filter((item) => item.deleted_product !== 1).map((item) => ({
        type: item.item_type === "deal" ? "deal" : "product",
        deal_id: item.deal_id || undefined,
        product_id: item.item_type === "deal" ? undefined : item.product_id,
        name: item.product_name,
        quantity: Number(item.quantity || 1),
        price: item.unit_price,
        discount: item.discount || 0,
        note: item.note || "",
        unit_multiplier: Number(item.unit_multiplier || 1),
        breakdown: item.breakdown || []
      }));
      setEditingOrder(sale);
      setSettlingOrder(settle ? sale : null);
      setCart(nextCart);
      setSaleType(sale.sale_type || "retail");
      setOrderType("dine_in");
      const activeOrder = activeOrderById(sale.id);
      setDineInMode(activeOrder?.table_id ? "table" : "no_table");
      setCustomerId(sale.customer_id ? String(sale.customer_id) : "");
      setTableId(activeOrder?.table_id ? String(activeOrder.table_id) : "");
      setOrderLabel(sale.order_label || "");
      setBillDiscount(formatMinorAmount(sale.bill_discount || 0));
      setBillNote(sale.note || "");
      if (settle) {
        setPaymentMethod(settleMethod);
        setAmountReceived(integerAmountDisplay(Math.ceil(Number(sale.balance_amount || sale.grand_total || 0) / 100)));
      }
      setReceipt(null);
      setShowReceipt(false);
      flash(settle ? `Bill ${sale.invoice_no} loaded. Enter the amount received to settle it.` : `Editing ${sale.invoice_no}.`);
      if (navigate) navigate("/pos", { replace: true, state: { editSaleId: sale.id, ...(settle ? { settleActiveOrderId: sale.id } : {}) } });
      return true;
    } catch (err) {
      flash(err.message, true);
      if (navigate) navigate("/pos", { replace: true, state: {} });
      return false;
    }
  }

  function cancelEdit() {
    setEditingOrder(null);
    setSettlingOrder(null);
    setCart([]);
    setTableId("");
    setOrderLabel("");
    setBillDiscount(0);
    setBillNote("");
    setOpenNoteProductId(null);
    if (navigate) navigate("/pos", { replace: true, state: {} });
  }

  function addToCart(product) {
    setCart((items) => {
      const existing = items.find((item) => item.product_id === product.id);
      const price = saleType === "wholesale" && product.wholesale_price ? product.wholesale_price : product.sale_price;
      const unitDiscount = Math.round(price * effectiveProductDiscountPercent(product) / 100);
      if (existing) {
        return items.map((item) => item.product_id === product.id ? { ...item, quantity: item.quantity + 1, discount: unitDiscount * (item.quantity + 1) } : item);
      }
      return [...items, { product_id: product.id, name: product.name, quantity: 1, price, discount: unitDiscount, note: "", unit_multiplier: Number(product.sale_unit_size || 1), sale_unit: product.sale_unit || product.unit }];
    });
    setSearch("");
    focusSearchInput();
  }

  function addDealToCart(deal) {
    setCart((items) => {
      const existing = items.find((item) => item.type === "deal" && item.deal_id === deal.id);
      const price = deal.salePrice || deal.sale_price;
      const unitDiscount = dealUnitDiscount(price);
      if (existing) return items.map((item) => item.type === "deal" && item.deal_id === deal.id ? { ...item, quantity: item.quantity + 1, discount: unitDiscount * (item.quantity + 1) } : item);
      return [...items, { type: "deal", deal_id: deal.id, name: deal.name, quantity: 1, price, discount: unitDiscount, note: "", breakdown: deal.products || [] }];
    });
    setSearch("");
    focusSearchInput();
  }

  function reprice(nextSaleType) {
    setSaleType(nextSaleType);
    setCart((items) => items.map((item) => {
      if (item.type === "deal") return { ...item, discount: dealUnitDiscount(item.price) * item.quantity };
      const product = productRows.find((p) => p.id === item.product_id);
      const price = nextSaleType === "wholesale" && product?.wholesale_price ? product.wholesale_price : product?.sale_price || item.price;
      const unitDiscount = Math.round(price * effectiveProductDiscountPercent(product) / 100);
      return { ...item, price, discount: unitDiscount * item.quantity, unit_multiplier: Number(product?.sale_unit_size || item.unit_multiplier || 1), sale_unit: product?.sale_unit || product?.unit || item.sale_unit };
    }));
  }

  function updateCartQuantity(index, quantity) {
    const nextQuantity = Math.max(1, Number(quantity) || 1);
    setCart((items) => items.map((item, idx) => {
      if (idx !== index) return item;
      const source = item.type === "deal" ? null : productRows.find((p) => p.id === item.product_id);
      const unitDiscount = item.type === "deal" ? dealUnitDiscount(item.price) : Math.round(item.price * effectiveProductDiscountPercent(source) / 100);
      return { ...item, quantity: nextQuantity, discount: unitDiscount * nextQuantity };
    }));
  }

  function effectiveProductDiscountPercent(product) {
    if (!product) return 0;
    if (product.menu_wide_discount_percent !== undefined) return Number(product.discount_percent || 0);
    const productDiscount = Math.min(100, Math.max(0, Number(product.discount_percent || 0)));
    if (!menuWideDiscountPercent) return productDiscount;
    return 100 - ((100 - productDiscount) * (100 - menuWideDiscountPercent) / 100);
  }

  function dealUnitDiscount(price) {
    return Math.round(Number(price || 0) * menuWideDiscountPercent / 100);
  }

  async function saveSale() {
    try {
      if (settlingOrder) {
        const result = await request("/api/table-order/settle", {
          sale_id: settlingOrder.id,
          method: paymentMethod,
          amount: received || checkoutGrand
        }, "POST", `pos:settle:${settlingOrder.id}`);
        setReceipt({ text: result.receipt?.text || "", data: result.receiptData });
        setShowReceipt(true);
        setCart([]);
        setEditingOrder(null);
        setSettlingOrder(null);
        setBillNote("");
        if (navigate) navigate("/pos", { replace: true, state: {} });
        flash("Table bill settled. Receipt ready to print.");
        return result;
      }
      const updating = Boolean(editingOrder);
      const deferred = orderType === "dine_in";
      const amount = paymentMethod === "cash" ? received : grand;
      const payload = {
        sale_id: editingOrder?.id,
        sale_type: saleType,
        order_type: orderType,
        table_id: orderType === "dine_in" && dineInMode === "table" ? tableId : "",
        order_label: orderType === "dine_in" && dineInMode === "no_table" ? orderLabel : "",
        customer_id: customerId,
        bill_discount: billDiscountCents,
        tax_total: tax,
        stock_location_id: selectedStockLocationId,
        items: cart,
        pay_later: deferred,
        payments: deferred ? [] : [{ method: paymentMethod, amount }],
        note: billNote
      };
      const result = await request(updating ? "/api/table-order/update" : "/api/sales", payload, "POST", "pos:save-sale");
      setReceipt({ text: result.receipt?.text || "", data: result.receiptData });
      setShowReceipt(deferred);
      setCart([]);
      setBillNote("");
      if (deferred) {
        setPayLater(false);
        setTableId("");
        setOrderLabel("");
      }
      if (updating) setEditingOrder(null);
      if (updating && navigate) navigate("/pos", { replace: true, state: {} });
      if (deferred) {
        flash(updating ? "Active dine-in order updated." : "Active dine-in order saved.");
      } else {
        try {
          await printReceiptViaWebUsb(result.receiptData);
          flash("Sale saved. Receipt sent to printer.");
        } catch (printError) {
          flash(printError.message, true);
        }
      }
      return result;
    } catch (err) {
      flash(err.message, true);
      return null;
    }
  }

  async function saveCurrentSale() {
    if (!allowEdit) return;
    if (!cart.length || (orderType === "dine_in" && dineInMode === "table" && !tableId) || (orderType === "dine_in" && dineInMode === "no_table" && !orderLabel.trim())) return;
    if (cashPaymentShort) return flash("Amount received is less than the total.", true);
    if (isActionPending?.("pos:save-sale")) return;
    const nextData = await saveSale();
    if (nextData) request.replaceData(nextData);
  }

  async function saveCustomer() {
    try {
      const nextData = await request("/api/customers", { ...customerForm, opening_balance: 0 }, "POST", "pos:save-customer");
      await request.replaceData(nextData);
      const refreshed = await request("/api/accounts/options?account_type=customer&page_size=all", null, "GET", "pos:customers");
      request.replaceData({ customers: refreshed.customers || [] });
      const saved = [...(refreshed.customers || [])].sort((a, b) => b.id - a.id)[0];
      if (saved) setCustomerId(String(saved.id));
      setCustomerForm({ name: "", phone: "", address: "" });
      setShowCustomerModal(false);
      flash("Customer saved and selected.");
    } catch (err) {
      flash(err.message, true);
    }
  }

  async function loadReceipt(order) {
    try {
      const result = await request(`/api/receipt?id=${order.id}`, null, "GET", `pos:receipt:${order.id}`);
      setReceipt({ text: result.receipt?.text || "", data: result.receiptData });
      setShowReceipt(true);
    } catch (err) {
      flash(err.message, true);
    }
  }

  async function settleOrder(order) {
    await loadOrderForEdit(order.id, { settle: true });
  }

  async function editActiveOrder(order) {
    await loadOrderForEdit(order.id);
  }

  function calculateExpression() {
    try {
      const expression = calcExpression.trim();
      if (!expression) return setCalcResult("");
      if (!/^[\d+\-*/().%\s]+$/.test(expression)) throw new Error("Only numbers and math operators are allowed");
      const result = Function(`"use strict"; return (${expression.replace(/(\d+(?:\.\d+)?)%/g, "($1/100)")})`)();
      if (!Number.isFinite(result)) throw new Error("Invalid calculation");
      setCalcResult(String(Math.round(result * 100) / 100));
    } catch (err) {
      setCalcResult(err.message);
    }
  }

  function productCard(product) {
    const imageUrl = productImageSrc(product.online_image_url);
    const discountPercent = effectiveProductDiscountPercent(product);
    const discountedPrice = Math.round(Number(product.sale_price || 0) * (100 - discountPercent) / 100);
    return (
      <button
        type="button"
        disabled={Boolean(settlingOrder)}
        className={`card relative h-28 cursor-pointer overflow-hidden border text-left transition-colors hover:border-primary disabled:cursor-default disabled:opacity-60 ${imageUrl ? "border-base-300 text-white shadow-sm" : "border-base-300 bg-base-100 hover:bg-base-200/50"}`}
        key={product.id}
        onClick={() => addToCart(product)}
      >
        {imageUrl ? (
          <div className="absolute top-0 left-0 h-full w-full">
            <ProgressiveImage className="h-full! w-full" src={imageUrl} alt="" />
            <span className="absolute top-0 left-0 h-full w-full z-10 bg-gradient-to-b from-black/20 to-black/85" />
          </div>
        ) : null}
        <div className={`card-body relative z-10 h-28 gap-1 p-2 px-3 ${imageUrl ? "justify-end" : ""}`}>
          <strong className="line-clamp-2 text-sm">{product.name}</strong>
          <span className={`truncate text-[11px] ${imageUrl ? "text-white/75" : "text-base-content/55"}`}>#{product.id} {product.barcode || "No barcode"}</span>
          <span className="text-sm font-semibold">
            {discountPercent > 0 ? (
              <><span>{formatRs(discountedPrice)}</span> <span className={`text-xs font-normal line-through ${imageUrl ? "text-white/55" : "text-base-content/45"}`}>{formatRs(product.sale_price)}</span></>
            ) : formatRs(product.sale_price)}
          </span>
          {discountPercent > 0 ? <span className="badge badge-secondary badge-sm">{discountPercent.toFixed(2)}% off</span> : null}
          {Number(product.component_count || 0) > 0
            ? <span className={`badge badge-xs max-w-full truncate ${imageUrl ? "border-white/40 bg-black/25 text-white" : "badge-outline"}`}>Recipe item</span>
            : <span className={`badge badge-xs max-w-full truncate ${imageUrl ? "border-white/40 bg-black/25 text-white" : "badge-outline"}`}>F {product.front_stock} / W {product.warehouse_stock} {product.unit}</span>}
        </div>
      </button>
    );
  }

  const saleTypeOptions = [
    { value: "retail", label: "Retail", shortcut: "Shift + F2", Icon: IconShoppingBag },
    { value: "wholesale", label: "Wholesale", shortcut: "Shift + F4", Icon: IconBuildingWarehouse }
  ];
  const orderTypeOptions = [
    { value: "takeaway", label: "Takeaway", shortcut: "Shift + F7", Icon: IconPaperBag },
    { value: "dine_in", label: "Dine-in", shortcut: "Shift + F8", Icon: IconToolsKitchen2 },
    { value: "delivery", label: "Delivery", shortcut: "Shift + F9", Icon: IconTruckDelivery }
  ];
  const paymentMethodOptions = [
    { value: "cash", label: "Cash", shortcut: "Shift + 3", Icon: IconCash },
    { value: "card", label: "Card", shortcut: "Shift + 4", Icon: IconCreditCardPay },
    { value: "customer_account", label: "Account", shortcut: "Shift + 5", Icon: IconUserDollar }
  ];
  const catalogTabOptions = [
    { value: "products", label: "Products", shortcut: "Shift + F10" },
    ...(dealsEnabled ? [{ value: "deals", label: "Deals", shortcut: "Shift + F11" }] : []),
    { value: "all", label: "All Items", shortcut: "Shift + F12" }
  ];
  const shortcutKey = (shortcut) => String(shortcut || "").replace(/^Shift \+ /, "");
  const controlTooltip = (label, shortcut, placement = "top", showLabel = true) => (
    <span className={`pointer-events-none absolute left-1/2 z-20 hidden -translate-x-1/2 whitespace-nowrap rounded-box bg-neutral px-2 py-1 text-xs font-medium text-neutral-content shadow-lg group-hover:flex ${placement === "bottom" ? "top-full mt-2" : "bottom-full mb-2"}`}>
      {showLabel ? <span>{label}</span> : null}
      <span className={`${showLabel ? "ml-4" : ""} flex items-center gap-1 text-neutral-content/60`}>
        <IconArrowBigUp size={12} stroke={1.8} />
        <IconPlus size={9} stroke={2} />
        <span className="font-mono">{shortcutKey(shortcut)}</span>
      </span>
    </span>
  );

  return (
    <div className="grid gap-3 lg:h-[calc(100vh-7.25rem)] lg:min-h-[560px] lg:grid-rows-[auto_minmax(0,1fr)] lg:overflow-hidden">
      {/* <section className="flex flex-col gap-2 rounded-box border border-base-300 bg-base-100 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="badge badge-outline badge-sm mb-1"><IconReceipt size={13} stroke={1.8} />Checkout workspace</div>
          <h1 className="text-xl font-semibold tracking-tight">Point of sale</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs text-base-content/60">
          <span className="badge badge-outline badge-sm">{cart.length} cart items</span>
          {receipt ? <button className="btn btn-outline btn-xs" onClick={() => setShowReceipt(true)}>View receipt</button> : null}
        </div>
      </section> */}
      <div></div>

      <div className="grid min-h-0 min-w-0 items-stretch gap-3 xl:grid-cols-[minmax(220px,.8fr)_minmax(0,1.45fr)_minmax(240px,.75fr)] xl:grid-rows-[minmax(0,1fr)_auto] 2xl:grid-cols-[minmax(300px,1fr)_minmax(0,1.75fr)_minmax(300px,.85fr)]">
        <section className="card min-h-0 min-w-0 border border-base-300 bg-base-100 xl:row-span-2">
          <div className="card-body min-h-0 p-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="card-title text-base">{catalogTab === "deals" ? <IconRosetteDiscount size={18} stroke={1.8} /> : <IconPackage size={18} stroke={1.8} />}{catalogTab === "deals" ? "Deals" : catalogTab === "all" ? "All Items" : "Products"}</h2>
            {catalogTab === "products" ? (
              <label className="label cursor-pointer gap-1 rounded-box border border-base-300 px-2 py-1">
                <input className="checkbox checkbox-primary checkbox-xs" type="checkbox" checked={includeWarehouse} onChange={(event) => setIncludeWarehouse(event.target.checked)} />
                <span className="label-text text-xs">Warehouse</span>
              </label>
            ) : null}
          </div>
          <div className="join w-full">
            {catalogTabOptions.map(({ value, label, shortcut }) => (
              <label key={value} className={`group relative btn btn-sm join-item flex-1 ${catalogTab === value ? "btn-active" : ""}`}>
                <input className="hidden" type="radio" name="catalog_tab" aria-label={`${label} (${shortcut})`} checked={catalogTab === value} onChange={() => setCatalogTab(value)} />
                {label}
                {controlTooltip(label, shortcut, "bottom", false)}
              </label>
            ))}
          </div>
          <div className="tooltip tooltip-left relative w-full" data-tip="Shortcut: Shift + 1">
            <input ref={searchInputRef} className="input input-bordered input-sm w-full bg-base-100 pr-24" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search product, deal, barcode, or serial" autoFocus />
            {!search ? (
              <span className="pointer-events-none absolute top-1/2 right-3 flex -translate-y-1/2 items-center gap-1 text-base-content/35">
                <IconArrowBigUp size={13} stroke={1.8} />
                <IconPlus size={10} stroke={2} />
                <span className="font-mono text-xs font-semibold">1</span>
              </span>
            ) : null}
          </div>
          <div className="grid min-h-0 flex-1 grid-cols-[repeat(auto-fill,minmax(112px,1fr))] content-start gap-2 overflow-y-auto pr-1 2xl:grid-cols-[repeat(auto-fill,minmax(132px,1fr))]">
            {catalogTab === "products" ? (
              numericProductSearch
                ? (
                  <>
                    {productSearchGroups.exact.map(productCard)}
                    {productSearchGroups.exact.length && productSearchGroups.similar.length ? (
                      <div className="col-span-full grid grid-cols-[1fr_auto_1fr] items-center gap-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-base-content/45">
                        <hr className="border-base-300" />
                        <span>Similar</span>
                        <hr className="border-base-300" />
                      </div>
                    ) : null}
                    {productSearchGroups.similar.map(productCard)}
                  </>
                )
                : products.map(productCard)) : catalogTab === "all" ? (
                  groupedAllItems ? Object.entries(groupedAllItems).map(([category, rows]) => (
                    <Fragment key={category}>
                      <div className="col-span-full mt-1 text-[11px] font-semibold uppercase tracking-wide text-base-content/45">{category}</div>
                      {rows.map(productCard)}
                    </Fragment>
                  )) : products.map(productCard)
                ) : deals.map((deal) => (
              <button type="button" className="card cursor-pointer border border-base-300 bg-base-100 text-left transition-colors hover:border-secondary hover:bg-base-200/50" key={deal.id} onClick={() => addDealToCart(deal)}>
                <div className="card-body gap-1 p-2">
                <strong className="line-clamp-2 text-sm">{deal.name}</strong>
                <span className="truncate text-[11px] text-base-content/55">#{deal.serialNumber || deal.serial_number}</span>
                <span className="text-xs text-base-content/55">{deal.products?.map((item) => `${item.quantity}x ${item.name}`).join(", ")}</span>
                <span className="text-sm font-semibold">{formatRs(deal.salePrice || deal.sale_price)}</span>
                {deal.originalPrice ? <span className="text-xs line-through text-base-content/45">{formatRs(deal.originalPrice)}</span> : null}
                {deal.discountPercent ? <span className="badge badge-secondary badge-sm">{deal.discountPercent}% off</span> : null}
                </div>
              </button>
            ))}
            {!(catalogTab === "deals" ? deals.length : products.length) ? (
              <div className="col-span-full rounded-box border border-dashed border-base-300 bg-base-200/60 p-6 text-center text-sm text-base-content/55">
                No matching products.
              </div>
            ) : null}
          </div>
          </div>
        </section>
        <section className="card min-h-0 min-w-0 border border-base-300 bg-base-100">
          <div className="card-body min-h-0 p-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="card-title text-base"><IconShoppingCart size={18} stroke={1.8} />Cart</h2>
            <div className="join">
              <button className="group relative btn btn-neutral btn-sm join-item" type="button" disabled={Boolean(settlingOrder)} onClick={clearCart}>
                Clear
                {controlTooltip("Clear", "Shift + 6", "bottom", false)}
              </button>
              <button className="group relative btn btn-secondary btn-sm join-item" type="button" disabled={Boolean(settlingOrder)} onClick={incrementEveryCartItem}>
                +1 each
                {controlTooltip("+1 each", "Shift + 7", "bottom", false)}
              </button>
              <button className="group relative btn btn-accent btn-sm join-item text-white hover:text-white" type="button" disabled={Boolean(settlingOrder)} onClick={incrementLastCartItem}>
                +1 last
                {controlTooltip("+1 last item", "Shift + 8", "bottom", false)}
              </button>
            </div>
          </div>
          {!cart.length ? (
            <div className="grid min-h-0 flex-1 place-items-center rounded-box border border-dashed border-base-300 bg-base-200/60 p-6 text-center">
              <div>
              <div className="text-base font-semibold">Cart is empty</div>
              <p className="mt-1 text-sm text-base-content/55">Choose a product or deal from the left to start a sale.</p>
              </div>
            </div>
          ) : (
            <div className="min-h-0 flex-1 overflow-auto rounded-box border border-base-300"><table className="table table-zebra table-sm min-w-[620px] 2xl:min-w-full">
              <thead><tr>{["Product", "Qty", "Price", "Disc.", "Total", ""].map((head) => <th className="bg-base-200/80" key={head}>{head}</th>)}</tr></thead>
              <tbody>
                {cart.map((item, index) => (
                  <Fragment key={`${item.type || "product"}-${item.deal_id || item.product_id}-${index}`}>
                    <tr className="hover">
                      <td className="min-w-32 max-w-44">
                        <div className="line-clamp-2 font-bold">{item.name}</div>
                        {item.type === "deal" ? <div className="text-xs text-base-content/55">{item.breakdown?.map((part) => `${part.quantity}x ${part.name}`).join(", ")}</div> : null}
                        {item.type !== "deal" && Number(item.unit_multiplier || 1) !== 1 ? <div className="text-xs text-base-content/55">1 {item.sale_unit || "sale unit"} deducts {item.unit_multiplier} base units</div> : null}
                      </td>
                      <td>
                        <div className="join">
                          <button className="btn btn-outline btn-xs join-item px-2" type="button" disabled={Boolean(settlingOrder)} title="Decrease quantity" onClick={() => updateCartQuantity(index, item.quantity - 1)}><IconMinus size={13} stroke={2} /></button>
                          <div className="grid h-6 min-w-9 place-items-center border-y border-base-300 px-2 text-sm font-semibold">{item.quantity}</div>
                          <button className="btn btn-outline btn-xs join-item px-2" type="button" disabled={Boolean(settlingOrder)} title="Increase quantity" onClick={() => updateCartQuantity(index, item.quantity + 1)}><IconPlus size={13} stroke={2} /></button>
                        </div>
                      </td>
                      <td><input className="input input-bordered input-sm w-24" type="text" disabled={Boolean(settlingOrder)} inputMode="decimal" value={formatMinorAmount(item.price)} onChange={(event) => setCart(cart.map((row, idx) => {
                        if (idx !== index) return row;
                        const price = cents(event.target.value);
                        const source = row.type === "deal" ? null : productRows.find((p) => p.id === row.product_id);
                        const unitDiscount = Math.round(price * Number(source?.discount_percent || 0) / 100);
                        return { ...row, price, discount: unitDiscount * row.quantity };
                      }))} /></td>
                      <td><input className="input input-bordered input-sm w-20" type="text" disabled={Boolean(settlingOrder)} inputMode="decimal" value={formatMinorAmount(item.discount)} onChange={(event) => setCart(cart.map((row, idx) => idx === index ? { ...row, discount: cents(event.target.value) } : row))} /></td>
                      <td className="font-semibold">{formatRs(item.price * item.quantity - item.discount)}</td>
                      <td>
                        <div className="flex justify-end gap-1">
                          <button className={`btn btn-xs px-2 ${openNoteProductId === `${item.type || "product"}-${item.deal_id || item.product_id}` || item.note ? "btn-secondary" : "btn-outline"}`} type="button" title="Item note" onClick={() => setOpenNoteProductId(openNoteProductId === `${item.type || "product"}-${item.deal_id || item.product_id}` ? null : `${item.type || "product"}-${item.deal_id || item.product_id}`)}><IconNote size={14} stroke={1.8} /></button>
                          <button className="btn btn-error btn-xs px-2" type="button" disabled={Boolean(settlingOrder)} title="Remove item" onClick={() => { setCart(cart.filter((_, idx) => idx !== index)); }}><IconTrash size={14} stroke={1.8} /></button>
                        </div>
                      </td>
                    </tr>
                    {openNoteProductId === `${item.type || "product"}-${item.deal_id || item.product_id}` ? (
                      <tr>
                        <td colSpan={6} className="bg-base-100">
                          <textarea className="textarea textarea-bordered textarea-sm min-h-14 w-full" value={item.note || ""} disabled={Boolean(settlingOrder)} onChange={(event) => setCart(cart.map((row, idx) => idx === index ? { ...row, note: event.target.value } : row))} placeholder="Item note (e.g. no onions)" />
                        </td>
                      </tr>
                    ) : null}
                  </Fragment>
                ))}
              </tbody>
            </table></div>
          )}
          </div>
        </section>
        <section className="card min-h-0 min-w-0 border border-base-300 bg-base-100">
          <div className="card-body min-h-0 overflow-y-auto p-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="card-title text-base"><IconCreditCard size={18} stroke={1.8} />Payment</h2>
            <button className="btn btn-outline btn-xs" onClick={() => setShowCalculator(true)}><IconCalculator size={14} stroke={1.8} />Calculator</button>
          </div>
          <div className="grid gap-2">
            <div>
              <div className="label-text mb-1">Sale type</div>
              <div className="join w-full">
                {saleTypeOptions.map(({ value, label, shortcut, Icon }) => (
              <label key={value} className={`group relative btn btn-sm join-item flex-1 ${saleType === value ? "btn-primary" : "btn-outline"}`}>
                    <input className="hidden" type="radio" name="sale_type" aria-label={`${label} (${shortcut})`} checked={saleType === value} disabled={Boolean(settlingOrder)} onChange={() => reprice(value)} />
                    <Icon size={17} stroke={1.8} />
                    {controlTooltip(label, shortcut)}
                  </label>
                ))}
              </div>
            </div>
            <div>
              <div className="label-text mb-1">Order type</div>
              <div className="join w-full">
                {orderTypeOptions.map(({ value, label, shortcut, Icon }) => {
                  const disabled = Boolean(editingOrder) && value !== "dine_in" || Boolean(settlingOrder);
                  return (
                    <label key={value} className={`group relative btn btn-sm join-item flex-1 ${orderType === value ? "btn-primary" : "btn-outline"} ${disabled ? "btn-disabled" : ""}`}>
                      <input className="hidden" type="radio" name="order_type" aria-label={`${label} (${shortcut})`} checked={orderType === value} disabled={disabled} onChange={() => changeOrderType(value)} />
                      <Icon size={17} stroke={1.8} />
                      {controlTooltip(label, shortcut)}
                    </label>
                  );
                })}
              </div>
            </div>
            {orderType === "dine_in" ? (
              <div className="grid gap-2">
                <div className="join w-full">
                  <input className="btn btn-sm join-item flex-1" type="radio" name="dine_in_mode" aria-label="Table" checked={dineInMode === "table"} disabled={Boolean(settlingOrder)} onChange={() => setDineInMode("table")} />
                  <input className="btn btn-sm join-item flex-1" type="radio" name="dine_in_mode" aria-label="No table" checked={dineInMode === "no_table"} disabled={Boolean(settlingOrder)} onChange={() => { setDineInMode("no_table"); setTableId(""); }} />
                </div>
                {dineInMode === "table" ? (
                  <div className="grid grid-cols-2 gap-1">
                    {(data.tables || []).filter((table) => Number(table.is_active) !== 0).map((table) => {
                      const isCurrentEditTable = Boolean(editingOrder) && String(table.open_sale_id) === String(editingOrder.id);
                      const disabled = (Boolean(table.open_sale_id) && !isCurrentEditTable) || table.status !== "available";
                      return (
                        <button type="button" key={table.id} disabled={disabled || Boolean(settlingOrder)} onClick={() => setTableId(String(table.id))} className={`rounded-box border px-2 py-2 text-left text-sm ${String(table.id) === String(tableId) ? "border-primary bg-primary text-primary-content" : disabled ? "border-warning/50 bg-warning/10 text-base-content/60" : "border-success/50 bg-success/10"}`}>
                          <span className="block font-semibold">{table.name}</span>
                          <span className="text-xs">{isCurrentEditTable ? "Current order" : disabled ? "Unavailable" : "Free"}</span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <label className="form-control w-full"><span className="label-text">Dine-in label</span><input className="input input-bordered input-sm w-full" value={orderLabel} onChange={(event) => setOrderLabel(event.target.value)} placeholder="Car 2, Outside, Standing" /></label>
                )}
              </div>
            ) : null}
            {sellableLocations.length ? <label className="form-control w-full"><span className="label-text">Stock source</span><select className="select select-bordered select-sm w-full" value={selectedStockLocationId} onChange={(event) => setStockLocationId(event.target.value)}>{sellableLocations.map((location) => <option key={location.id} value={location.id}>{location.name}</option>)}</select></label> : null}
            <div className="grid grid-cols-[1fr_auto] items-end gap-2"><label className="form-control w-full"><span className="label-text">Customer</span><select className="select select-bordered select-sm w-full" value={customerId} disabled={Boolean(settlingOrder)} onChange={(event) => setCustomerId(event.target.value)}><option value="">Walk-in</option>{customerRows.map((c) => <option key={c.id} value={c.id}>{c.name} ({formatRs(c.balance)})</option>)}</select></label>{allowEdit && !settlingOrder ? <button className="btn btn-outline btn-sm" type="button" onClick={() => setShowCustomerModal(true)}>New</button> : null}</div>
            <label className="form-control w-full"><span className="label-text">Bill discount</span><input className="input input-bordered input-sm w-full" type="text" inputMode="decimal" value={billDiscount} disabled={Boolean(settlingOrder)} onChange={(event) => setBillDiscount(event.target.value)} onBlur={() => setBillDiscount(formatMinorAmount(cents(billDiscount)))} /></label>
            <label className="form-control w-full"><span className="label-text">Bill note</span><textarea className="textarea textarea-bordered textarea-sm min-h-16 w-full" value={billNote} disabled={Boolean(settlingOrder)} onChange={(event) => setBillNote(event.target.value)} placeholder="Printed on receipt" /></label>
            {settlingOrder ? <div className="rounded-box border border-primary/40 bg-primary/10 p-2 text-sm font-medium">Bill {settlingOrder.invoice_no} loaded for payment. Change received above the total will be recorded on the receipt.</div> : editingOrder ? <div className="rounded-box border border-secondary/40 bg-secondary/10 p-2 text-sm font-medium">Editing {editingOrder.invoice_no}. Update the active order when you finish.</div> : orderType === "dine_in" ? <div className="rounded-box border border-base-300 bg-base-200/60 p-2 text-sm font-medium">Dine-in orders are saved as active unpaid orders.</div> : null}
            {orderType === "dine_in" && !settlingOrder ? null : <div>
              <div className="label-text mb-1">Payment method</div>
              <div className="grid grid-cols-3 gap-1">
                {paymentMethodOptions.map(({ value, label, shortcut, Icon }) => (
                  <label className={`group relative btn btn-sm ${paymentMethod === value ? "btn-primary" : "btn-outline"} ${payLater ? "btn-disabled" : ""}`} key={value}>
                    <input className="hidden" type="radio" name="payment_method" aria-label={`${label} (${shortcut})`} checked={paymentMethod === value} disabled={payLater} onChange={() => setPaymentMethod(value)} />
                    <Icon size={17} stroke={1.8} />
                    {controlTooltip(label, shortcut)}
                  </label>
                ))}
              </div>
            </div>}
            {orderType !== "dine_in" || settlingOrder ? (
              <label className="form-control w-full">
                <span className="label-text">Amount received</span>
                <span className="tooltip tooltip-left relative w-full" data-tip="Shortcut: Shift + 2">
                  <input ref={amountInputRef} className={`input input-bordered input-sm w-full pr-20 ${cashPaymentShort ? "input-error" : ""}`} type="text" inputMode="numeric" pattern="[0-9]*" value={amountReceivedValue} onChange={(event) => setAmountReceived(integerAmountInput(event.target.value))} onBlur={() => setAmountReceived(integerAmountDisplay(amountReceived || defaultReceivedAmount))} />
                  <span className="pointer-events-none absolute top-1/2 right-3 flex -translate-y-1/2 items-center gap-1 text-base-content/35">
                    <IconArrowBigUp size={13} stroke={1.8} />
                    <IconPlus size={10} stroke={2} />
                    <span className="font-mono text-xs font-semibold">2</span>
                  </span>
                </span>
                {cashPaymentShort ? <span className="mt-1 text-xs text-error">Amount received is less than the total.</span> : null}
              </label>
            ) : null}
            {activeDineInOrders.length ? (
              <div className="rounded-box border border-base-300 bg-base-200/50 p-2">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold">Active dine-ins</span>
                  <select className="select select-bordered select-xs w-24" value={settleMethod} onChange={(event) => setSettleMethod(event.target.value)}><option value="cash">Cash</option><option value="card">Card</option><option value="customer_account">Account</option></select>
                </div>
                <div className="grid gap-1">
                  {activeDineInOrders.map((order) => (
                    <div className="flex items-center justify-between gap-2 rounded-box bg-base-100 px-2 py-1 text-sm" key={order.id}>
                      <div className="min-w-0"><strong>{order.table_name || order.order_label}</strong><span className="ml-2 text-base-content/55">{order.invoice_no}</span>{Number(order.guest_left) ? <span className="ml-2 badge badge-success badge-xs">Table available</span> : null}{order.items?.length ? <div className="mt-1 max-w-72 truncate text-[11px] text-base-content/55" title={order.items.map((item) => `${item.quantity} × ${item.product_name}`).join(", ")}>{order.items.map((item) => `${item.quantity} × ${item.product_name}`).join(", ")}</div> : null}</div>
                      <div className="flex gap-1">
                        <LoadingButton className="btn btn-outline btn-xs" loading={isActionPending?.(`pos:receipt:${order.id}`)} loadingText="Loading" onClick={() => loadReceipt(order)}>Receipt</LoadingButton>
                        {allowEdit ? <LoadingButton className="btn btn-secondary btn-xs" loading={isActionPending?.(`pos:edit-load:${order.id}`)} loadingText="Loading" onClick={() => editActiveOrder(order)}><IconPencilPlus size={13} stroke={1.8} />Edit</LoadingButton> : null}
                        {allowEdit ? <LoadingButton className="btn btn-primary btn-xs" loading={isActionPending?.(`pos:edit-load:${order.id}`)} loadingText="Loading" onClick={() => settleOrder(order)}>Load bill : {formatRs(order.balance_amount || order.grand_total)}</LoadingButton> : null}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
          </div>
        </section>

        <footer className="rounded-box border border-base-300 bg-base-100 p-3 xl:col-span-2 xl:col-start-2">
          <div className="grid gap-3 lg:grid-cols-[1fr_auto] lg:items-center">
            <div className="grid gap-x-5 gap-y-1 text-sm sm:grid-cols-3">
              <div><span className="text-base-content/55">Subtotal</span><strong className="ml-2">{formatRs(subtotal)}</strong></div>
              <div><span className="text-base-content/55">Total disc.</span><strong className="ml-2">{formatRs(itemDiscount + billDiscountCents)}</strong></div>
              {orderType !== "dine_in" || settlingOrder ? <div><span className="text-base-content/55">{paymentMethod === "cash" ? "Change" : "Remaining"}</span><strong className="ml-2">{formatRs(paymentMethod === "cash" ? Math.max(0, received - checkoutGrand) : Math.max(0, checkoutGrand - received))}</strong></div> : null}
            </div>
            <div className="flex items-center justify-between gap-4 lg:justify-end">
              <div className="text-right">
                <div className="text-xs uppercase tracking-wide text-base-content/50">Total</div>
                <div className="text-2xl font-semibold">{formatRs(checkoutGrand)}</div>
              </div>
              {editingOrder ? <button className="btn btn-ghost min-w-24" type="button" onClick={cancelEdit}>Cancel</button> : null}
              {allowEdit ? (
                <span className="group relative">
                  <LoadingButton className="btn btn-primary min-w-36" disabled={!cart.length || cashPaymentShort || (!settlingOrder && orderType === "dine_in" && dineInMode === "table" && !tableId) || (!settlingOrder && orderType === "dine_in" && dineInMode === "no_table" && !orderLabel.trim())} loading={isActionPending?.("pos:save-sale")} loadingText={settlingOrder ? "Settling" : editingOrder ? "Updating" : orderType === "dine_in" ? "Saving" : "Saving"} onClick={saveCurrentSale}><IconReceipt size={16} stroke={1.8} />{settlingOrder ? "Settle & print" : editingOrder ? "Update active order" : orderType === "dine_in" ? "Save active order" : "Save & print"}</LoadingButton>
                  {controlTooltip(settlingOrder ? "Settle & print" : editingOrder ? "Update active order" : orderType === "dine_in" ? "Save active order" : "Save & print", "Shift + 0")}
                </span>
              ) : null}
            </div>
          </div>
        </footer>
      </div>

      <ReceiptPrintModal open={showReceipt && Boolean(receipt)} receipt={receipt} onClose={() => setShowReceipt(false)} flash={flash} />

      <Modal open={showCustomerModal} title="Save customer" onClose={() => setShowCustomerModal(false)} size="max-w-md">
        <div className="grid gap-2">
          <label className="form-control w-full"><span className="label-text">Name</span><input className="input input-bordered input-sm w-full" value={customerForm.name} onChange={(event) => setCustomerForm({ ...customerForm, name: event.target.value })} placeholder="Customer name" autoFocus /></label>
          <label className="form-control w-full"><span className="label-text">Phone</span><input className="input input-bordered input-sm w-full" value={customerForm.phone} onChange={(event) => setCustomerForm({ ...customerForm, phone: event.target.value })} placeholder="Phone number" /></label>
          <label className="form-control w-full"><span className="label-text">Address</span><textarea className="textarea textarea-bordered textarea-sm min-h-20 w-full" value={customerForm.address} onChange={(event) => setCustomerForm({ ...customerForm, address: event.target.value })} placeholder="Delivery address" /></label>
          <div className="flex justify-end gap-2"><button className="btn btn-ghost btn-sm" type="button" onClick={() => setShowCustomerModal(false)}>Cancel</button><LoadingButton className="btn btn-primary btn-sm" disabled={!customerForm.name.trim()} loading={isActionPending?.("pos:save-customer")} loadingText="Saving" onClick={saveCustomer}>Save customer</LoadingButton></div>
        </div>
      </Modal>

      <Modal open={showCalculator} title="Calculator" onClose={() => setShowCalculator(false)} size="max-w-md">
        <div className="grid gap-2">
          <input className="input input-bordered input-sm w-full" value={calcExpression} onChange={(event) => setCalcExpression(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") calculateExpression(); }} placeholder="Example: (450 + 125) * 2 - 10%" />
          <div className="alert min-h-8 py-1 text-sm font-semibold">{calcResult || "Ready"}</div>
          <div className="grid grid-cols-4 gap-1">
            {["7","8","9","/","4","5","6","*","1","2","3","-","0",".","%","+","(",")","C","="].map((key) => (
              <button key={key} className={`btn btn-sm ${key === "C" ? "btn-error" : key === "=" ? "btn-primary" : "btn-neutral"}`} onClick={() => key === "C" ? (setCalcExpression(""), setCalcResult("")) : key === "=" ? calculateExpression() : setCalcExpression(`${calcExpression}${key}`)}>{key}</button>
            ))}
          </div>
        </div>
      </Modal>
    </div>
  );
}
