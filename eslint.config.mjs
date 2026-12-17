import { FlatCompat } from "@eslint/eslintrc";
const compat = new FlatCompat({ baseDirectory: import.meta.dirname });
export default [
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  { rules: { "@next/next/no-img-element": "off", "react/no-unescaped-entities": "off", "@next/next/no-html-link-for-pages": "off" } },
  { ignores: [".next/**", "node_modules/**", "next-env.d.ts"] },
];
