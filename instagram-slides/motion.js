/* Each turn advances the foreground by one image. Positions are in frame widths. */
function ease(t, curve) {
  if (curve === "linear" || t <= 0 || t >= 1) return t;
  if (curve === "sine") return (1 - Math.cos(Math.PI * t)) / 2;
  if (curve === "expo") return t < 0.5 ? Math.pow(2, 20 * t - 10) / 2 : 1 - Math.pow(2, 10 - 20 * t) / 2;
  // Expo In Out, cubic-bezier(.87,0,.13,1), measured against the supplied slider.
  let lo = 0,
    hi = 1;
  for (let j = 0; j < 28; j++) {
    const u = (lo + hi) / 2;
    if (2.61 * u * (1 - u) ** 2 + 0.39 * u * u * (1 - u) + u ** 3 < t) lo = u;
    else hi = u;
  }
  const u = (lo + hi) / 2;
  return u * u * (3 - 2 * u);
}
function positions(turn, mode = "focus", curve = "preset", dir = 1, zoom = 1) {
  const index = Math.floor(turn),
    p = ease(turn - index, curve);
  const items = [];
  function card(offset, x, w) {
    items.push({ id: (index + offset + 3) % 3, x: 0.5 + dir * x * zoom, w: w * zoom });
  }
  if (mode === "equal") {
    const w = 0.95 / 3;
    card(-1, (2 * p - 1) * w, w);
    card(0, -p * w, w);
    card(1, (1 - p) * w, w);
  } else {
    const gap = 0.3175;
    card(-1, (p < 0.5 ? p - 1 : p) * gap, 0.45 * (0.7 - 0.3 * Math.min(p, 1 - p)));
    const from = () => card(0, -p * gap, 0.45 * (1 - 0.3 * p));
    const to = () => card(1, (1 - p) * gap, 0.45 * (0.7 + 0.3 * p));
    if (p < 0.5) {
      to();
      from();
    } else {
      from();
      to();
    }
  }
  return items;
}
if (typeof module !== "undefined") module.exports = { positions, ease };
