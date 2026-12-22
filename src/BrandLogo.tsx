const base = import.meta.env.BASE_URL;

/** 品牌標誌原檔：淺色底用 lai-logo.svg，深色底用 lai-logo-reversed.svg。 */
export function BrandLogo({
  reversed = false,
  className,
}: {
  reversed?: boolean;
  className?: string;
}) {
  return (
    <img
      className={className}
      src={`${base}brand/${reversed ? "lai-logo-reversed" : "lai-logo"}.svg`}
      alt=""
      width="190"
      height="148"
      decoding="async"
    />
  );
}
