import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Lets a local production build run next to `next dev` without sharing .next.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  images: {
    formats: ["image/avif", "image/webp"],
    deviceSizes: [390, 640, 828, 1080, 1280, 1600, 1920, 2560],
    qualities: [40, 75],
    minimumCacheTTL: 60 * 60 * 24 * 30,
  },
  experimental: {
    optimizeCss: true,
    optimizePackageImports: ["simple-icons"],
  },
  compiler: {
    // Errors stay, so a failed email still shows up in the server log. So does the note in the browser's console.
    removeConsole: process.env.NODE_ENV === "production" ? { exclude: ["error", "info"] } : false,
  },
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          // No other site may put these pages in a frame.
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "microphone=(), camera=(), geolocation=(), payment=(), usb=()" },
        ],
      },
    ];
  },
  async redirects() {
    // Pages from earlier versions of the site, which search engines and old links still point to.
    return [
      { source: "/projects", destination: "/work", permanent: true },
      { source: "/experience", destination: "/about", permanent: true },
      { source: "/how-i-work", destination: "/about", permanent: true },
      { source: "/play", destination: "/lab", permanent: true },
      { source: "/upwork/play", destination: "/upwork/lab", permanent: true },
      { source: "/talk", destination: "/#ask", permanent: false },
      { source: "/chat", destination: "/#ask", permanent: false },
    ];
  },
};

export default nextConfig;
