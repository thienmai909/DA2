import type { NextConfig } from 'next';

const api = process.env.API_URL ?? 'http://127.0.0.1:4000';

const config: NextConfig = {
  // Ảnh minh họa cho các mẫu giao diện
  images: { remotePatterns: [{ protocol: 'https', hostname: 'images.unsplash.com' }] },
  // Trình duyệt chỉ gọi /api cùng tên miền với web, nên cookie đăng nhập luôn là cookie nội bộ.
  rewrites: async () => [{ source: '/api/:path*', destination: `${api}/api/:path*` }],
};
export default config;
