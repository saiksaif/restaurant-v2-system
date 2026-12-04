export function LoadingSkeleton() {
  return (
    <section className="min-h-screen bg-base-200 p-3 lg:p-5">
      <div className="grid w-full gap-3 lg:grid-cols-[228px_1fr]">
        <aside className="hidden rounded-box border border-base-300 bg-base-100 p-2 lg:block">
          <div className="skeleton mb-3 h-9 w-36" />
          <div className="space-y-2">
            {Array.from({ length: 9 }).map((_, index) => (
              <div className="skeleton h-8 w-full" key={index} />
            ))}
          </div>
        </aside>
        <main className="space-y-3">
          <div className="card border border-base-300 bg-base-100">
            <div className="card-body p-4">
              <div className="skeleton h-6 w-56" />
              <div className="skeleton h-4 w-96 max-w-full" />
            </div>
          </div>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <div className="card border border-base-300 bg-base-100" key={index}>
                <div className="card-body gap-3 p-4">
                  <div className="skeleton h-4 w-28" />
                  <div className="skeleton h-6 w-32" />
                </div>
              </div>
            ))}
          </div>
          <div className="grid gap-3 xl:grid-cols-[1.4fr_.8fr]">
            <div className="skeleton h-64 w-full rounded-box" />
            <div className="skeleton h-64 w-full rounded-box" />
          </div>
        </main>
      </div>
    </section>
  );
}
