import { useEffect, useMemo, useState } from "react";
import { IconAlertTriangle, IconCheck, IconMinus, IconWorld, IconShoppingBag, IconBolt, IconChefHat, IconRestore, IconPhoto, IconX } from "@tabler/icons-react";
import { Table } from "../components/Table";
import { Modal } from "../components/Modal";
import { LoadingButton } from "../components/LoadingButton";
import { ProgressiveImage } from "../components/ProgressiveImage";
import { cents } from "../lib/money";
import { api, productImageSrc, uploadProductImage } from "../lib/api";
import { canDelete, canEdit } from "../lib/permissions";

const MAX_IMAGE_DIMENSION = 720;
const MAX_IMAGE_BYTES = 400 * 1024;
const ACCEPTED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

function canvasToBlob(canvas, type, quality) {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

async function processProductImage(file) {
  if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) throw new Error("Choose a JPG, PNG, or WebP image.");
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_IMAGE_DIMENSION / bitmap.width, MAX_IMAGE_DIMENSION / bitmap.height);
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Unable to process this image.");
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close?.();

  for (const quality of [0.86, 0.78, 0.7, 0.62, 0.54, 0.46, 0.38]) {
    const blob = await canvasToBlob(canvas, "image/webp", quality);
    if (blob?.type === "image/webp" && blob.size <= MAX_IMAGE_BYTES) return blob;
  }

  const png = await canvasToBlob(canvas, "image/png");
  if (png?.type === "image/png" && png.size <= MAX_IMAGE_BYTES) return png;
  throw new Error("Image is still larger than 400KB after processing.");
}

export function Products({ data, request, flash, setData, formatRs, isActionPending, withAction, user }) {
  const emptyProduct = { unit: "pcs", branch_id: "", current_stock: 0, minimum_stock: 0, discount_percent: 0, quick_add: true, location_id: "", show_on_website: false, online_available: true, online_sort_order: 0, has_discount: false, stock_mode: "stock", components: [] };
  const [product, setProduct] = useState(emptyProduct);
  const [branches, setBranches] = useState([]);
  const [categoryForm, setCategoryForm] = useState({ name: "", parent_category_id: "" });
  const [productQuery, setProductQuery] = useState("");
  const [tab, setTab] = useState("products");
  const [modal, setModal] = useState(null);
  const [imageDraft, setImageDraft] = useState({ blob: null, previewUrl: "" });
  const [pendingPermanentDelete, setPendingPermanentDelete] = useState(null);
  const [pendingPermanentCategoryDelete, setPendingPermanentCategoryDelete] = useState(null);
  const [showDeletedProducts, setShowDeletedProducts] = useState(false);
  const [showDeletedCategories, setShowDeletedCategories] = useState(false);
  const [importCsv, setImportCsv] = useState("");
  const [importPreview, setImportPreview] = useState(null);
  useEffect(() => {
    api("/api/branches", { method: "GET" }).then((result) => setBranches(result.branches || [])).catch((err) => flash(err.message, true));
  }, []);
  const productRows = data.products || [];
  const parentCategories = (data.categories || []).filter((row) => !row.parent_category_id);
  const activeParentCategories = parentCategories.filter((row) => Number(row.is_active) !== 0);
  const childCategoriesFor = (categoryId, { includeDeleted = false } = {}) => (data.categories || [])
    .filter((row) => String(row.parent_category_id || "") === String(categoryId || "") && (includeDeleted || Number(row.is_active) !== 0));
  const productCategory = product.category_id || "";
  const availableSubCategories = productCategory ? childCategoriesFor(productCategory, { includeDeleted: true }) : [];
  const visibleProducts = productRows
    .filter((row) => showDeletedProducts || Number(row.is_active) !== 0)
    .filter((row) => {
      const q = productQuery.trim().toLowerCase();
      if (!q) return true;
      return `${row.id} ${row.name || ""} ${row.barcode || ""} ${row.category_name || ""} ${row.sub_category_name || ""} ${row.category_search_text || ""}`.toLowerCase().includes(q);
    });
  const visibleCategories = (data.categories || []).filter((row) => showDeletedCategories || Number(row.is_active) !== 0);
  const allowEdit = canEdit(user, "products");
  const allowDelete = canDelete(user, "products");
  async function previewImport(file) {
    try { setImportCsv(await file.text()); setImportPreview(null); const result = await request("/api/imports/products/preview", { csv: await file.text() }, "POST", "products:import:preview"); setImportPreview(result); } catch (err) { flash(err.message, true); }
  }
  async function commitImport() {
    try { await request("/api/imports/products/commit", { import_key: importPreview.import_key, selected_rows: importPreview.rows.filter((row) => ["new", "update"].includes(row.status)).map((row) => row.row) }, "POST", "products:import:commit"); flash("Product import committed."); setImportPreview(null); setImportCsv(""); } catch (err) { flash(err.message, true); }
  }
  const categoryRows = useMemo(() => {
    const rows = [];
    const parents = visibleCategories.filter((row) => !row.parent_category_id);
    const childrenByParent = new Map();
    const orphans = [];
    visibleCategories.filter((row) => row.parent_category_id).forEach((row) => {
      if (visibleCategories.some((parent) => String(parent.id) === String(row.parent_category_id))) {
        childrenByParent.set(String(row.parent_category_id), [...(childrenByParent.get(String(row.parent_category_id)) || []), row]);
      } else {
        orphans.push(row);
      }
    });
    parents.forEach((parent) => {
      rows.push({ ...parent, category_level: "parent" });
      (childrenByParent.get(String(parent.id)) || []).forEach((child) => rows.push({ ...child, category_level: "child" }));
    });
    orphans.forEach((child) => rows.push({ ...child, category_level: "child" }));
    return rows;
  }, [visibleCategories]);
  const productColumns = [
    { key: "name", label: "Product", headerClassName: "min-w-56", cellClassName: "min-w-56" },
    { key: "category_name", label: "Category", headerClassName: "min-w-36", cellClassName: "min-w-36" },
    { key: "sale_price", label: "Price", cellClassName: "whitespace-nowrap" },
    { key: "discount_percent", label: "Disc %", cellClassName: "whitespace-nowrap" },
    { key: "discounted_sale_price", label: "Net", cellClassName: "whitespace-nowrap" },
    { key: "component_count", label: "Recipe", cellClassName: "text-center" },
    { key: "quick_add", label: "Quick", cellClassName: "text-center" },
    { key: "show_on_website", label: "Web", cellClassName: "text-center" },
    { key: "online_available", label: "Online", cellClassName: "text-center" },
    { key: "current_stock", label: "Stock", headerClassName: "min-w-36", cellClassName: "min-w-36" },
    { key: "purchase_price", label: "Cost", cellClassName: "whitespace-nowrap" },
    { key: "minimum_stock", label: "Min", cellClassName: "whitespace-nowrap" },
  ];
  const categoryColumns = [
    { key: "name", label: "Category", headerClassName: "min-w-56", cellClassName: "min-w-56" },
    { key: "parent_category_name", label: "Parent", headerClassName: "min-w-40", cellClassName: "min-w-40" },
    { key: "is_active", label: "Active", cellClassName: "text-center" },
  ];
  const productTableFilters = [
    {
      key: "category_id",
      label: "All categories",
      options: (data.categories || []).map((row) => ({
        value: row.id,
        label: row.parent_category_name ? `${row.parent_category_name} / ${row.name}` : row.name
      }))
    },
    {
      key: "location",
      label: "All locations",
      options: [
        { value: "front", label: "Front / Restaurant" },
        { value: "warehouse", label: "Warehouse" }
      ]
    }
  ];

  function booleanIcon(value, Icon = IconCheck) {
    return Number(value) !== 0
      ? <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-success/12 text-success"><Icon size={15} stroke={2} /></span>
      : <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-base-200 text-base-content/35"><IconMinus size={14} stroke={2} /></span>;
  }

  function newProduct() {
    const savedBranchId = typeof window !== "undefined" ? window.localStorage.getItem("pos_branch_id") : "";
    setProduct({ ...emptyProduct, branch_id: savedBranchId && savedBranchId !== "all" ? savedBranchId : String(branches[0]?.id || "") });
    setImageDraft({ blob: null, previewUrl: "" });
    setModal("product");
  }

  function discountedPriceForPercent(salePrice, discountPercent) {
    const price = Number(salePrice || 0);
    const percent = Math.min(100, Math.max(0, Number(discountPercent || 0)));
    return Math.max(0, price * (100 - percent) / 100);
  }

  function discountPercentForPrice(salePrice, discountedPrice) {
    const price = Number(salePrice || 0);
    const nextPrice = Number(discountedPrice || 0);
    if (!price || nextPrice >= price) return 0;
    return Math.round(((price - nextPrice) / price) * 10000) / 100;
  }

  function setDiscountPercent(discountPercent) {
    const percent = Math.min(100, Math.max(0, Number(discountPercent || 0)));
    setProduct({
      ...product,
      discount_percent: String(percent),
      discounted_price: discountedPriceForPercent(product.sale_price, percent).toFixed(2)
    });
  }

  function setDiscountedPrice(discountedPrice) {
    const price = Math.max(0, Number(discountedPrice || 0));
    setProduct({
      ...product,
      discounted_price: String(discountedPrice),
      discount_percent: String(discountPercentForPrice(product.sale_price, price))
    });
  }

  async function editProduct(id) {
    let selected = productRows.find((p) => p.id === Number(id));
    let components = (data.productComponents || [])
      .filter((component) => component.product_id === Number(id))
      .map((component) => ({ component_product_id: String(component.component_product_id), quantity: String(component.quantity) }));
    try {
      const branchId = selected?.branch_id || localStorage.getItem("pos_branch_id") || "";
      const branchQuery = branchId ? `?branch_id=${encodeURIComponent(branchId)}` : "";
      const details = await request(`/api/products/${id}${branchQuery}`, null, "GET", `products:details:${id}`);
      selected = details.product || selected;
      components = (details.components || details.productComponents || components)
        .map((component) => ({ component_product_id: String(component.component_product_id), quantity: String(component.quantity) }));
    } catch (err) {
      flash(err.message, true);
      if (!selected) return;
    }
    const discountPercent = Number(selected?.discount_percent || 0);
    const salePrice = selected ? selected.sale_price / 100 : 0;
    setProduct(selected ? {
      id: selected.id,
      branch_id: selected.branch_id || "",
      name: selected.name,
      barcode: selected.barcode || "",
      category_id: selected.category_id || "",
      sub_category_id: selected.sub_category_id || "",
      unit: selected.unit,
      sale_price: (selected.sale_price / 100).toFixed(2),
      wholesale_price: (selected.wholesale_price / 100).toFixed(2),
      purchase_price: (selected.purchase_price / 100).toFixed(2),
      discount_percent: String(discountPercent),
      has_discount: discountPercent > 0,
      discounted_price: discountedPriceForPercent(salePrice, discountPercent).toFixed(2),
      quick_add: Number(selected.quick_add) !== 0,
      current_stock: selected.physical_stock,
      purchase_unit: selected.purchase_unit || selected.unit,
      purchase_unit_size: selected.purchase_unit_size || 1,
      sale_unit: selected.sale_unit || selected.unit,
      sale_unit_size: selected.sale_unit_size || 1,
      minimum_stock: selected.minimum_stock,
      show_on_website: Number(selected.show_on_website || 0) !== 0,
      online_available: Number(selected.online_available || 0) !== 0,
      online_description: selected.online_description || "",
      online_image_url: selected.online_image_url || "",
      online_sort_order: selected.online_sort_order || 0,
      stock_mode: components.length ? "recipe" : "stock",
      components
    } : emptyProduct);
    setImageDraft({ blob: null, previewUrl: productImageSrc(selected?.online_image_url || "") });
    if (selected) setModal("product");
  }

  async function chooseProductImage(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const blob = await processProductImage(file);
      const previewUrl = URL.createObjectURL(blob);
      if (imageDraft.previewUrl?.startsWith("blob:")) URL.revokeObjectURL(imageDraft.previewUrl);
      setImageDraft({ blob, previewUrl });
      setProduct({ ...product, online_image_url: product.online_image_url || "" });
      flash("Image processed.");
    } catch (err) {
      flash(err.message, true);
    }
  }

  function removeProductImage() {
    if (imageDraft.previewUrl?.startsWith("blob:")) URL.revokeObjectURL(imageDraft.previewUrl);
    setImageDraft({ blob: null, previewUrl: "" });
    setProduct({ ...product, online_image_url: "" });
  }

  async function saveProduct(event) {
    event.preventDefault();
    const run = withAction || ((key, callback) => callback());
    try {
      await run("products:save", async () => {
      if (!product.branch_id) throw new Error("Select a branch for this product.");
      let onlineImageUrl = product.online_image_url || "";
      if (imageDraft.blob) {
        const uploaded = await uploadProductImage(imageDraft.blob, { branchId: product.branch_id });
        onlineImageUrl = uploaded.image_url;
      }
      const hasDiscount = Boolean(product.has_discount);
      const isRecipe = product.stock_mode === "recipe";
      const recipeComponents = (product.components || []).filter((component) => component.component_product_id);
      if (isRecipe && !recipeComponents.length) throw new Error("Add at least one recipe ingredient or switch stock source to own stock.");
      const next = await request("/api/products", {
        ...product,
        branch_id: Number(product.branch_id),
        sale_price: cents(product.sale_price),
        wholesale_price: cents(product.wholesale_price),
        purchase_price: cents(product.purchase_price),
        purchase_unit: product.purchase_unit || product.unit,
        purchase_unit_size: Number(product.purchase_unit_size || 1),
        sale_unit: product.sale_unit || product.unit,
        sale_unit_size: Number(product.sale_unit_size || 1),
        discount_percent: hasDiscount ? Number(product.discount_percent || 0) : 0,
        quick_add: Boolean(product.quick_add),
        current_stock: isRecipe ? 0 : Number(product.current_stock || 0),
        location_id: isRecipe ? "" : product.location_id,
        minimum_stock: isRecipe ? 0 : Number(product.minimum_stock || 0),
        show_on_website: Boolean(product.show_on_website),
        online_available: Boolean(product.online_available),
        online_description: product.online_description || "",
        online_image_url: onlineImageUrl,
        online_sort_order: Number(product.online_sort_order || 0),
        components: isRecipe ? recipeComponents.map((component) => ({
          component_product_id: Number(component.component_product_id),
          quantity: Number(component.quantity || 0)
        })) : [],
        is_active: 1
      });
      setData(next);
      if (imageDraft.previewUrl?.startsWith("blob:")) URL.revokeObjectURL(imageDraft.previewUrl);
      setImageDraft({ blob: null, previewUrl: productImageSrc(onlineImageUrl) });
      setModal(null);
      flash("Product saved.");
      });
    } catch (err) {
      flash(err.message, true);
    }
  }

  async function generateBarcode() {
    try {
      const result = await request("/api/products/next-barcode", null, "GET", "products:next-barcode");
      setProduct((current) => ({ ...current, barcode: result.barcode }));
      flash("Barcode generated.");
    } catch (err) {
      flash(err.message, true);
    }
  }

  async function removeDiscount(row) {
    try {
      const next = await request("/api/products", {
        id: row.id,
        name: row.name,
        barcode: row.barcode,
        category_id: row.category_id,
        branch_id: row.branch_id,
        sub_category_id: row.sub_category_id || "",
        unit: row.unit,
        sale_price: row.sale_price,
        wholesale_price: row.wholesale_price,
        purchase_price: row.purchase_price,
        discount_percent: 0,
        quick_add: Number(row.quick_add) !== 0,
        purchase_unit: row.purchase_unit || row.unit,
        purchase_unit_size: row.purchase_unit_size || 1,
        sale_unit: row.sale_unit || row.unit,
        sale_unit_size: row.sale_unit_size || 1,
        minimum_stock: row.minimum_stock,
        show_on_website: Number(row.show_on_website || 0) !== 0,
        online_available: Number(row.online_available || 0) !== 0,
        online_description: row.online_description || "",
        online_image_url: row.online_image_url || "",
        online_sort_order: row.online_sort_order || 0,
        components: (data.productComponents || [])
          .filter((component) => component.product_id === row.id)
          .map((component) => ({ component_product_id: component.component_product_id, quantity: component.quantity })),
        is_active: Boolean(row.is_active)
      }, "POST", `products:discount-remove:${row.id}`);
      setData(next);
      flash("Product discount removed.");
    } catch (err) {
      flash(err.message, true);
    }
  }

  async function deleteProduct(row) {
    try {
      const next = await request("/api/products/delete", { id: row.id }, "POST", `products:delete:${row.id}`);
      setData(next);
      flash("Product deleted.");
    } catch (err) {
      flash(err.message, true);
    }
  }

  async function restoreProduct(row) {
    try {
      const next = await request("/api/products/restore", { id: row.id }, "POST", `products:restore:${row.id}`);
      setData(next);
      flash("Product restored.");
    } catch (err) {
      flash(err.message, true);
    }
  }

  async function permanentlyDeleteProduct(row) {
    try {
      const next = await request("/api/products/permanent-delete", { id: row.id }, "POST", `products:permanent-delete:${row.id}`);
      setData(next);
      setPendingPermanentDelete(null);
      flash("Product permanently deleted.");
    } catch (err) {
      flash(err.message, true);
    }
  }

  async function deleteCategory(row) {
    try {
      const next = await request("/api/categories/delete", { id: row.id }, "POST", `categories:delete:${row.id}`);
      setData(next);
      flash("Category deleted.");
    } catch (err) {
      flash(err.message, true);
    }
  }

  async function restoreCategory(row) {
    try {
      const next = await request("/api/categories/restore", { id: row.id }, "POST", `categories:restore:${row.id}`);
      setData(next);
      flash("Category restored.");
    } catch (err) {
      flash(err.message, true);
    }
  }

  async function permanentlyDeleteCategory(row) {
    try {
      const next = await request("/api/categories/permanent-delete", { id: row.id }, "POST", `categories:permanent-delete:${row.id}`);
      setData(next);
      setPendingPermanentCategoryDelete(null);
      flash("Category permanently deleted.");
    } catch (err) {
      flash(err.message, true);
    }
  }

  async function saveCategory(event) {
    event.preventDefault();
    try {
      const next = await request("/api/categories", categoryForm, "POST", "categories:save");
      setData(next);
      setCategoryForm({ name: "", parent_category_id: "" });
      setModal(null);
      flash(categoryForm.parent_category_id ? "Sub-category added." : "Category added.");
    } catch (err) {
      flash(err.message, true);
    }
  }

  return (
    <div className="space-y-4">
      <div className="card border border-base-300 bg-base-100">
        <div className="card-body flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div role="tablist" className="tabs tabs-border">
            <button role="tab" className={`tab ${tab === "products" ? "tab-active" : ""}`} onClick={() => setTab("products")}>Products</button>
            <button role="tab" className={`tab ${tab === "categories" ? "tab-active" : ""}`} onClick={() => setTab("categories")}>Categories</button>
          </div>
          {allowEdit ? <div className="join">
            <button className="btn btn-primary btn-sm join-item" onClick={newProduct}>New product</button>
            <button className="btn btn-outline btn-sm join-item" onClick={() => { setCategoryForm({ name: "", parent_category_id: "" }); setModal("category"); }}>New category</button>
            <label className="btn btn-outline btn-sm join-item">Import CSV<input className="hidden" type="file" accept=".csv,text/csv" onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; if (file) previewImport(file); }} /></label>
          </div> : null}
        </div>
      </div>

      {tab === "products" ? (
      <div className="card border border-base-300 bg-base-100">
        <div className="card-body">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="card-title text-base">Product List</h2>
          <div className="flex flex-wrap items-center gap-2">
            <label className="label cursor-pointer gap-2 rounded-box border border-base-300 px-3 py-2">
              <input className="toggle toggle-sm" type="checkbox" checked={showDeletedProducts} onChange={(event) => setShowDeletedProducts(event.target.checked)} />
              <span className="label-text text-sm">Show deleted products</span>
            </label>
          </div>
        </div>
        <Table resource="products" queryParams={{ status: showDeletedProducts ? "" : "active" }} searchPlaceholder="Search products or categories" filterDefs={productTableFilters} columns={productColumns} currencySymbol={data.settings.currency_symbol} renderCell={(row, key, value) => {
          if (key === "name") {
            return (
              <div className="grid gap-1">
                <div className="font-medium leading-5 text-base-content">{row.name}</div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-base-content/55">
                  {row.barcode ? <span>#{row.barcode}</span> : null}
                  <span className="rounded-full bg-base-200 px-2 py-0.5 font-medium">{row.unit}</span>
                </div>
              </div>
            );
          }
          if (key === "category_name") return row.category_name ? (
            <div className="grid gap-0.5">
              <span>{row.category_name}</span>
              {row.sub_category_name ? <span className="text-xs text-base-content/55">{row.sub_category_name}</span> : null}
            </div>
          ) : <span className="text-base-content/35">-</span>;
          if (key === "quick_add") return booleanIcon(row.quick_add, IconBolt);
          if (key === "show_on_website") return booleanIcon(row.show_on_website, IconWorld);
          if (key === "online_available") return booleanIcon(row.online_available, IconShoppingBag);
          if (key === "component_count") {
            return Number(row.component_count || 0) > 0
              ? <span className="inline-flex items-center gap-1 rounded-full bg-warning/12 px-2 py-1 text-xs font-medium text-warning"><IconChefHat size={13} stroke={1.9} />{row.component_count}</span>
              : <span className="text-base-content/35">-</span>;
          }
          if (key === "current_stock") {
            return (
              <div className="grid gap-1">
                <div className="font-medium">{row.current_stock}</div>
                <div className="text-[11px] leading-4 text-base-content/55">
                  F {row.front_stock} / W {row.warehouse_stock} / D {row.dispatch_stock}
                </div>
              </div>
            );
          }
          if (key === "minimum_stock") {
            return <span className={`font-medium ${Number(row.current_stock) <= Number(row.minimum_stock || 0) ? "text-warning" : ""}`}>{row.minimum_stock}</span>;
          }
          return value;
        }} renderActions={(row) => (
          <div className="flex flex-wrap gap-1">
            {allowEdit ? <button className="btn btn-outline btn-xs" onClick={() => editProduct(row.id)}>Edit</button> : null}
            {allowEdit && Number(row.discount_percent || 0) > 0 ? <LoadingButton className="btn btn-warning btn-xs" loading={isActionPending?.(`products:discount-remove:${row.id}`)} loadingText="Saving" onClick={() => removeDiscount(row)}>Remove discount</LoadingButton> : null}
            {allowDelete && Number(row.is_active) !== 0 ? <LoadingButton className="btn btn-error btn-xs" loading={isActionPending?.(`products:delete:${row.id}`)} loadingText="Deleting" onClick={() => deleteProduct(row)}>Delete</LoadingButton> : null}
            {allowDelete && Number(row.is_active) === 0 ? <LoadingButton className="btn btn-outline btn-xs" loading={isActionPending?.(`products:restore:${row.id}`)} loadingText="Saving" onClick={() => restoreProduct(row)}><IconRestore size={14} stroke={1.8} />Undo</LoadingButton> : null}
            {allowDelete && Number(row.is_active) === 0 ? <button className="btn btn-error btn-xs" onClick={() => setPendingPermanentDelete(row)}>Delete permanently</button> : null}
          </div>
        )} />
        </div>
      </div>
      ) : (
      <div className="card border border-base-300 bg-base-100">
        <div className="card-body">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="card-title text-base">Categories</h2>
          <label className="label cursor-pointer gap-2 rounded-box border border-base-300 px-3 py-2">
            <input className="toggle toggle-sm" type="checkbox" checked={showDeletedCategories} onChange={(event) => setShowDeletedCategories(event.target.checked)} />
            <span className="label-text text-sm">Show deleted categories</span>
          </label>
        </div>
        <Table resource="categories" queryParams={{ status: showDeletedCategories ? "" : "active" }} searchPlaceholder="Search categories" columns={categoryColumns} renderCell={(row, key, value) => {
          if (key === "name") return (
            <div className={`${row.parent_category_id ? "pl-5" : ""}`}>
              <span className={row.parent_category_id ? "text-base-content/75" : "font-medium"}>{row.parent_category_id ? `-> ${row.name}` : row.name}</span>
            </div>
          );
          if (key === "parent_category_name") return row.parent_category_name || <span className="text-base-content/35">-</span>;
          if (key === "is_active") return booleanIcon(row.is_active);
          return value;
        }} renderActions={(row) => (
          <div className="flex flex-wrap gap-1">
            {allowDelete && Number(row.is_active) !== 0 ? <LoadingButton className="btn btn-error btn-xs" loading={isActionPending?.(`categories:delete:${row.id}`)} loadingText="Deleting" onClick={() => deleteCategory(row)}>Delete</LoadingButton> : null}
            {allowDelete && Number(row.is_active) === 0 ? <LoadingButton className="btn btn-outline btn-xs" loading={isActionPending?.(`categories:restore:${row.id}`)} loadingText="Saving" onClick={() => restoreCategory(row)}><IconRestore size={14} stroke={1.8} />Undo</LoadingButton> : null}
            {allowDelete && Number(row.is_active) === 0 ? <button className="btn btn-error btn-xs" onClick={() => setPendingPermanentCategoryDelete(row)}>Delete permanently</button> : null}
          </div>
        )} />
        </div>
      </div>
      )}

      <Modal open={modal === "product"} title={product.id ? "Edit product" : "New product"} onClose={() => setModal(null)}>
        <form className="grid gap-3" id="product-form" onSubmit={saveProduct}>
          <div className="grid gap-3 md:grid-cols-2">
          <label className="form-control w-full"><span className="label-text">Name</span><input className="input input-bordered w-full" required value={product.name || ""} onChange={(event) => setProduct({ ...product, name: event.target.value })} /></label>
          <label className="form-control w-full"><span className="label-text">Barcode</span><div className="join w-full"><input className="input input-bordered join-item w-full" value={product.barcode || ""} onChange={(event) => setProduct({ ...product, barcode: event.target.value })} /><LoadingButton className="btn btn-outline join-item" type="button" loading={isActionPending?.("products:next-barcode")} loadingText="Generating" onClick={generateBarcode}>Generate</LoadingButton></div></label>
          <label className="form-control w-full"><span className="label-text">Category</span><select className="select select-bordered w-full" value={product.category_id || ""} onChange={(event) => setProduct({ ...product, category_id: event.target.value, sub_category_id: "" })}><option value="">Uncategorized</option>{parentCategories.filter((c) => Number(c.is_active) !== 0 || String(c.id) === String(product.category_id)).map((c) => <option key={c.id} value={c.id}>{Number(c.is_active) === 0 ? `${c.name} (deleted)` : c.name}</option>)}{product.category_id && !parentCategories.some((c) => String(c.id) === String(product.category_id)) ? <option value={product.category_id}>Deleted Category</option> : null}</select></label>
          <label className="form-control w-full"><span className="label-text">Branch</span><select className="select select-bordered w-full" required value={product.branch_id || ""} onChange={(event) => setProduct({ ...product, branch_id: event.target.value })}><option value="">Select branch</option>{branches.filter((branch) => branch.is_active || String(branch.id) === String(product.branch_id)).map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}</select></label>
          <label className="form-control w-full"><span className="label-text">Sub-category</span><select className="select select-bordered w-full" disabled={!product.category_id} value={product.sub_category_id || ""} onChange={(event) => setProduct({ ...product, sub_category_id: event.target.value })}><option value="">No sub-category</option>{availableSubCategories.filter((c) => Number(c.is_active) !== 0 || String(c.id) === String(product.sub_category_id)).map((c) => <option key={c.id} value={c.id}>{Number(c.is_active) === 0 ? `${c.name} (deleted)` : c.name}</option>)}{product.sub_category_id && !availableSubCategories.some((c) => String(c.id) === String(product.sub_category_id)) ? <option value={product.sub_category_id}>Deleted Sub-category</option> : null}</select></label>
          <label className="form-control w-full"><span className="label-text">Unit</span><input className="input input-bordered w-full" value={product.unit || "pcs"} onChange={(event) => setProduct({ ...product, unit: event.target.value })} /></label>
          <label className="form-control w-full"><span className="label-text">Sale price</span><input className="input input-bordered w-full" type="number" step="0.01" required value={product.sale_price || ""} onChange={(event) => {
            const salePrice = event.target.value;
            setProduct({ ...product, sale_price: salePrice, discounted_price: discountedPriceForPercent(salePrice, product.discount_percent).toFixed(2) });
          }} /></label>
          <label className="form-control w-full"><span className="label-text">Wholesale price</span><input className="input input-bordered w-full" type="number" step="0.01" value={product.wholesale_price || ""} onChange={(event) => setProduct({ ...product, wholesale_price: event.target.value })} /></label>
          <label className="form-control w-full"><span className="label-text">Purchase price</span><input className="input input-bordered w-full" type="number" step="0.01" value={product.purchase_price || ""} onChange={(event) => setProduct({ ...product, purchase_price: event.target.value })} /></label>
          <label className="label cursor-pointer justify-start gap-3 rounded-box border border-base-300 px-3"><input className="checkbox checkbox-primary" type="checkbox" checked={Boolean(product.quick_add)} onChange={(event) => setProduct({ ...product, quick_add: event.target.checked })} /><span className="label-text">Quick Add</span></label>
          </div>
          <div className="rounded-box border border-base-300 bg-base-100 p-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="font-semibold">Discount</div>
                <div className="text-xs text-base-content/55">Keep this off for regular-price products.</div>
              </div>
              <label className="label cursor-pointer gap-2">
                <span className="label-text">Apply discount</span>
                <input className="toggle toggle-primary" type="checkbox" checked={Boolean(product.has_discount)} onChange={(event) => setProduct({ ...product, has_discount: event.target.checked, discount_percent: event.target.checked ? product.discount_percent : 0, discounted_price: discountedPriceForPercent(product.sale_price, event.target.checked ? product.discount_percent : 0).toFixed(2) })} />
              </label>
            </div>
            {product.has_discount ? (
              <div className="mt-3 grid gap-3 md:grid-cols-2">
                <label className="form-control w-full"><span className="label-text">Discount percent</span><input className="input input-bordered w-full" type="number" min="0" max="100" step="0.01" value={product.discount_percent || ""} onChange={(event) => setDiscountPercent(event.target.value)} /></label>
                <label className="form-control w-full"><span className="label-text">Price after discount</span><input className="input input-bordered w-full" type="number" min="0" step="0.01" value={product.discounted_price ?? discountedPriceForPercent(product.sale_price, product.discount_percent).toFixed(2)} onChange={(event) => setDiscountedPrice(event.target.value)} /></label>
              </div>
            ) : null}
          </div>
          <div className="rounded-box border border-base-300 bg-base-100 p-3">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="font-semibold">Stock source</div>
                <div className="text-xs text-base-content/55">Use direct stock for bought items; use recipe for prepared menu items.</div>
              </div>
              <div className="join">
                <button className={`btn btn-sm join-item ${product.stock_mode !== "recipe" ? "btn-primary" : "btn-outline"}`} type="button" onClick={() => setProduct({ ...product, stock_mode: "stock" })}>Own stock</button>
                <button className={`btn btn-sm join-item ${product.stock_mode === "recipe" ? "btn-primary" : "btn-outline"}`} type="button" onClick={() => setProduct({ ...product, stock_mode: "recipe" })}>Recipe</button>
              </div>
            </div>
            {product.stock_mode !== "recipe" ? (
              <div className="grid gap-3 md:grid-cols-2">
                <div className="grid gap-2 md:col-span-2 md:grid-cols-2"><label className="form-control w-full"><span className="label-text">Purchase unit</span><input className="input input-bordered w-full" value={product.purchase_unit || ""} onChange={(event) => setProduct({ ...product, purchase_unit: event.target.value })} placeholder="pack, loaf, tray" /></label><label className="form-control w-full"><span className="label-text">Base units per purchase unit</span><input className="input input-bordered w-full" type="number" min="0.01" step="0.01" value={product.purchase_unit_size || 1} onChange={(event) => setProduct({ ...product, purchase_unit_size: event.target.value })} /></label><label className="form-control w-full"><span className="label-text">Sale unit</span><input className="input input-bordered w-full" value={product.sale_unit || ""} onChange={(event) => setProduct({ ...product, sale_unit: event.target.value })} placeholder="pack, piece, serving" /></label><label className="form-control w-full"><span className="label-text">Base units per sale unit</span><input className="input input-bordered w-full" type="number" min="0.01" step="0.01" value={product.sale_unit_size || 1} onChange={(event) => setProduct({ ...product, sale_unit_size: event.target.value })} /></label></div>
                <label className="form-control w-full"><span className="label-text">Opening stock</span><input className="input input-bordered w-full" type="number" step="0.01" value={product.current_stock || 0} onChange={(event) => setProduct({ ...product, current_stock: event.target.value })} /></label>
                <label className="form-control w-full"><span className="label-text">Opening location</span><select className="select select-bordered w-full" value={product.location_id || String((data.stockLocations || []).find((location) => location.code === "front")?.id || "")} onChange={(event) => setProduct({ ...product, location_id: event.target.value })}>{(data.stockLocations || []).filter((location) => Number(location.is_sellable) !== 0).map((location) => <option key={location.id} value={location.id}>{location.name}</option>)}</select></label>
                <label className="form-control w-full"><span className="label-text">Minimum stock</span><input className="input input-bordered w-full" type="number" step="0.01" value={product.minimum_stock || 0} onChange={(event) => setProduct({ ...product, minimum_stock: event.target.value })} /></label>
              </div>
            ) : (
              <div className="grid gap-2">
                <div className="mb-1 flex items-center justify-between gap-2">
                  <div className="text-sm text-base-content/65">This product will not hold stock itself. Availability comes from ingredients.</div>
                  <button className="btn btn-outline btn-xs" type="button" onClick={() => setProduct({ ...product, components: [...(product.components || []), { component_product_id: "", quantity: 1 }] })}>Add component</button>
                </div>
                {(product.components || []).map((component, index) => (
                  <div className="grid gap-2 md:grid-cols-[1fr_120px_auto]" key={index}>
                    <select className="select select-bordered select-sm w-full" value={component.component_product_id || ""} onChange={(event) => setProduct({ ...product, components: (product.components || []).map((row, idx) => idx === index ? { ...row, component_product_id: event.target.value } : row) })}>
                      <option value="">Select ingredient</option>
                      {productRows.filter((candidate) => candidate.id !== product.id && Number(candidate.component_count || 0) === 0).map((candidate) => <option key={candidate.id} value={candidate.id}>{candidate.name} ({candidate.physical_stock} {candidate.unit})</option>)}
                    </select>
                    <input className="input input-bordered input-sm w-full" type="number" min="0.01" step="0.01" value={component.quantity || ""} onChange={(event) => setProduct({ ...product, components: (product.components || []).map((row, idx) => idx === index ? { ...row, quantity: event.target.value } : row) })} />
                    <button className="btn btn-error btn-sm" type="button" onClick={() => setProduct({ ...product, components: (product.components || []).filter((_, idx) => idx !== index) })}>Remove</button>
                  </div>
                ))}
                {!(product.components || []).length ? <div className="rounded-box border border-dashed border-base-300 bg-base-200/60 p-3 text-sm text-base-content/55">Add ingredients such as bread, eggs, or packaging to calculate this product from stock.</div> : null}
              </div>
            )}
          </div>
          <div className="rounded-box border border-base-300 bg-base-100 p-3">
            <div className="mb-3">
              <div className="font-semibold">Website menu</div>
              <div className="text-xs text-base-content/55">Controls whether this product appears and can be ordered from the public website.</div>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              <label className="label cursor-pointer justify-start gap-3 rounded-box border border-base-300 px-3">
                <input className="checkbox checkbox-primary" type="checkbox" checked={Boolean(product.show_on_website)} onChange={(event) => setProduct({ ...product, show_on_website: event.target.checked })} />
                <span className="label-text">Show on website</span>
              </label>
              <label className="label cursor-pointer justify-start gap-3 rounded-box border border-base-300 px-3">
                <input className="checkbox checkbox-primary" type="checkbox" checked={Boolean(product.online_available)} onChange={(event) => setProduct({ ...product, online_available: event.target.checked })} />
                <span className="label-text">Available for online orders</span>
              </label>
              <label className="form-control w-full md:col-span-2">
                <span className="label-text">Online description</span>
                <textarea className="textarea textarea-bordered min-h-20 w-full" value={product.online_description || ""} onChange={(event) => setProduct({ ...product, online_description: event.target.value })} />
              </label>
              <div className="form-control w-full">
                <span className="label-text">Product picture</span>
                <div className="grid gap-2 rounded-box border border-base-300 p-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-20 w-24 shrink-0 items-center justify-center overflow-hidden rounded-box bg-base-200 text-base-content/40">
                      {imageDraft.previewUrl || product.online_image_url ? (
                        <ProgressiveImage className="h-full w-full" alt={product.name || "Product"} src={imageDraft.previewUrl || productImageSrc(product.online_image_url)} />
                      ) : (
                        <IconPhoto size={24} stroke={1.8} />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <input id="product-image-upload" className="hidden" type="file" accept="image/jpeg,image/png,image/webp" onChange={chooseProductImage} />
                      <div className="flex flex-wrap gap-2">
                        <label className="btn btn-outline btn-sm" htmlFor="product-image-upload">Choose image</label>
                        {imageDraft.previewUrl || product.online_image_url ? <button className="btn btn-ghost btn-sm" type="button" onClick={removeProductImage}><IconX size={14} stroke={1.9} />Remove</button> : null}
                      </div>
                      <div className="mt-1 text-xs leading-5 text-base-content/55">Images are resized to 720x720 max and compressed to 400KB before upload.</div>
                    </div>
                  </div>
                </div>
              </div>
              <label className="form-control w-full">
                <span className="label-text">Online sort order</span>
                <input className="input input-bordered w-full" type="number" step="1" value={product.online_sort_order || 0} onChange={(event) => setProduct({ ...product, online_sort_order: event.target.value })} />
              </label>
            </div>
          </div>
          <div className="rounded-box border border-base-300 bg-base-200/60 p-3 text-sm">
            Sale price shown at checkout: <strong>{formatRs(cents(product.has_discount ? (product.discounted_price ?? discountedPriceForPercent(product.sale_price, product.discount_percent)) : product.sale_price))}</strong>
          </div>
          <div className="modal-action"><button className="btn btn-ghost" type="button" onClick={() => setModal(null)}>Cancel</button><LoadingButton className="btn btn-primary" loading={isActionPending?.("products:save")} loadingText="Saving" type="submit">Save product</LoadingButton></div>
        </form>
      </Modal>
      <Modal open={Boolean(importPreview)} title="Preview product import" onClose={() => setImportPreview(null)} size="max-w-4xl">
        {importPreview ? <div className="grid gap-4"><div className="grid grid-cols-2 gap-2 sm:grid-cols-5">{Object.entries(importPreview.summary || {}).map(([key, value]) => <div className="rounded-box border border-base-300 p-3 text-center" key={key}><div className="text-xs uppercase text-base-content/55">{key}</div><div className="text-xl font-semibold">{value}</div></div>)}</div><div className="max-h-96 overflow-auto rounded-box border border-base-300"><table className="table table-sm"><thead><tr><th>Row</th><th>Name</th><th>Barcode</th><th>Status</th><th>Changes</th></tr></thead><tbody>{importPreview.rows.map((row) => <tr key={row.row}><td>{row.row}</td><td>{row.name}</td><td>{row.barcode || "-"}</td><td><span className="badge badge-outline">{row.status}</span></td><td className="text-xs">{Object.keys(row.changes || {}).join(", ") || "-"}</td></tr>)}</tbody></table></div><div className="modal-action"><button className="btn btn-ghost" onClick={() => setImportPreview(null)}>Cancel</button><LoadingButton className="btn btn-primary" loading={isActionPending?.("products:import:commit")} loadingText="Importing" onClick={commitImport}>Commit new and changed rows</LoadingButton></div></div> : null}
      </Modal>

      <Modal open={modal === "category"} title="New category" onClose={() => setModal(null)} size="max-w-md">
        <form className="grid gap-3" onSubmit={saveCategory}>
          <label className="form-control w-full"><span className="label-text">Category name</span><input className="input input-bordered w-full" required value={categoryForm.name} onChange={(event) => setCategoryForm({ ...categoryForm, name: event.target.value })} /></label>
          <label className="form-control w-full"><span className="label-text">Parent category</span><select className="select select-bordered w-full" value={categoryForm.parent_category_id} onChange={(event) => setCategoryForm({ ...categoryForm, parent_category_id: event.target.value })}><option value="">Top-level category</option>{activeParentCategories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
          <div className="modal-action"><button className="btn btn-ghost" type="button" onClick={() => setModal(null)}>Cancel</button><LoadingButton className="btn btn-primary" loading={isActionPending?.("categories:save")} loadingText="Saving" type="submit">Add category</LoadingButton></div>
        </form>
      </Modal>

      <Modal open={Boolean(pendingPermanentDelete)} title="Permanent delete product" onClose={() => setPendingPermanentDelete(null)} size="max-w-lg">
        <div className="grid gap-4">
          <div className="rounded-box border border-error/30 bg-error/10 p-4">
            <div className="flex items-start gap-3">
              <IconAlertTriangle className="mt-0.5 shrink-0 text-error" size={18} stroke={1.9} />
              <div className="text-sm leading-6">
                <div className="font-semibold text-error">This action cannot be undone.</div>
                <div className="mt-1 text-base-content/75">
                  <strong>{pendingPermanentDelete?.name}</strong> will be removed from products and inventories. Historical references will show <strong>Deleted Product</strong>.
                </div>
              </div>
            </div>
          </div>
          <div className="modal-action">
            <button className="btn btn-ghost" type="button" onClick={() => setPendingPermanentDelete(null)}>Cancel</button>
            <LoadingButton className="btn btn-error" loading={isActionPending?.(`products:permanent-delete:${pendingPermanentDelete?.id}`)} loadingText="Deleting" onClick={() => permanentlyDeleteProduct(pendingPermanentDelete)}>Delete permanently</LoadingButton>
          </div>
        </div>
      </Modal>

      <Modal open={Boolean(pendingPermanentCategoryDelete)} title="Permanent delete category" onClose={() => setPendingPermanentCategoryDelete(null)} size="max-w-lg">
        <div className="grid gap-4">
          <div className="rounded-box border border-error/30 bg-error/10 p-4">
            <div className="flex items-start gap-3">
              <IconAlertTriangle className="mt-0.5 shrink-0 text-error" size={18} stroke={1.9} />
              <div className="text-sm leading-6">
                <div className="font-semibold text-error">This action cannot be undone.</div>
                <div className="mt-1 text-base-content/75">
                  <strong>{pendingPermanentCategoryDelete?.name}</strong> will be removed from categories. Products assigned to it will show <strong>Deleted Category</strong>.
                </div>
              </div>
            </div>
          </div>
          <div className="modal-action">
            <button className="btn btn-ghost" type="button" onClick={() => setPendingPermanentCategoryDelete(null)}>Cancel</button>
            <LoadingButton className="btn btn-error" loading={isActionPending?.(`categories:permanent-delete:${pendingPermanentCategoryDelete?.id}`)} loadingText="Deleting" onClick={() => permanentlyDeleteCategory(pendingPermanentCategoryDelete)}>Delete permanently</LoadingButton>
          </div>
        </div>
      </Modal>

    </div>
  );
}

export function Inventory({ data, request, flash, setData, isActionPending, user }) {
  const [form, setForm] = useState({ direction: "in" });
  const [transferForm, setTransferForm] = useState({});
  const [tab, setTab] = useState("movements");
  const [lowStockLocation, setLowStockLocation] = useState("front");
  const [modal, setModal] = useState(false);
  const allowEdit = canEdit(user, "inventory");
  const productRows = data.products || [];
  async function stockTransfer(event) {
    event.preventDefault();
    try {
      const next = await request("/api/stock-transfer", { ...transferForm, quantity: Number(transferForm.quantity || 0) }, "POST", "inventory:transfer");
      setData(next);
      setTransferForm({});
      setModal(false);
      flash("Stock transfer saved.");
    } catch (err) {
      flash(err.message, true);
    }
  }

  async function stockAdjust(event) {
    event.preventDefault();
    try {
      const next = await request("/api/stock-adjust", { ...form, quantity: Number(form.quantity || 0) }, "POST", "inventory:adjust");
      setData(next);
      setForm({ direction: "in" });
      setModal(false);
      flash("Stock movement saved.");
    } catch (err) {
      flash(err.message, true);
    }
  }

  return (
    <div className="space-y-4">
      <div className="card border border-base-300 bg-base-100">
        <div className="card-body flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div role="tablist" className="tabs tabs-border">
            <button role="tab" className={`tab ${tab === "movements" ? "tab-active" : ""}`} onClick={() => setTab("movements")}>Movement history</button>
            <button role="tab" className={`tab ${tab === "low-stock" ? "tab-active" : ""}`} onClick={() => setTab("low-stock")}>Low stock</button>
          </div>
          {allowEdit ? <div className="flex flex-wrap gap-2"><button className="btn btn-primary btn-sm" onClick={() => setModal("adjust")}>New stock movement</button>
          <button className="btn btn-secondary btn-sm" onClick={() => setModal("transfer")}>Transfer stock</button></div> : null}
        </div>
      </div>

      {tab === "movements" ? (
        <div className="card border border-base-300 bg-base-100"><div className="card-body"><h2 className="card-title text-base">Movement History</h2><Table resource="inventory-movements" searchPlaceholder="Search products or notes" filterDefs={[
          { key: "location_id", label: "All locations", options: (data.stockLocations || []).map((location) => ({ value: location.id, label: location.name })) },
          { key: "movement_type", label: "All movement types", options: ["ADJUST_IN", "ADJUST_OUT", "TRANSFER", "SALE_OUT", "RETURN_IN", "PURCHASE_IN", "PURCHASE_RETURN_OUT"].map((type) => ({ value: type, label: type.replaceAll("_", " ") })) },
          { key: "from", label: "From date", type: "date" },
          { key: "to", label: "To date", type: "date" }
        ]} columns={["created_at", "product_name", "movement_type", "quantity", "location_name", "from_location_name", "to_location_name", "note"]} /></div></div>
      ) : (
        <div className="card border border-base-300 bg-base-100">
          <div className="card-body">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="card-title text-base">Low Stock</h2>
            <div className="join">
              <input className="btn btn-sm join-item" type="radio" name="low_stock_location" aria-label="Front low stock" checked={lowStockLocation === "front"} onChange={() => setLowStockLocation("front")} />
              <input className="btn btn-sm join-item" type="radio" name="low_stock_location" aria-label="Warehouse low stock" checked={lowStockLocation === "warehouse"} onChange={() => setLowStockLocation("warehouse")} />
            </div>
          </div>
          <Table resource="low-stock" queryParams={{ location: lowStockLocation }} columns={["name", "front_stock", "warehouse_stock", "minimum_stock", "unit"]} />
          </div>
        </div>
      )}

      <Modal open={modal === "adjust"} title="Stock adjustment / wastage" onClose={() => setModal(false)} size="max-w-lg">
        <form className="grid gap-3" onSubmit={stockAdjust}>
          <label className="form-control w-full"><span className="label-text">Product</span><select className="select select-bordered w-full" required value={form.product_id || ""} onChange={(event) => setForm({ ...form, product_id: event.target.value })}><option value="">Select product</option>{productRows.filter((p) => Number(p.component_count || 0) === 0).map((p) => <option key={p.id} value={p.id}>{p.name} (F {p.front_stock} / W {p.warehouse_stock} {p.unit})</option>)}</select></label>
          <label className="form-control w-full"><span className="label-text">Location</span><select className="select select-bordered w-full" required value={form.location_id || ""} onChange={(event) => setForm({ ...form, location_id: event.target.value })}><option value="">Select location</option>{(data.stockLocations || []).filter((location) => Number(location.is_sellable) !== 0).map((location) => <option key={location.id} value={location.id}>{location.name}</option>)}</select></label>
          <label className="form-control w-full"><span className="label-text">Action</span><select className="select select-bordered w-full" value={form.direction} onChange={(event) => setForm({ ...form, direction: event.target.value })}><option value="in">Adjustment in</option><option value="out">Adjustment out</option><option value="waste">Waste out</option></select></label>
          <label className="form-control w-full"><span className="label-text">Quantity</span><input className="input input-bordered w-full" required type="number" step="0.01" value={form.quantity || ""} onChange={(event) => setForm({ ...form, quantity: event.target.value })} /></label>
          <label className="form-control w-full"><span className="label-text">Reason</span><input className="input input-bordered w-full" required value={form.note || ""} onChange={(event) => setForm({ ...form, note: event.target.value })} /></label>
          <div className="modal-action"><button className="btn btn-ghost" type="button" onClick={() => setModal(false)}>Cancel</button><LoadingButton className="btn btn-primary" loading={isActionPending?.("inventory:adjust")} loadingText="Saving" type="submit">Save movement</LoadingButton></div>
        </form>
      </Modal>

      <Modal open={modal === "transfer"} title="Transfer stock between locations" onClose={() => setModal(false)} size="max-w-lg">
        <form className="grid gap-3" onSubmit={stockTransfer}>
          <label className="form-control w-full"><span className="label-text">Product</span><select className="select select-bordered w-full" required value={transferForm.product_id || ""} onChange={(event) => setTransferForm({ ...transferForm, product_id: event.target.value })}><option value="">Select product</option>{productRows.filter((p) => Number(p.component_count || 0) === 0).map((p) => <option key={p.id} value={p.id}>{p.name} (F {p.front_stock} / W {p.warehouse_stock} / D {p.dispatch_stock} {p.unit})</option>)}</select></label>
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="form-control w-full"><span className="label-text">From</span><select className="select select-bordered w-full" required value={transferForm.from_location_id || ""} onChange={(event) => setTransferForm({ ...transferForm, from_location_id: event.target.value })}><option value="">From</option>{(data.stockLocations || []).filter((location) => Number(location.is_sellable) !== 0).map((location) => <option key={location.id} value={location.id}>{location.name}</option>)}</select></label>
            <label className="form-control w-full"><span className="label-text">To</span><select className="select select-bordered w-full" required value={transferForm.to_location_id || ""} onChange={(event) => setTransferForm({ ...transferForm, to_location_id: event.target.value })}><option value="">To</option>{(data.stockLocations || []).filter((location) => Number(location.is_sellable) !== 0).map((location) => <option key={location.id} value={location.id}>{location.name}</option>)}</select></label>
          </div>
          <label className="form-control w-full"><span className="label-text">Quantity</span><input className="input input-bordered w-full" required type="number" step="0.01" value={transferForm.quantity || ""} onChange={(event) => setTransferForm({ ...transferForm, quantity: event.target.value })} /></label>
          <label className="form-control w-full"><span className="label-text">Note</span><input className="input input-bordered w-full" required value={transferForm.note || ""} onChange={(event) => setTransferForm({ ...transferForm, note: event.target.value })} placeholder="Morning prep, delivery staging, warehouse sale" /></label>
          <div className="modal-action"><button className="btn btn-ghost" type="button" onClick={() => setModal(false)}>Cancel</button><LoadingButton className="btn btn-primary" loading={isActionPending?.("inventory:transfer")} loadingText="Saving" type="submit">Save transfer</LoadingButton></div>
        </form>
      </Modal>
    </div>
  );
}
