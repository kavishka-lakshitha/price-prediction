// constants/images.js
// ─────────────────────────────────────────────────────────────────────────────
// Central place for every image source used in the UI (local assets + remote
// photography). Screens import from here so imagery can be swapped in one file.
//
// Remote images are always rendered through the <AppImage /> component, which
// falls back to a styled icon placeholder if the network image fails, so a
// broken link never leaves a blank box.
// ─────────────────────────────────────────────────────────────────────────────

// ── Local bundled assets ─────────────────────────────────────────────────────
export const local = {
  onboarding: require("../assets/Images/OpenpageImage.png"),
  appIcon:    require("../assets/icon.png"),
  splash:     require("../assets/splash-icon.png"),
};

// ── Curated remote photography (Unsplash) ────────────────────────────────────
const u = (id, w = 1200) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=80`;

export const remote = { 
  // Heroes / banners 
  farmField:   u("1500382017468-3624e23e91ad", 1600), 
  freshMarket: u("1542838132-92c53300491e", 1400), 
  harvest:     u("1464226184884-fa280b87c399", 1400), 
  delivery:    u("1595246140625-573b715d11dc", 1400), 

  // Empty / informational states
  emptyBasket: u("1518843875459-f738682238a6", 800),
  grow:        u("1523348837708-15d4a09cfac2", 800),
};

// ── Vegetable fallback photography (by common name) ─────────────────────────
export const vegetableImages = {
  carrot:  u("1447175008436-054170c2e979", 800),
  tomato:  u("1592924357228-91a4daadcfea", 800),
  cabbage: u("1594282486552-05b4d80fbb9f", 800),
  potato:  u("1518977676601-b53f82aba655", 800),
  onion:   u("1508747703725-719777637510", 800),
  leek:    u("1587734205368-c532fee036e4", 800),
  beans:   u("1567371527101-6b4f1f8c5f6b", 800),
  default: u("1542838132-92c53300491e", 800),
};

// Pick a vegetable image URL from a free-text name.
export function vegetableImage(name = "") {
  const n = String(name).toLowerCase();
  if (n.includes("carrot"))  return vegetableImages.carrot;
  if (n.includes("tomato"))  return vegetableImages.tomato;
  if (n.includes("cabbage")) return vegetableImages.cabbage;
  if (n.includes("potato"))  return vegetableImages.potato;
  if (n.includes("onion"))   return vegetableImages.onion;
  if (n.includes("leek"))    return vegetableImages.leek;
  if (n.includes("bean"))    return vegetableImages.beans;
  return vegetableImages.default;
}

export default { local, remote, vegetableImages, vegetableImage };
