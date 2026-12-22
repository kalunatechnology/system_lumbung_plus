import React from "react";

export function Card({
  id,
  children,
  className = "",
}: {
  id?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div id={id} className={`bg-white border border-[#E5E7EB] rounded-xl ${className}`}>
      {children}
    </div>
  );
}

export function Eyebrow({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`text-[10px] font-semibold tracking-[0.14em] uppercase text-[#8A94A0] ${className}`}
    >
      {children}
    </div>
  );
}

export function ProgressBar({
  value,
  className = "",
}: {
  value: number;
  className?: string;
}) {
  const v = Math.max(0, Math.min(100, value));
  return (
    <div
      role="progressbar"
      aria-valuenow={Math.round(v)}
      aria-valuemin={0}
      aria-valuemax={100}
      className={`h-[5px] w-full rounded-full bg-[#E5E8EC] overflow-hidden ${className}`}
    >
      <div className="h-full rounded-full bg-[#64748B]" style={{ width: `${v}%` }} />
    </div>
  );
}

type Tone = "green" | "amber" | "slate" | "red" | "neutral";
const TONES: Record<Tone, string> = {
  green: "bg-[#E8F1EC] text-[#3F6B52]",
  amber: "bg-[#F8EDE0] text-[#9A6532]",
  slate: "bg-[#ECEEF1] text-[#5B6574]",
  red: "bg-[#FDECEC] text-[#B42318]",
  neutral: "bg-[#ECEEF1] text-[#5B6574]",
};

export function Badge({
  children,
  tone = "slate",
}: {
  children: React.ReactNode;
  tone?: Tone;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-[3px] text-[11px] font-medium whitespace-nowrap ${TONES[tone]}`}
    >
      {children}
    </span>
  );
}

export function Avatar({ initials }: { initials: string }) {
  return (
    <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#EEF0F3] text-[10px] font-semibold text-[#5B6574] shrink-0">
      {initials}
    </span>
  );
}

export function PageIntro({
  eyebrow,
  title,
  note,
}: {
  eyebrow?: string;
  title: string;
  note?: string;
}) {
  return (
    <div className="mb-6">
      {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
      <h2 className="mt-1 text-[22px] font-medium tracking-[-0.02em] text-[#1F2328]">
        {title}
      </h2>
      {note && <p className="mt-1 text-[13px] text-[#6B7480]">{note}</p>}
    </div>
  );
}

export const rupiah = (n: number) =>
  "Rp " + new Intl.NumberFormat("id-ID").format(n);
