# Geode

![The stone of x⁵ − x − 1 beside the title, Solve any polynomial by counting polygons](assets/og.png)

**[prathammukewar.github.io/geode](https://prathammukewar.github.io/geode/)**

Type a polynomial equation and Geode finds its roots by counting the ways to
cut up polygons. For x⁵ − x − 1 = 0, which no formula with roots and powers can
solve, three passes from the starting guess 1.2 give 956 correct digits.

The series behind it was published by N. J. Wildberger and Dean Rubine in 2025.
I wrote one follow-up paper on it and co-wrote another with Rubine, and this is
the version you can use.

## What the picture shows

Every equation gets its own stone. Each point of the disc is a starting guess in
the complex plane, and its colour is the root the series reaches from there. Each
bright line inward is worth about one more correct digit per pass. The grey rock
is where the series blows up.

The edges are exact. Adding up the pictures polygon by polygon is the same as
expanding the inverse function of p around p(a), so the sum converges when 0 is
closer to p(a) than the nearest branch point. `makeMap` in `js/solver.js` finds
that branch point by following the curve from the starting guess.

## Things to try

- `x^3 = 2x + 5` from 2, with the biggest polygon set to 2. That is Newton's
  method on the example Newton used, and the correct digits double each pass.
  Set it to 10 and they grow tenfold.
- `8x^3 - 6x + 1 = 0`, where one of the roots is sin 10°.
- `(x-1)^2(x+3) = 0`. The series can't work at a repeated root, so the page
  divides the extra copy out first.
- Click in the grey and read the table to see what blowing up looks like.
- Save the stone of any equation as a picture, or share a link that opens on it.

## Run it

There is no build step and nothing to install.

```
python3 -m http.server 8000
```

Then open http://localhost:8000. The tests need Node:

```
node test/test.mjs
```

They check each claim on the page a second way. The picture counts are compared
with the closed formula, the digits of √2 with an integer square root, the
stone's edges with the measured growth of the series on 400 random equations, and
the three-shape Geode with the values printed in arXiv:2508.10245.

## Put a figure on your own page

```html
<iframe src="https://prathammukewar.github.io/geode/?embed=explorer"
        width="100%" height="640" style="border:0"
        title="Geode: count the pictures"></iframe>
```

`explorer` can be swapped for `solve`, `ledger`, `series-plate`, `paneling`,
`identity`, `central`, `powers`, `words` or `geode`.

## Files

| Path | What it does |
|---|---|
| `js/subdigons.js` | cuts polygons, counts them, and builds the Geode |
| `js/poly.js` | reads a typed equation into exact fractions |
| `js/solver.js` | the series, where it converges, and the big-integer digits |
| `js/stone.js` | samples and paints the stone |
| `js/solve.js` | the solver at the top of the page |
| `js/pictures.js`, `paneling.js`, `identity.js`, `powers.js`, `words.js`, `array.js` | one figure each |
| `js/viz.js`, `text.js`, `dom.js`, `tips.js`, `app.js` | drawing, number formatting, and page wiring |
| `extension/` | a new-tab page for Chrome with one picture a day |
| `tools/icons.mjs` | draws the icons from the stone |
| `build.mjs` | writes a single-file copy to `dist/` |

## Papers

- N. J. Wildberger and Dean Rubine, *A Hyper-Catalan Series Solution to
  Polynomial Equations, and the Geode*, The American Mathematical Monthly 132:5
  (2025). [doi:10.1080/00029890.2025.2460966](https://doi.org/10.1080/00029890.2025.2460966)
- Pratham Mukewar, *Finite Interpretations of a Hyper-Catalan Series Solution to
  Polynomial Equations and Visualizations*, Journal of Student Research.
  [arXiv:2507.20003](https://arxiv.org/abs/2507.20003)
- Dean Rubine and Pratham Mukewar, *Finite Interpretation of the Hyper-Catalan
  Series Zero and its Powers*, submitted to Involve.
  [arXiv:2508.06739](https://arxiv.org/abs/2508.06739)

MIT license.
