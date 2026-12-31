import { cn } from "~/util/ui/utils";

/** The photo of the building across the top of a page, with its title on it. */
export function BannerHeader({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <header className="relative border-b">
      {/* Banner background image with webP support and JPEG fallback */}
      <picture className="absolute inset-0">
        <source type="image/webp" srcSet="/banner.webp" />
        <img
          src="/banner.jpg"
          alt=""
          className="w-full h-full object-cover"
        />
      </picture>
      <div
        className={cn(
          "relative md:h-[200px] flex flex-col frosted-glass",
          className,
        )}
      >
        {children}
      </div>
    </header>
  );
}
