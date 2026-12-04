// Curated 6-shade nebula cloud palettes for all four CosmosTheme modes,
// tuned so text over nebula clouds always preserves crisp contrast.
import type { CosmosTheme } from "./cosmos-theme";
import { packColorFromHex } from "./pixel-art";

export type ColorSetName = "violet" | "blue" | "teal" | "rose" | "amber";
type ThemePalette = Record<ColorSetName, string[]>;

const THEME_PALETTES: Record<CosmosTheme, ThemePalette> = {
  observatory: {
    violet: ["#0b1026", "#15173d", "#211f57", "#332a76", "#4c3c98", "#6d58ba"],
    blue: ["#091428", "#0e203d", "#142f57", "#1c4375", "#295e94", "#4483b4"],
    teal: ["#081826", "#0d2738", "#133a4c", "#1c5364", "#2c7584", "#499eb0"],
    rose: ["#170f28", "#2b1438", "#461c4a", "#6b2956", "#994262", "#c46870"],
    amber: ["#171124", "#291b32", "#43283e", "#663a49", "#925552", "#be7c64"],
  },
  aurora: {
    violet: ["#091426", "#101f3d", "#192d57", "#264078", "#3a5a9c", "#587ec0"],
    blue: ["#071826", "#0b273b", "#103a52", "#17536e", "#227592", "#399eb8"],
    teal: ["#061c22", "#0a2e33", "#0f4547", "#18635e", "#268a7a", "#44b89c"],
    rose: ["#0d152c", "#172047", "#242e69", "#37428c", "#525cb0", "#7680d4"],
    amber: ["#0a1c24", "#102f36", "#18474c", "#246666", "#378c82", "#58b8a4"],
  },
  supernova: {
    violet: ["#180d24", "#2a143a", "#421c54", "#612872", "#863c94", "#ae58b4"],
    blue: ["#170f26", "#28173c", "#3e2054", "#592d6e", "#7a3f8c", "#a05aa8"],
    teal: ["#1c1122", "#331a30", "#52253e", "#78354e", "#a44b5e", "#cc6b6e"],
    rose: ["#1d0d1d", "#36132c", "#571b3e", "#802850", "#ad3e60", "#d46072"],
    amber: ["#1d121d", "#361e28", "#572d34", "#804242", "#ae5c4f", "#d6825c"],
  },
  eclipse: {
    violet: ["#090814", "#121028", "#1c1840", "#2c245c", "#42347c", "#5d4ba0"],
    blue: ["#080a16", "#10142a", "#181e42", "#242c5c", "#35407c", "#4e5aa0"],
    teal: ["#0c0c14", "#1a1724", "#2e2532", "#4b393e", "#735446", "#a47a4c"],
    rose: ["#120c14", "#241620", "#3d242a", "#5e3834", "#8a563c", "#be8448"],
    amber: ["#140f12", "#291e1a", "#473222", "#6e4d2a", "#9e7234", "#d6a446"],
  },
};

export const NEBULA_SHADES = THEME_PALETTES.observatory.violet.length;

export function packLayerColors(colorSets: [ColorSetName, ColorSetName, ColorSetName], theme: CosmosTheme) {
  const palette = THEME_PALETTES[theme];
  return colorSets.flatMap((name) => palette[name].map(packColorFromHex));
}
