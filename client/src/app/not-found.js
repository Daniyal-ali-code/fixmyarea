import Link from "next/link";
import { btnPrimary, btnSecondary, PinIcon, eyebrowClass } from "@/components/ui";

export default function NotFound() {
  return (
    <main className="flex items-center justify-center px-4 pt-14 pb-10 md:pt-20">
      <div className="glass-strong rounded-[2rem] p-8 md:p-12 max-w-lg w-full text-center animate-pop-in relative overflow-hidden">
        <div
          className="pointer-events-none absolute -top-20 -left-20 h-56 w-56 rounded-full bg-sky-400/25 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-24 -right-16 h-56 w-56 rounded-full bg-orange-400/25 blur-3xl"
          aria-hidden="true"
        />

        <div className="relative">
          <span className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-full glass text-orange-500 animate-float">
            <PinIcon className="w-10 h-10" />
          </span>

          <p className={`${eyebrowClass} justify-center`}>Page Not Found</p>

          <h1 className="text-8xl md:text-9xl font-extrabold tracking-tight leading-none mt-3 bg-gradient-to-br from-orange-500 via-rose-500 to-sky-500 bg-clip-text text-transparent">
            404
          </h1>

          <p className="text-lg text-slate-600 dark:text-slate-300 mt-5 mb-8 leading-relaxed max-w-sm mx-auto">
            This pin dropped somewhere off the map. The page may have
            been removed, or the link took a wrong turn.
          </p>

          <div className="flex flex-wrap justify-center gap-3">
            <Link href="/" className={btnPrimary}>
              Back to Home
            </Link>
            <Link href="/reports/new" className={btnSecondary}>
              <PinIcon className="w-4 h-4" />
              Report an Issue
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
