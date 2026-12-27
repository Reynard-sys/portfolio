import s from "./arena.module.css";

/** One face from the 5 x 4 portrait sheet. */
export function Portrait({ id, className }: { id: number; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`${s.portrait} ${className ?? ""}`}
      style={{ backgroundPosition: `${((id % 5) * 100) / 4}% ${(Math.floor(id / 5) * 100) / 3}%` }}
    />
  );
}
