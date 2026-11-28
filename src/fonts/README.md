# Fonts

The site's fonts are kept here so the build does not have to download them.
They are loaded in `src/app/layout.tsx` (every page) and `src/app/blog/layout.tsx` (blog only).

| File | Font | Used for |
| --- | --- | --- |
| `jersey-25.woff2` | Jersey 25 | Pixel headings, labels and buttons |
| `nunito.woff2` | Nunito, weights 200 to 1000 | Body text |
| `source-serif-4.woff2`, `source-serif-4-italic.woff2` | Source Serif 4, weights 200 to 900 | Blog articles |
| `jetbrains-mono.woff2` | JetBrains Mono, weights 400 to 800 | Code |

Each file holds only the Latin letters (English and Western European accents).
Any other character falls back to a font on the reader's device.

All four fonts are published under the SIL Open Font License 1.1
(https://openfontlicense.org), which allows bundling and serving them.
The files are the Latin subsets served by Google Fonts (https://fonts.google.com).
