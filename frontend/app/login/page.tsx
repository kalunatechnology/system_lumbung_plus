import type { Metadata } from "next";
import Link from "next/link";
import LumbungLogo from "@/components/LumbungLogo";
import LoginForm from "@/components/auth/LoginForm";

export const metadata: Metadata = {
  title: "Masuk Platform",
  description: "Masuk ke platform Lumbung+.",
  robots: { index: false, follow: false },
  alternates: { canonical: "/login" },
};

export default function LoginPage() {
  return (
    <main className="min-h-screen grid grid-cols-1 lg:grid-cols-[minmax(360px,37.5%)_1fr] bg-white">
      {/* Panel kiri */}
      <aside className="relative bg-gradient-to-br from-[#F4F6FA] via-[#FAFBFD] to-white px-8 sm:px-12 py-10 lg:py-12 flex flex-col justify-between min-h-[240px] lg:min-h-screen">
        <Link href="/" aria-label="Lumbung+ Beranda" className="inline-block w-fit">
          <LumbungLogo variant="light" />
        </Link>

        <h2 className="mt-16 lg:mt-0 text-[32px] sm:text-[40px] lg:text-[46px] font-medium leading-[1.12] tracking-[-0.03em] text-[#09090B] max-w-[420px]">
          Utilisasi Kampanye Politik yang optimal
        </h2>
      </aside>

      {/* Panel form */}
      <section className="flex items-center justify-center px-6 sm:px-12 py-14 lg:py-0">
        <div className="w-full max-w-[764px] lg:px-4">
          <h1 className="text-[44px] sm:text-[52px] font-medium leading-none tracking-[-0.03em] text-[#09090B] mb-12">
            Sign In
          </h1>
          <LoginForm />
        </div>
      </section>
    </main>
  );
}
