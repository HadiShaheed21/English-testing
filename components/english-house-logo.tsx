import Image from "next/image";

type EnglishHouseLogoProps = {
  className?: string;
  priority?: boolean;
};

/** The supplied official mark, kept at its native 502 × 160 proportions. */
export function EnglishHouseLogo({
  className = "w-[120px] sm:w-[150px]",
  priority = false,
}: EnglishHouseLogoProps) {
  return (
    <Image
      src="/branding/english-house-logo.webp"
      alt="English House"
      width={502}
      height={160}
      priority={priority}
      className={`h-auto ${className}`}
    />
  );
}
