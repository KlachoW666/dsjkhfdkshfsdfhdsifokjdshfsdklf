import path from 'node:path';
const config = {
  distDir: process.env.NEXT_BUILD_DIR || '.next',
  outputFileTracingRoot: path.resolve(process.cwd()),
  serverExternalPackages: ['node:sqlite'],
  poweredByHeader: false,
  devIndicators: false,
  async headers() {
    return [{ source: '/:path*', headers: [
      { key: 'X-Frame-Options', value: 'DENY' },
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'Referrer-Policy', value: 'same-origin' }
    ] }];
  }
};
export default config;
