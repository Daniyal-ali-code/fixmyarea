import Link from "next/link";
import { btnPrimary, btnSecondary, cardClass, PinIcon, eyebrowClass } from "@/components/ui";

export default function NotFound() {
  return (
    <main className="flex items-center justify-center px-4 pt-10 pb-8 md:pt-14">
      <div className={`${cardClass} p-5 max-w-sm w-full text-center animate-pop-in`}>
        <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full glass text-orange-500">
          <PinIcon className="w-6 h-6" />
        </span>

        <p className={`${eyebrowClass} justify-center`}>Page Not Found</p>

        <h1 className="text-xl font-medium tracking-tight text-slate-900 dark:text-white mt-1.5">
          404 — off the map
        </h1>

        <p className="text-[13px] text-slate-600 dark:text-slate-300 mt-1.5 mb-4 leading-relaxed">
          This pin dropped somewhere off the map. The page may have
          been removed, or the link took a wrong turn.
        </p>

        <div className="flex flex-wrap justify-center gap-2">
          <Link href="/" className={btnPrimary}>
            Back to Home
          </Link>
          <Link href="/reports" className={btnSecondary}>
            <PinIcon className="w-4 h-4" />
            Browse Reports
          </Link>
        </div>
      </div>
    </main>
  );
}
