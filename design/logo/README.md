# Logo

Blender 4.x scripts (Cycles) that build and render the Entropía logo concepts.
Tracked in KAN-31 (logo/icon work: KAN-21).

The logo is the flat «E» (icon 2D). The wordmark and icon renders are kept as prototypes
(final wordmark renders in `wordmark/concept-2/final/`), not used in the extension or the store.

| Type | Concept | What it is | Script | Preview |
|------|---------|------------|--------|---------|
| Wordmark (prototype) | 1 | Horizontal tourmaline-style crystal with «Entropía» glowing inside, fractured by the facets | [wordmark_concept1.py](wordmark/concept-1/wordmark_concept1.py) | [preview](wordmark/concept-1/preview-50pct.png) |
| Wordmark (prototype) | 2 | Concept 1 with the crystal hidden: no dispersion, no lights, no specular, so only the refraction of «Entropía» shows. Options: 1 almost invisible, 2 invisible, 3 faint edge; with colour (dispersion averaged, so edges stay cyan/pink instead of white): A letters only, B faint edge, C stronger edge | [wordmark_concept2.py](wordmark/concept-2/wordmark_concept2.py) | [1](wordmark/concept-2/preview-option-1-50pct.png) · [2](wordmark/concept-2/preview-option-2-50pct.png) · [3](wordmark/concept-2/preview-option-3-50pct.png) · [A](wordmark/concept-2/preview-color-a-50pct.png) · [B](wordmark/concept-2/preview-color-b-50pct.png) · [C](wordmark/concept-2/preview-color-c-50pct.png) |
| Icon | 2D (chosen) | Flat «E» from the wordmark: horizontal bands shifted like the render, cyan accent above and pink below. Space Grotesk SemiBold outlined, no font needed. The only logo in use: extension icons, panel button, panel header and store tile | [icon.svg](icon/2d/icon.svg) | [icon.svg](icon/2d/icon.svg) |
| Icon (prototype) | 1 | Emerald-cut silhouette with irregular tourmaline-style facets and a glowing «E» inside | [icon_concept1.py](icon/concept-1/icon_concept1.py) | [preview](icon/concept-1/preview-50pct.png) |

## How to render

1. Install Space Grotesk SemiBold (Google Fonts, `static/SpaceGrotesk-SemiBold.ttf`),
   or place the `.ttf` next to the script, or set `FONT_PATH`.
2. In Blender, save a new `.blend` where the PNG should go.
3. Scripting tab > Open > the script > Run Script. The scene is rebuilt from scratch
   (all objects in the current scene are deleted) and the PNG is saved next to the `.blend`.

All tunable parameters (facets, proportions, IOR, text size, light power, resolution)
are at the top of each script, commented in Spanish.

Notes:
- Blender 4.2–4.5 has no native dispersion in the Principled BSDF, so it is simulated
  with three Principled BSDFs at slightly different IORs (turquoise / amber / violet).
- Previews were rendered at 50 % resolution with 256 samples.
- The 16/32/48/128 px exports and the 440x280 store tile are generated from `icon/2d/icon.svg` by `npm run store-assets` (see docs/store/README.md).
