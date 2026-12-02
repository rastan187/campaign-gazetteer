import type { NextConfig } from "next";

const isGitHubPages = process.env.GITHUB_PAGES === "true";
const repositoryName = "campaign-gazetteer";
const basePath = isGitHubPages ? `/${repositoryName}` : "";

const nextConfig: NextConfig = isGitHubPages
  ? {
      output: "export",
      basePath,
      assetPrefix: basePath,
      trailingSlash: true,
      images: {
        unoptimized: true,
      },
      typescript: {
        tsconfigPath: "./tsconfig.pages.json",
      },
    }
  : {};

nextConfig.env = { NEXT_PUBLIC_SITE_PREFIX: basePath };
// A release checkout may sit beneath another checkout. Keep dependency tracing
// inside the exact candidate being built rather than inferring its parent.
nextConfig.outputFileTracingRoot = process.cwd();

export default nextConfig;
