/** @type {import('next').NextConfig} */
const nextConfig = {
  // Increase body size limit for Base64 panorama images (can be 5-10MB+)
  serverExternalPackages: [],
  experimental: {
    serverActions: {
      bodySizeLimit: '20mb',
    },
  },
};

export default nextConfig;
