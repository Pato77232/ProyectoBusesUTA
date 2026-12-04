import { validColor } from "./cooperative-profile-core.js";

/** Negro o blanco, el de mayor contraste WCAG con un color sRGB. */
export function textOnColor(color) {
  if (!validColor(color)) return "#ffffff";
  const channels = color
    .slice(1)
    .match(/../gu)
    .map((hex) => {
      const channel = Number.parseInt(hex, 16) / 255;
      return channel <= 0.04045
        ? channel / 12.92
        : ((channel + 0.055) / 1.055) ** 2.4;
    });
  const luminance =
    channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
  return (luminance + 0.05) / 0.05 >= 1.05 / (luminance + 0.05)
    ? "#000000"
    : "#ffffff";
}

export function brandingColors(branding) {
  const primary = validColor(branding?.primaryColor)
    ? branding.primaryColor
    : "#202020";
  const secondary = validColor(branding?.secondaryColor)
    ? branding.secondaryColor
    : "#f1edff";
  return {
    "--coop-primary": primary,
    "--coop-secondary": secondary,
    "--coop-on-primary": textOnColor(primary),
    "--coop-readable-primary":
      textOnColor(primary) === "#ffffff" ? primary : "#202020",
    "--coop-on-secondary": textOnColor(secondary),
  };
}
