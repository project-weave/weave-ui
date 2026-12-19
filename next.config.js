const apiOrigin = process.env.WEAVE_API_ORIGIN || "https://weave-api.fly.dev";

/** @type {import('next').NextConfig} */
const nextConfig = {
  async rewrites() {
    return [
      {
        destination: `${new URL(apiOrigin).origin}/:path*`,
        source: "/api/:path*"
      }
    ];
  }
};

module.exports = nextConfig;
