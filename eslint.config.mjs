import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([".next/**", "out/**", "build/**", "public/port510/**", ".port510/**", "test-results/**", "playwright-report/**", "next-env.d.ts"]),
]);

export default eslintConfig;
