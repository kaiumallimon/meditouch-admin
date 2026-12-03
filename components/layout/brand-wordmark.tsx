import { cx } from "@/utils/cx";

export function BrandWordmark({ className }: { className?: string }) {
  return (
    <span
      className={cx(
        "font-[family-name:var(--font-bricolage)] text-text-primary tracking-tight",
        className
      )}
    >
      <span className="font-bold">Medi</span>
      <span className="font-normal">Touch</span>
    </span>
  );
}
