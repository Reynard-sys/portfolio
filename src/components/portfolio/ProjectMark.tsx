import { ProjectOnePieceIcon } from "./OnePieceArt";
import type { PortfolioProject } from "./portfolioData";

/** A project's own logo, or its One Piece icon when none was uploaded. */
export function ProjectMark({ project, isDark, className = "" }: { project: PortfolioProject; isDark: boolean; className?: string }) {
  if (!project.logoUrl) return <ProjectOnePieceIcon kind={project.kind} isDark={isDark} className={className} />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={project.logoUrl} alt="" loading="lazy" decoding="async" draggable={false} className={`object-contain ${className}`} />;
}
