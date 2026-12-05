import type { NextConfig } from "next";

function getR2RemotePatterns(): NonNullable<NextConfig["images"]>["remotePatterns"] {
  const patterns: NonNullable<NextConfig["images"]>["remotePatterns"] = [
    {
      protocol: "https",
      hostname: "**.r2.dev",
      port: "",
      pathname: "/**",
    },
    {
      protocol: "https",
      hostname: "**.r2.cloudflarestorage.com",
      port: "",
      pathname: "/**",
    },
    {
      // Kept for backward compatibility with any previously uploaded legacy images
      protocol: "https",
      hostname: "**.supabase.co",
      port: "",
      pathname: "/storage/v1/object/public/**",
    },
  ];

  const r2PublicUrl = (process.env.R2_PUBLIC_URL || process.env.NEXT_PUBLIC_R2_PUBLIC_URL || "")
    .replace(/^['"]|['"]$/g, "")
    .trim();

  if (r2PublicUrl) {
    try {
      const parsed = new URL(
        r2PublicUrl.startsWith("http") ? r2PublicUrl : `https://${r2PublicUrl}`
      );
      patterns.unshift({
        protocol: parsed.protocol.replace(":", "") as "https" | "http",
        hostname: parsed.hostname,
        port: parsed.port || "",
        pathname: "/**",
      });
    } catch {
      // Ignore malformed custom R2 public URL
    }
  }

  return patterns;
}

const nextConfig: NextConfig = {
  eslint: {
    // eslint-config-next has flat config compatibility issues; lint separately via `npm run lint`
    ignoreDuringBuilds: true,
  },
  images: {
    // Serve R2 and static images directly without requiring Sharp or a Cloudflare Images binding;
    // works identically on Cloudflare Workers and Vercel.
    unoptimized: true,
    remotePatterns: getR2RemotePatterns(),
  },
};

export default nextConfig;
