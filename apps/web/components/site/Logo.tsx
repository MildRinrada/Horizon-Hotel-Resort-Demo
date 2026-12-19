import Image from "next/image";
import hotel from "@/lib/hotel";

type Variant = "onLight" | "onLightGold" | "onDark" | "onPhoto";

/** The Horizon logo: pre-built WebP files in public/brand/. */
export function Logo({
  variant = "onLight",
  height,
  alt,
  priority = false,
}: {
  variant?: Variant;
  height: number;
  alt: string;
  priority?: boolean;
}) {
  const width = Math.round((hotel.logo.width / hotel.logo.height) * height);
  return (
    <Image
      src={hotel.logo[variant]}
      alt={alt}
      width={width}
      height={height}
      priority={priority}
      unoptimized
      className="block h-auto"
      style={{ width, height }}
    />
  );
}
