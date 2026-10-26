// theme/fonts.js
// ─────────────────────────────────────────────────────────────────────────────
// Loads the Poppins family once and exposes a single hook so screens no longer
// each call useFonts() with their own copy of the font list.
// ─────────────────────────────────────────────────────────────────────────────

import {
  useFonts,
  Poppins_400Regular,
  Poppins_500Medium,
  Poppins_600SemiBold,
  Poppins_700Bold,
  Poppins_800ExtraBold,
} from "@expo-google-fonts/poppins";

export function useAppFonts() {
  const [loaded] = useFonts({
    Poppins_400Regular,
    Poppins_500Medium,
    Poppins_600SemiBold,
    Poppins_700Bold,
    Poppins_800ExtraBold,
  });
  return loaded;
}

export default useAppFonts;
