/** Static placeholder with the repository report's shape. */
export function RepoSkeleton() {
  const block = "rounded-xs bg-sunken";
  return (
    <div className="flex flex-col gap-10" aria-busy="true" aria-label="Loading repository report">
      <div className="grid gap-8 sm:grid-cols-[minmax(0,1fr)_15rem]">
        <div className="flex flex-col gap-3">
          <div className={`${block} h-3 w-40`} />
          <div className={`${block} h-11 w-72`} />
          <div className={`${block} h-6 w-full max-w-xl`} />
        </div>
        <div className={`${block} h-28`} />
      </div>
      <div className={`${block} h-9`} />
      <div className={`${block} h-64`} />
    </div>
  );
}
