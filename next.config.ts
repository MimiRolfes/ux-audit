import type { NextConfig } from "next";

export default {
  serverExternalPackages: ["playwright", "@axe-core/playwright", "axe-core"],
} satisfies NextConfig;
