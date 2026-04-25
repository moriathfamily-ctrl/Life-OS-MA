/** @type {import('next').NextConfig} */
const nextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
  allowedDevOrigins: [
    '*.replit.dev',
    '*.repl.co',
    '*.janeway.replit.dev',
    '*.spock.replit.dev',
    '*.worf.replit.dev',
    '*.kirk.replit.dev',
    '*.picard.replit.dev',
    process.env.REPLIT_DEV_DOMAIN,
  ].filter(Boolean),
}

export default nextConfig
