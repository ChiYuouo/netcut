import type { GlassOptics } from './liquid-glass';

export const GLASS_INPUT_OPTICS: GlassOptics = {
  outlineAlpha: 0,
  borderAlpha: 0,
  inner: 0.85,
  reflection: 0.95,
  caustic: 0.8,
  rim: 1,
  fresnel: 1,
  mirror: 0.5,
  saturation: 1.4,
  shadow: 0.85,
  shadowSoftness: 1,
  shadowOffset: 0.85,
  shadowFlush: false,
};

export const GLASS_CARD_OPTICS: GlassOptics = {
  bendMode: 'bezel',
  // Explicitly override CARD_OPTICS.bendDepth (0.7) so glass-layer caps bevel width at min(0.3 * min(w, h), 36px).
  bendDepth: undefined,
  refraction: 2.0,
  dispersion: 0.7,
  rimShine: 0.95,
  zoom: 1,
  borderColor: '#ffffff',
  borderAlpha: 0.65,
  borderWidth: 1,
  outlineColor: '#0f172a',
  outlineAlpha: 0.08,
  outlineWidth: 0.5,
  saturation: 1.35,
  light: 0.7,
  rim: 1,
  rimWidth: 1.15,
  fresnel: 0.85,
  inner: 0.22,
  reflection: 0.35,
  caustic: 0.2,
  mirror: 0.75,
  cursorLight: false,
  shadow: 0,
};

export const GLASS_CARD_DEFAULTS = { tint: 0.15, blur: 1.5 } as const;

export const GLASS_EDITOR_CARD_DEFAULTS = { tint: 0.22, blur: 2 } as const;

export const GLASS_ERROR_CARD_OPTICS: GlassOptics = {
  ...GLASS_CARD_OPTICS,
  tintColor: '#fef2f2',
  borderColor: '#fecaca',
  borderAlpha: 0.8,
};

export const GLASS_WARNING_CARD_OPTICS: GlassOptics = {
  ...GLASS_CARD_OPTICS,
  tintColor: '#fffbeb',
  borderColor: '#fde68a',
  borderAlpha: 0.8,
};
