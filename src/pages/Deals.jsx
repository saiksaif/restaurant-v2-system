import { useEffect, useState } from "react";
import { IconEdit, IconPlus, IconTrash } from "@tabler/icons-react";
import { Modal } from "../components/Modal";
import { LoadingButton } from "../components/LoadingButton";
import { ProgressiveImage } from "../components/ProgressiveImage";
import { api, productImageSrc, uploadDealImage } from "../lib/api";
import { cents, formatMinorAmount } from "../lib/money";
import { canDelete, canEdit } from "../lib/permissions";

const PAGE_SIZE_OPTIONS = ["20", "50", "100", "all"];
const MAX_IMAGE_DIMENSION = 720;
const MAX_IMAGE_BYTES = 400 * 1024;
const ACCEPTED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

function canvasToBlob(canvas, type, quality) {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

function imageSrc(image) {
  if (!image) return "";
  return productImageSrc(image);
}

async function processDealImage(file) {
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

export function Deals({ data, request, flash, setData, formatRs, isActionPending, withAction, user }) {
  const emptyDeal = { name: "", serialNumber: "", description: "", image: "", originalPrice: "", salePrice: "", isActive: true, isFeatured: false, displayOrder: 0, products: [] };
  const [deal, setDeal] = useState(emptyDeal);
  const [modal, setModal] = useState(false);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState("20");
  const [listState, setListState] = useState({ rows: [], total: 0, page_count: 1, loading: false });
  const [imageDraft, setImageDraft] = useState({ blob: null, previewUrl: "" });
  const products = (data.products || []).filter((product) => Number(product.is_active) !== 0);
  const visible = listState.rows;
  const pages = listState.page_count || 1;
  const allowEdit = canEdit(user, "deals");
  const allowDelete = canDelete(user, "deals");

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams({ resource: "deals", page: String(page), page_size: pageSize });
    if (query.trim()) params.set("search", query.trim());
    if (status !== "all") params.set("status", status);
    setListState((current) => ({ ...current, loading: true }));
    api(`/api/list?${params.toString()}`, { method: "GET" })
      .then((result) => {
        if (!cancelled) setListState({ rows: result.rows || [], total: Number(result.total || 0), page_count: Number(result.page_count || 1), loading: false });
      })
      .catch((err) => {
        if (!cancelled) {
          flash(err.message, true);
          setListState({ rows: [], total: 0, page_count: 1, loading: false });
        }
      });
    return () => { cancelled = true; };
  }, [page, pageSize, query, status]);

  function openNew() {
    setDeal({ ...emptyDeal, products: [{ productId: "", quantity: 1 }] });
    setImageDraft({ blob: null, previewUrl: "" });
    setModal(true);
  }

  function openEdit(row) {
    setDeal({
      id: row.id,
      name: row.name,
      serialNumber: row.serialNumber || row.serial_number || "",
      description: row.description || "",
      image: row.image || "",
      originalPrice: row.originalPrice ? formatMinorAmount(row.originalPrice) : "",
      salePrice: formatMinorAmount(row.salePrice || row.sale_price),
      isActive: Boolean(row.isActive),
      isFeatured: Boolean(row.isFeatured),
      displayOrder: row.displayOrder || 0,
      products: (row.products || []).map((item) => ({ productId: String(item.productId), quantity: item.quantity }))
    });
    setImageDraft({ blob: null, previewUrl: imageSrc(row.image) });
    setModal(true);
  }

  async function chooseImage(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const blob = await processDealImage(file);
      if (imageDraft.previewUrl?.startsWith("blob:")) URL.revokeObjectURL(imageDraft.previewUrl);
      setImageDraft({ blob, previewUrl: URL.createObjectURL(blob) });
      flash("Image processed.");
    } catch (err) {
      flash(err.message, true);
    }
  }

  function setProductRow(index, patch) {
    setDeal((current) => ({ ...current, products: current.products.map((item, idx) => idx === index ? { ...item, ...patch } : item) }));
  }

  async function saveDeal(event) {
    event.preventDefault();
    const run = withAction || ((key, callback) => callback());
    try {
      await run("deals:save", async () => {
      const rows = (deal.products || []).filter((item) => item.productId);
      if (!deal.name.trim()) throw new Error("Deal name is required");
      if (!String(deal.serialNumber || "").trim()) throw new Error("Deal serial number is required");
      if (cents(deal.salePrice) <= 0) throw new Error("Sale price is required");
      if (!rows.length) throw new Error("Add at least one product");
      const seen = new Set();
      for (const item of rows) {
        if (seen.has(String(item.productId))) throw new Error("Duplicate products are not allowed");
        seen.add(String(item.productId));
        if (Number(item.quantity || 0) <= 0) throw new Error("Quantity must be greater than zero");
      }
      let image = deal.image || "";
      if (imageDraft.blob) image = (await uploadDealImage(imageDraft.blob)).image_url;
      const payload = {
        ...deal,
        image,
        salePrice: cents(deal.salePrice),
        originalPrice: deal.originalPrice === "" ? null : cents(deal.originalPrice),
        displayOrder: Number(deal.displayOrder || 0),
        products: rows.map((item) => ({ productId: Number(item.productId), quantity: Number(item.quantity) }))
      };
      const next = deal.id
        ? await request(`/api/deals/${deal.id}`, payload, "PUT")
        : await request("/api/deals", payload);
      setData(next);
      if (imageDraft.previewUrl?.startsWith("blob:")) URL.revokeObjectURL(imageDraft.previewUrl);
      setImageDraft({ blob: null, previewUrl: imageSrc(image) });
      setModal(false);
      flash("Deal saved.");
      });
    } catch (err) {
      flash(err.message, true);
    }
  }

  async function toggleDeal(row) {
    try {
      const next = await request(`/api/deals/${row.id}`, { ...row, isActive: !row.isActive, products: row.products }, "PUT", `deals:toggle:${row.id}`);
      setData(next);
    } catch (err) {
      flash(err.message, true);
    }
  }

  async function deleteDeal(row) {
    if (!confirm(`Delete ${row.name}?`)) return;
    try {
      setData(await request(`/api/deals/${row.id}`, null, "DELETE", `deals:delete:${row.id}`));
      flash("Deal deleted.");
    } catch (err) {
      flash(err.message, true);
    }
  }

  return (
    <div className="grid gap-4">
      <section className="card border border-base-300 bg-base-100">
        <div className="card-body gap-3">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h1 className="card-title">Deals</h1>
              <p className="text-sm text-base-content/60">Bundle existing products into website and POS deals.</p>
            </div>
            {allowEdit ? <button className="btn btn-primary btn-sm" onClick={openNew}><IconPlus size={16} />New deal</button> : null}
          </div>
          <div className="grid gap-2 md:grid-cols-[1fr_180px]">
            <input className="input input-bordered input-sm w-full" placeholder="Search deals, serial numbers, or included products" value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} />
            <select className="select select-bordered select-sm w-full" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}>
              <option value="all">All statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
        </div>
      </section>

      <section className="card border border-base-300 bg-base-100">
        <div className="card-body p-0">
          <div className="grid gap-2 p-3 sm:hidden">
            {visible.map((row) => (
              <article className="rounded-box border border-base-300 bg-base-100 p-3 shadow-sm" key={row.id}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="break-words font-semibold">{row.name}</div>
                    <div className="break-words text-xs text-base-content/55">#{row.serialNumber || row.serial_number}</div>
                    <div className="break-words text-xs text-base-content/45">{row.slug}</div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="font-semibold">{formatRs(row.salePrice || row.sale_price)}</div>
                    {row.originalPrice ? <div className="text-xs line-through text-base-content/45">{formatRs(row.originalPrice)}</div> : null}
                  </div>
                </div>
                <div className="mt-2 break-words text-sm text-base-content/70">{row.products?.map((item) => `${item.quantity} x ${item.name}`).join(", ")}</div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {allowEdit ? <LoadingButton className={`badge ${row.isActive ? "badge-success" : "badge-ghost"}`} loading={isActionPending?.(`deals:toggle:${row.id}`)} loadingText="Saving" onClick={() => toggleDeal(row)}>{row.isActive ? "Active" : "Inactive"}</LoadingButton> : <span className={`badge ${row.isActive ? "badge-success" : "badge-ghost"}`}>{row.isActive ? "Active" : "Inactive"}</span>}
                  {row.isFeatured ? <span className="badge badge-secondary">Featured</span> : <span className="badge badge-ghost">No</span>}
                </div>
                <div className="mt-3 flex flex-wrap justify-end gap-2 border-t border-base-300 pt-3">
                  {allowEdit ? <button className="btn btn-ghost btn-xs" onClick={() => openEdit(row)}><IconEdit size={14} />Edit</button> : null}
                  {allowDelete ? <LoadingButton className="btn btn-error btn-xs" loading={isActionPending?.(`deals:delete:${row.id}`)} loadingText="Deleting" onClick={() => deleteDeal(row)}><IconTrash size={14} />Delete</LoadingButton> : null}
                </div>
              </article>
            ))}
          </div>
          <div className="hidden overflow-x-auto sm:block">
          <table className="table table-zebra table-sm">
            <thead><tr><th>Deal</th><th>Products</th><th>Price</th><th>Status</th><th>Featured</th><th></th></tr></thead>
            <tbody>
              {visible.map((row) => (
                <tr key={row.id}>
                  <td><div className="font-semibold">{row.name}</div><div className="text-xs text-base-content/55">#{row.serialNumber || row.serial_number}</div><div className="text-xs text-base-content/45">{row.slug}</div></td>
                  <td className="min-w-64">{row.products?.map((item) => `${item.quantity} x ${item.name}`).join(", ")}</td>
                  <td><div className="font-semibold">{formatRs(row.salePrice || row.sale_price)}</div>{row.originalPrice ? <div className="text-xs line-through text-base-content/45">{formatRs(row.originalPrice)}</div> : null}</td>
                  <td>{allowEdit ? <LoadingButton className={`badge ${row.isActive ? "badge-success" : "badge-ghost"}`} loading={isActionPending?.(`deals:toggle:${row.id}`)} loadingText="Saving" onClick={() => toggleDeal(row)}>{row.isActive ? "Active" : "Inactive"}</LoadingButton> : <span className={`badge ${row.isActive ? "badge-success" : "badge-ghost"}`}>{row.isActive ? "Active" : "Inactive"}</span>}</td>
                  <td>{row.isFeatured ? <span className="badge badge-secondary">Featured</span> : <span className="badge badge-ghost">No</span>}</td>
                  <td className="text-right">{allowEdit ? <button className="btn btn-ghost btn-xs" onClick={() => openEdit(row)}><IconEdit size={14} /></button> : null}{allowDelete ? <LoadingButton className="btn btn-error btn-xs" loading={isActionPending?.(`deals:delete:${row.id}`)} loadingText="Deleting" onClick={() => deleteDeal(row)}><IconTrash size={14} /></LoadingButton> : null}</td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
          {listState.loading ? <div className="p-3 text-xs text-base-content/45">Loading deals...</div> : null}
          {!visible.length && !listState.loading ? <div className="p-6 text-center text-sm text-base-content/55">No deals found.</div> : null}
          <div className="mt-3 flex flex-col gap-2 border-t border-base-300 p-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2 text-sm">
              <span className="text-base-content/55 whitespace-nowrap">Rows per page</span>
              <select className="select select-bordered select-sm" value={pageSize} onChange={(event) => { setPageSize(event.target.value); setPage(1); }}>
                {PAGE_SIZE_OPTIONS.map((option) => <option key={option} value={option}>{option === "all" ? "All" : option}</option>)}
              </select>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2">
              <span className="text-sm text-base-content/55">{listState.total} records</span>
              <div className="join">
                <button className="btn btn-outline btn-sm join-item" disabled={page <= 1} onClick={() => setPage(page - 1)}>Prev</button>
                <button className="btn btn-ghost btn-sm join-item pointer-events-none">Page {page} / {pages}</button>
                <button className="btn btn-outline btn-sm join-item" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <Modal open={modal} title={deal.id ? "Edit deal" : "Create deal"} onClose={() => setModal(false)} size="max-w-4xl">
        <form className="grid gap-3" onSubmit={saveDeal}>
          <div className="grid gap-3 md:grid-cols-[180px_1fr]">
            <div className="grid content-start gap-2">
              <div className="aspect-square overflow-hidden rounded-box border border-base-300 bg-base-200">{imageDraft.previewUrl || deal.image ? <ProgressiveImage className="h-full w-full" src={imageDraft.previewUrl || imageSrc(deal.image)} alt={deal.name || "Deal"} /> : null}</div>
              <input className="file-input file-input-bordered file-input-sm w-full" type="file" accept="image/jpeg,image/png,image/webp" onChange={chooseImage} />
            </div>
            <div className="grid gap-2">
              <div className="grid gap-2 md:grid-cols-2">
                <input className="input input-bordered w-full" placeholder="Deal name" value={deal.name} onChange={(event) => setDeal({ ...deal, name: event.target.value })} />
                <input className="input input-bordered w-full" placeholder="Serial number" required value={deal.serialNumber || ""} onChange={(event) => setDeal({ ...deal, serialNumber: event.target.value })} />
              </div>
              <textarea className="textarea textarea-bordered min-h-24 w-full" placeholder="Description" value={deal.description} onChange={(event) => setDeal({ ...deal, description: event.target.value })} />
              <div className="grid gap-2 md:grid-cols-3">
                <input className="input input-bordered w-full" placeholder="Sale price" inputMode="decimal" value={deal.salePrice} onChange={(event) => setDeal({ ...deal, salePrice: event.target.value })} />
                <input className="input input-bordered w-full" placeholder="Original price" inputMode="decimal" value={deal.originalPrice} onChange={(event) => setDeal({ ...deal, originalPrice: event.target.value })} />
                <input className="input input-bordered w-full" placeholder="Display order" type="number" value={deal.displayOrder} onChange={(event) => setDeal({ ...deal, displayOrder: event.target.value })} />
              </div>
              <div className="flex flex-wrap gap-3">
                <label className="label cursor-pointer gap-2"><input className="toggle toggle-primary" type="checkbox" checked={deal.isActive} onChange={(event) => setDeal({ ...deal, isActive: event.target.checked })} />Active</label>
                <label className="label cursor-pointer gap-2"><input className="toggle toggle-secondary" type="checkbox" checked={deal.isFeatured} onChange={(event) => setDeal({ ...deal, isFeatured: event.target.checked })} />Featured</label>
              </div>
            </div>
          </div>

          <div className="rounded-box border border-base-300 p-3">
            <div className="mb-2 flex items-center justify-between"><h3 className="font-semibold">Products Included</h3><button className="btn btn-outline btn-xs" type="button" onClick={() => setDeal({ ...deal, products: [...deal.products, { productId: "", quantity: 1 }] })}>Add Product</button></div>
            <div className="grid gap-2">
              {deal.products.map((item, index) => {
                const selected = new Set(deal.products.map((row, idx) => idx === index ? null : String(row.productId)).filter(Boolean));
                return (
                  <div className="grid gap-2 md:grid-cols-[1fr_120px_auto]" key={index}>
                    <select className="select select-bordered w-full" value={item.productId} onChange={(event) => setProductRow(index, { productId: event.target.value })}>
                      <option value="">Choose product</option>
                      {products.filter((product) => !selected.has(String(product.id))).map((product) => <option key={product.id} value={product.id}>{product.name}</option>)}
                    </select>
                    <input className="input input-bordered w-full" type="number" min="0.01" step="0.01" value={item.quantity} onChange={(event) => setProductRow(index, { quantity: event.target.value })} />
                    <button className="btn btn-error" type="button" onClick={() => setDeal({ ...deal, products: deal.products.filter((_, idx) => idx !== index) })}>Remove</button>
                  </div>
                );
              })}
            </div>
          </div>
          <div className="modal-action"><button className="btn btn-ghost" type="button" onClick={() => setModal(false)}>Cancel</button><LoadingButton className="btn btn-primary" loading={isActionPending?.("deals:save")} loadingText="Saving" type="submit">Save deal</LoadingButton></div>
        </form>
      </Modal>
    </div>
  );
}
