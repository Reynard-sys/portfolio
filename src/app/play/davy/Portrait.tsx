import s from "./arena.module.css";

/** One face from the 4 x 4 portrait sheet. */
export function Portrait({ id, className }: { id: number; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`${s.portrait} ${className ?? ""}`}
      style={{ backgroundPosition: `${((id % 4) * 100) / 3}% ${(Math.floor(id / 4) * 100) / 3}%` }}
    />
  );
}
