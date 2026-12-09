/** @type {import('next').NextConfig} */
const nextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
  allowedDevOrigins: ["*.agent.cvm.dev", "*.cvm.dev", "127.0.0.1", "localhost"],
  devIndicators: false,
}

export default nextConfig
