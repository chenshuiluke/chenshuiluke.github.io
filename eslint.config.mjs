// The linter's settings. The linter reads the code and complains about
// mistakes and about code that breaks this project's style rules. Run it with
// `npm run lint`. The deploy runs it too, and stops if it finds anything.
import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";

// This project's own rules. Their aim is code that someone new to programming
// can read: one idea per line, nothing clever, nothing long.
const plainCodeRules = {
  // Always put { } round the body of an if, for or while, even a one-line body.
  curly: ["error", "all"],
  // No `a ? b : c ? d : e`. Use if / else.
  "no-nested-ternary": "error",
  // One statement on each line.
  "max-statements-per-line": ["error", { max: 1 }],
  // One variable in each declaration: not `let a = 0, b = 0;`.
  "one-var": ["error", "never"],
  // No bit operators (<<, >>, |, &, ^, ~). src/lib/pixel-art.ts is excused, below.
  "no-bitwise": "error",
  // Compare with === and !==, which never surprise. Not == and !=.
  eqeqeq: "error",
  // Names are whole words. The only one-letter names allowed are x and y (positions), i (a counter) and t (a 0-to-1 fraction).
  // (Names inside an object, like the `a` in { a: PostLink }, are not checked: some are fixed by HTML.)
  "id-length": ["error", { min: 2, exceptions: ["x", "y", "i", "t"], properties: "never" }],
  // No file longer than 300 lines of code. Comments and blank lines are not counted.
  "max-lines": ["error", { max: 300, skipBlankLines: true, skipComments: true }],
  // No function longer than 60 lines of code.
  "max-lines-per-function": ["error", { max: 60, skipBlankLines: true, skipComments: true }],
};

export default defineConfig([
  ...nextVitals,
  globalIgnores([".next/**", "out/**", ".velite/**", "next-env.d.ts"]),
  { rules: plainCodeRules },
  {
    // Components are mostly page layout, which is long but flat: one tag
    // after another, with no logic to follow. They get a higher limit.
    files: ["**/*.tsx"],
    rules: {
      "max-lines-per-function": ["error", { max: 110, skipBlankLines: true, skipComments: true }],
    },
  },
  {
    // The one file where bit operators are allowed. It explains each use.
    files: ["src/lib/pixel-art.ts"],
    rules: { "no-bitwise": "off" },
  },
]);
