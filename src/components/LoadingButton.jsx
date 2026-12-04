export function LoadingButton({
  loading = false,
  disabled = false,
  className = "btn",
  children,
  loadingText,
  type = "button",
  ...props
}) {
  return (
    <button className={className} disabled={disabled || loading} type={type} {...props}>
      {loading ? <span className="loading loading-spinner loading-xs" aria-hidden="true" /> : null}
      {loading && loadingText ? loadingText : children}
    </button>
  );
}
