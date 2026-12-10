import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/index.ts'],
  format: ['esm', 'cjs'],
  // Inline ci-core's types too: it is private, so a published .d.ts must not import it.
  dts: { resolve: [/@nohotfix\/ci-core/] },
  clean: true,
  sourcemap: true,
  target: 'node20',
  // Bundle the private shared core INTO the reporter (customers install one package).
  noExternal: [/@nohotfix\/ci-core/],
  // Never bundle the runner — it is the consumer's peer dependency.
  external: ['vitest', 'vitest/node', 'vitest/config', 'vitest/reporters'],
});
