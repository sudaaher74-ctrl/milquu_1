import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Tests run against today's date, which may be before the launch.
  test: { env: { FIRST_DELIVERY_DATE: '2020-01-01' } }
});
