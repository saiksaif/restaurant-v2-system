import { useEffect, useMemo, useState } from "react";
import { api } from "../lib/api";
import { formatPakistanDateTime } from "../lib/dateTime";
import { formatMoney } from "../lib/money";

const moneyKeys = [
  "sale_price",
  "purchase_price",
  "wholesale_price",
  "grand_total",
  "paid_amount",
  "balance_amount",
  "refund_amount",
  "amount",
  "opening_balance",
  "balance",
  "total",
];

function formatCell(key, value, symbol) {
  if (value === null || value === undefined) return "";
  if (/(^|_)(created|updated|opened|closed|deleted|completed|occupied)_at$/.test(key))
    return formatPakistanDateTime(value);
  if (key === "quick_add" || key === "is_active") return value ? "Yes" : "No";
  if (key === "discount_percent") return `${Number(value || 0).toFixed(2)}%`;
  if (moneyKeys.some((moneyKey) => key.includes(moneyKey)))
    return formatMoney(value, symbol);
  return String(value);
}

function normalizeColumn(col) {
  return typeof col === "string"
    ? { key: col, label: col.replaceAll("_", " ") }
    : { label: col.key.replaceAll("_", " "), ...col };
}

const pageSizeOptions = ["20", "50", "100", "all"];

export function Table({
  rows = [],
  columns,
  renderActions,
  renderCell,
  currencySymbol,
  emptyMessage = "No records yet.",
  resource,
  queryParams = {},
  searchPlaceholder = "Search",
  filterDefs = [],
  refreshKey = "",
}) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState("20");
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState({});
  const [state, setState] = useState({
    rows: [],
    total: 0,
    page_count: 1,
    loading: false,
    error: "",
    resource: resource || "",
  });
  const queryKey = useMemo(
    () => JSON.stringify(queryParams || {}),
    [queryParams],
  );
  const filterKey = useMemo(() => JSON.stringify(filters || {}), [filters]);

  useEffect(() => {
    if (!resource) return;
    let cancelled = false;
    setState((current) => {
      const isSameResource = current.resource === resource;
      return {
        ...current,
        rows: isSameResource ? current.rows : [],
        total: isSameResource ? current.total : 0,
        page_count: isSameResource ? current.page_count : 1,
        loading: true,
        error: "",
        resource,
      };
    });
    const params = new URLSearchParams({
      resource,
      page: String(page),
      page_size: pageSize,
    });
    if (search.trim()) params.set("search", search.trim());
    Object.entries(queryParams || {}).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "")
        params.set(key, String(value));
    });
    Object.entries(filters || {}).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "")
        params.set(key, String(value));
    });
    api(`/api/list?${params.toString()}`, { method: "GET" })
      .then((result) => {
        if (!cancelled)
          setState({
            rows: result.rows || [],
            total: Number(result.total || 0),
            page_count: Number(result.page_count || 1),
            loading: false,
            error: "",
            resource,
          });
      })
      .catch((err) => {
        if (!cancelled)
          setState({
            rows: [],
            total: 0,
            page_count: 1,
            loading: false,
            error: err.message,
            resource,
          });
      });
    return () => {
      cancelled = true;
    };
  }, [resource, page, pageSize, search, queryKey, filterKey, refreshKey]);

  useEffect(() => {
    setPage(1);
  }, [resource, pageSize, search, queryKey, filterKey]);

  const activeRows = resource ? state.rows : rows;
  const total = resource ? state.total : activeRows.length;
  const pageCount = resource ? state.page_count : 1;

  const topControls = resource ? (
    <div className="mb-3 flex flex-col gap-2">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex-1 flex flex-wrap items-center gap-2">
          <input
            className="input input-bordered input-sm w-full sm:max-w-xs"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={searchPlaceholder}
          />
          {filterDefs.length ? (
            <div className="flex flex-wrap items-center gap-2">
              {filterDefs.map((filter) =>
                filter.type === "date" ? (
                  <input
                    className="input input-bordered input-sm w-full sm:w-auto"
                    key={filter.key}
                    type="date"
                    aria-label={filter.label}
                    value={filters[filter.key] || ""}
                    onChange={(event) =>
                      setFilters((current) => ({
                        ...current,
                        [filter.key]: event.target.value,
                      }))
                    }
                  />
                ) : (
                  <select
                    className="select select-bordered select-sm w-full sm:w-auto"
                    key={filter.key}
                    aria-label={filter.label}
                    value={filters[filter.key] || ""}
                    onChange={(event) =>
                      setFilters((current) => ({
                        ...current,
                        [filter.key]: event.target.value,
                      }))
                    }
                  >
                    <option value="">{filter.label}</option>
                    {(filter.options || []).map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                ),
              )}
            </div>
          ) : null}
        </div>
        <span className="text-sm text-base-content/55">{total} records</span>
      </div>
    </div>
  ) : null;
  const pagination = resource ? (
    <div className="mt-3 flex flex-col gap-2 border-t border-base-300 pt-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-2 text-sm">
        <span className="text-base-content/55 whitespace-nowrap">
          Rows per page
        </span>
        <select
          className="select select-bordered select-sm"
          value={pageSize}
          onChange={(event) => setPageSize(event.target.value)}
        >
          {pageSizeOptions.map((option) => (
            <option key={option} value={option}>
              {option === "all" ? "All" : option}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-wrap items-center justify-end gap-2 text-sm">
        <span className="text-base-content/55">{total} records</span>
        <div className="join">
          <button
            className="btn btn-outline btn-sm join-item"
            disabled={page <= 1 || state.loading}
            onClick={() => setPage((value) => Math.max(1, value - 1))}
          >
            Prev
          </button>
          <button className="btn btn-ghost btn-sm join-item pointer-events-none">
            Page {page} / {pageCount}
          </button>
          <button
            className="btn btn-outline btn-sm join-item"
            disabled={page >= pageCount || state.loading}
            onClick={() => setPage((value) => Math.min(pageCount, value + 1))}
          >
            Next
          </button>
        </div>
      </div>
    </div>
  ) : null;

  if (resource && state.loading && !activeRows.length) {
    return (
      <div>
        {topControls}
        <div className="rounded-box border border-base-300 bg-base-200/60 p-6 text-center text-sm text-base-content/55">
          Loading records...
        </div>
        {pagination}
      </div>
    );
  }
  if (resource && state.error) {
    return (
      <div>
        {topControls}
        <div className="alert alert-error py-2 text-sm">{state.error}</div>
      </div>
    );
  }

  if (!activeRows.length) {
    return (
      <div>
        {topControls}
        <div className="rounded-box border border-dashed border-base-300 bg-base-200/60 p-6 text-center text-sm font-medium text-base-content/55">
          {emptyMessage}
        </div>
        {pagination}
      </div>
    );
  }
  const cols = (columns || Object.keys(activeRows[0])).map(normalizeColumn);

  return (
    <div>
      {topControls}
      <div className="grid gap-2 sm:hidden">
        {activeRows.map((row, index) => (
          <article
            className="rounded-box border border-base-300 bg-base-100 p-3 shadow-sm"
            key={row.id ?? `${index}-${cols[0]?.key}-card`}
          >
            <dl className="grid gap-2 text-sm">
              {cols.map((col) => (
                <div className="grid gap-0.5" key={col.key}>
                  <dt className="text-[11px] font-semibold uppercase tracking-wide text-base-content/45">
                    {col.label}
                  </dt>
                  <dd
                    className={`min-w-0 break-words text-base-content ${col.mobileCellClassName || ""}`}
                  >
                    {renderCell
                      ? renderCell(
                        row,
                        col.key,
                        formatCell(col.key, row[col.key], currencySymbol),
                        col,
                      )
                      : formatCell(col.key, row[col.key], currencySymbol)}
                  </dd>
                </div>
              ))}
            </dl>
            {renderActions ? (
              <div className="mt-3 flex flex-wrap gap-2 border-t border-base-300 pt-3">
                {renderActions(row)}
              </div>
            ) : null}
          </article>
        ))}
      </div>
      <div className="hidden overflow-x-auto rounded-box border border-base-300 sm:block">
        <table className="table table-zebra table-sm">
          <thead>
            <tr>
              {cols.map((col) => (
                <th
                  className={`bg-base-200/80 text-xs uppercase tracking-wide text-base-content/60 ${col.headerClassName || ""}`}
                  key={col.key}
                >
                  {col.label}
                </th>
              ))}
              {renderActions ? <th>Actions</th> : null}
            </tr>
          </thead>
          <tbody>
            {activeRows.map((row, index) => (
              <tr className="hover" key={row.id ?? `${index}-${cols[0]?.key}`}>
                {cols.map((col) => (
                  <td className={col.cellClassName || ""} key={col.key}>
                    {renderCell
                      ? renderCell(
                        row,
                        col.key,
                        formatCell(col.key, row[col.key], currencySymbol),
                        col,
                      )
                      : formatCell(col.key, row[col.key], currencySymbol)}
                  </td>
                ))}
                {renderActions ? <td>{renderActions(row)}</td> : null}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {resource && state.loading ? (
        <div className="mt-2 text-xs text-base-content/45">Refreshing...</div>
      ) : null}
      {pagination}
    </div>
  );
}
