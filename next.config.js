/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "**" },
      { protocol: "http", hostname: "**" },
    ],
  },
  // Packages that should be required at runtime instead of bundled by webpack.
  // The neo4j / redis adapters are env-gated and optional — keep them
  // external so the build doesn't require the packages to be installed.
  serverExternalPackages: [
    "@prisma/client",
    "bcryptjs",
    "neo4j-driver",
    "redis",
  ],
  webpack: (config) => {
    // Hint to webpack that optional storage packages may be absent.
    config.externals = config.externals || [];
    config.externals.push({ "neo4j-driver": "commonjs neo4j-driver", redis: "commonjs redis" });
    return config;
  },
};

module.exports = nextConfig;
