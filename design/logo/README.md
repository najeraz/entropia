# Logo

Source files for the Entropía logo.

| Type | What it is | File |
|------|------------|------|
| Icon | Flat «E»: horizontal bands shifted like a glitch, cyan accent above and pink below. Space Grotesk SemiBold outlined, no font needed. Used for the extension icons, the panel button and the store tile | [icon.svg](icon/2d/icon.svg) |
| Wordmark | «Entropía» in one line: particles inside a constant-width band (rising entropy). Used for the store tile and the web page | [linea-1.svg](wordmark/2d/linea-1.svg) |

The scripts in [wordmark/2d](wordmark/2d) (`gen.py`, `lines.py`, `entropies.py`) generate the wordmark options; `linea-1` comes from `lines.py`.

The 16/32/48/128 px exports and the 440x280 store tile are generated from `icon/2d/icon.svg` by `npm run store-assets` (see docs/store/README.md).

Earlier 3D (Blender) prism concepts for the icon and the wordmark were removed from this tree because the final logo is flat. They remain in the git history before this change.
