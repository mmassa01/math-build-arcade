# Browser review fixtures

These are developer-only test surfaces, not student pages. They exercise real game controls and can type known answers into test-origin practice. They are deliberately excluded from the public static distribution.

For a local Sites review, temporarily place the matching HTML and module pair at the root of dist, start the supported preview, and open review-qa.html. Remove those temporary copies before packaging. The review bench covers all ten games at desktop, phone, iPad and short-landscape sizes, and records actual DOM geometry. Keep all game-file writers paused during a sweep because live reload resets the bench.

The geometry batch checks the Round 2 card layout twice at every size:

- **While playing:** the live card is visible and on screen, and so are the answer box and the keypad. The Cleared and Practice piles match each other, sit level, and are no larger than the live card. On screens 600 px tall or less, a narrow card area drops both piles (see `dist/number-entry.css`), so hidden piles pass there and only there.
- **While paused:** the live problem is hidden behind the pause cover, and the answer box and keypad cannot be used. A miss correction that has already been answered (the 1.5 s hold) may stay readable.

The bench waits for a correction to clear before it measures. A demo match that ends during a sweep starts again: Ping-Pong's ends after about 13 seconds. A sweep is not part of `node tests/release-gate.cjs`. Run it by hand when the card, the piles or pause change.

The Type correct and Type wrong buttons parse rendered math and use the real numeric input. The power-shot capture watches the actual rally label. No hidden engine answers or direct score modifications are used. Never run scripted practice against a real student's browser save.

The typing fixture tests all ten actual pages through their input controls. Native GPU visual review remains a separate target-device check.
