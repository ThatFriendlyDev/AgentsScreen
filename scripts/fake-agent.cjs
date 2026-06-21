// Prints themed, colored "agent" output then idles (stays running) so the
// Sphere capture shows realistic live terminal cards. Arg = theme key.
const C = (n, t) => `\x1b[${n}m${t}\x1b[0m`
const G = (t) => C(32, t) // green
const Y = (t) => C(33, t) // yellow
const Cy = (t) => C(36, t) // cyan
const R = (t) => C(31, t) // red
const W = (t) => t // white
const D = (t) => C(90, t) // dim

const THEMES = {
  api: [
    Cy('› refactoring src/services/auth.ts'),
    W('Analyzing 128 call sites…'),
    G('✓ Extracted SessionService'),
    Y('⚠ 2 TODOs left in tokens.ts'),
    G('✓ 42 tests passed'),
    D('› waiting for next task…')
  ],
  web: [
    Cy('› vite build --mode production'),
    W('Bundling 312 modules…'),
    G('✓ build complete in 4.2s'),
    Y('⚠ chunk > 500kB: vendor.js'),
    D('› watching for changes…')
  ],
  docs: [
    Cy('› generating API reference'),
    W('Parsing 64 TSDoc blocks…'),
    G('✓ wrote docs/api.md'),
    D('› idle')
  ],
  deploy: [
    Cy('› terraform apply'),
    W('Planning 7 resources…'),
    Y('~ updating ecs_service'),
    G('✓ deploy succeeded (prod)'),
    D('› monitoring rollout…')
  ],
  research: [
    Cy('› searching codebase for retries'),
    W('Indexing 1,204 files…'),
    G('✓ found 9 candidates'),
    D('› summarizing findings…')
  ],
  review: [
    Cy('› reviewing PR #482'),
    W('Diffing 14 files…'),
    R('✗ possible null deref: cart.ts:88'),
    Y('⚠ missing test for refund path'),
    D('› awaiting author reply')
  ],
  tests: [
    Cy('› jest --runInBand'),
    W('Running 318 tests…'),
    G('✓ 311 passed'),
    R('✗ 2 failed (flaky)'),
    Y('⚠ 5 skipped'),
    D('› re-running failures…')
  ],
  etl: [
    Cy('› processing events stream'),
    W('Batched 24,910 rows…'),
    G('✓ upserted to warehouse'),
    Y('⚠ 12 rows quarantined'),
    D('› polling queue…')
  ]
}

const lines = THEMES[process.argv[2]] || THEMES.api
for (const l of lines) console.log(l)
// keep the process alive so the session stays "running/active"
setInterval(() => {}, 60000)
