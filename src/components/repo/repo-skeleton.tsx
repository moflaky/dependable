/** Static placeholder with the repository report's shape. */
export function RepoSkeleton() {
  const block = "rounded-md bg-sunken";
  return (
    <div className="flex flex-col gap-10" aria-busy="true" aria-label="Loading repository report">
      <div className="flex flex-col gap-4">
        <div className={`${block} h-5 w-36`} />
        <div className={`${block} h-10 w-72`} />
        <div className={`${block} h-6 w-full max-w-xl`} />
        <div className={`${block} h-5 w-80`} />
      </div>
      <div className={`${block} h-64 rounded-xl`} />
      <div className={`${block} h-12 rounded-xl`} />
    </div>
  );
}
