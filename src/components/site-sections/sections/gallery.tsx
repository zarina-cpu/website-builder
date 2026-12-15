import { cn } from "@/lib/utils";

import { SectionIntro, SectionShell, SiteImage } from "../primitives";
import type { SectionProps } from "./types";

export function GallerySection({ section, t }: SectionProps<"gallery">) {
  const { title, images } = section.props;
  const masonry = section.variant === "masonry";

  return (
    <SectionShell id={section.id} type="gallery">
      <SectionIntro title={t(title)} />
      <div
        className={cn(
          masonry ? "columns-2 gap-4 md:columns-3" : "grid grid-cols-2 gap-4 md:grid-cols-3",
        )}
      >
        {images.map((image, i) => (
          <div
            key={i}
            className={cn(
              "overflow-hidden rounded-(--site-radius)",
              masonry ? "mb-4 break-inside-avoid" : "aspect-square",
            )}
          >
            <SiteImage image={image} t={t} className={masonry ? "h-auto" : undefined} />
          </div>
        ))}
      </div>
    </SectionShell>
  );
}
