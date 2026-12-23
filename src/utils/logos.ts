export type LogoVariant = 'lightLarge' | 'lightSmall' | 'darkLarge' | 'darkSmall';
export type LogoVariants = Partial<Record<LogoVariant, string>>;

export function readLogoVariants(value: unknown): LogoVariants {
  if (value === undefined || value === null) return {};
  if (typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('Logo variants must be an object.');
  }
  const result: LogoVariants = {};
  for (const key of ['lightLarge', 'lightSmall', 'darkLarge', 'darkSmall'] as const) {
    const url = (value as Record<string, unknown>)[key];
    if (url !== undefined && (typeof url !== 'string' || !url.startsWith('data:image/'))) {
      throw new Error(`Invalid ${key} logo; expected an image data URL.`);
    }
    if (typeof url === 'string') result[key] = url;
  }
  return result;
}

export function selectLogo(
  fallback: string | null | undefined,
  variants: LogoVariants,
  mode: 'light' | 'dark',
  size: 'small' | 'large'
): string | null {
  const otherMode = mode === 'light' ? 'dark' : 'light';
  const otherSize = size === 'large' ? 'small' : 'large';
  const key = (m: string, s: string) => `${m}${s === 'large' ? 'Large' : 'Small'}` as LogoVariant;
  return variants[key(mode, size)] ?? fallback ?? variants[key(mode, otherSize)] ??
    variants[key(otherMode, size)] ?? variants[key(otherMode, otherSize)] ?? null;
}

export function resolvedLogos(fallback: string | null | undefined, variants: LogoVariants) {
  return {
    light: { large: selectLogo(fallback, variants, 'light', 'large'), small: selectLogo(fallback, variants, 'light', 'small') },
    dark: { large: selectLogo(fallback, variants, 'dark', 'large'), small: selectLogo(fallback, variants, 'dark', 'small') },
  };
}
