// Runs the factory's smoke test of the levels against the sandbox's real federation
// build (npm run build:levels first). The test file comes from the factory's sensors.
export default {
  testDir: 'node_modules/@factory/sensors',
  testMatch: 'smoke-levels.spec.mjs',
  use: { browserName: 'chromium' },
  webServer: { command: 'node scripts/serve-levels.mjs', url: 'http://localhost:4200', reuseExistingServer: true, timeout: 30_000 },
};
