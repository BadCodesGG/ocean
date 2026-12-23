import type { NextConfig } from "next";
import { stationRedirects } from "./src/lib/stations";

const nextConfig: NextConfig = {
  // The badge sits where the scene's label goes.
  devIndicators: false,
  // Only badcodes.dev and its subdomains may frame the site (the portfolio embeds it, click to load,
  // on its project page); every other site is refused.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [{ key: "Content-Security-Policy", value: "frame-ancestors 'self' https://badcodes.dev https://*.badcodes.dev" }],
      },
      {
        // The same deployment also answers on its *.vercel.app aliases. Those copies stay out of
        // search results, so the custom domain is the only one a crawler indexes.
        source: "/:path*",
        missing: [{ type: "host", value: "ocean.badcodes.dev" }],
        headers: [{ key: "X-Robots-Tag", value: "noindex" }],
      },
    ];
  },
  async redirects() {
    return stationRedirects();
  },
  // An array is Next's afterFiles list: checked after the app's own routes, so /llms.txt,
  // /llms-full.txt and /robots.txt still win, and before the [station] pages.
  async rewrites() {
    return [
      // The IndexNow key file: an IndexNow key is 8 to 128 letters, digits or dashes.
      { source: "/:key([A-Za-z0-9-]{8,128}).txt", destination: "/indexnow/:key" },
    ];
  },
};

export default nextConfig;
