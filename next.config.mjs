/** @type {import('next').NextConfig} */
const nextConfig = {
  async headers() {
    // Public link, but search engines must not list it (the pages show people's contact details).
    return [{ source: "/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] }];
  },
};
export default nextConfig;
