import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { FlatCompat } from "@eslint/eslintrc";

const compat = new FlatCompat({
  baseDirectory: dirname(fileURLToPath(import.meta.url)),
});

const eslintConfig = [
  { ignores: [".next/**", "node_modules/**", "next-env.d.ts"] },
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  {
    // Remaining <img> tags show user-uploaded Supabase images and local blob
    // previews, which next/image cannot optimize without a fixed remote host.
    rules: { "@next/next/no-img-element": "off" },
  },
];
export default eslintConfig;
