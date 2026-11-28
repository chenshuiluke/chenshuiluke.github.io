# Fonts

The site's fonts are kept here so the build does not have to download them.
They are loaded in `src/app/layout.tsx` (every page) and `src/app/blog/layout.tsx` (blog only).

"Weight" is how bold the letters are: 400 is normal, 700 is bold. Three of
these files each hold a whole range of weights in one file.

| File | Font | Weights in the file | Weights the site uses | Used for |
| --- | --- | --- | --- | --- |
| `jersey-25.woff2` | Jersey 25 | 400 only | 400 | Pixel headings, labels and buttons |
| `nunito.woff2` | Nunito | 200 to 1000 | 400 to 900 | Body text |
| `source-serif-4.woff2`, `source-serif-4-italic.woff2` | Source Serif 4 | 200 to 900 | 300 to 700 | Blog articles |
| `jetbrains-mono.woff2` | JetBrains Mono | 400 to 800 | 400 to 500 | Code |

Each file holds only the Latin letters (English and Western European accents).
Any other character falls back to a font on the reader's device.

All four fonts are published under the SIL Open Font License 1.1
(https://openfontlicense.org), which allows bundling and serving them.
The files are the Latin subsets served by Google Fonts (https://fonts.google.com).
