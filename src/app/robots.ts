import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/ogretmen", "/ogretmen/", "/admin", "/admin/", "/api", "/api/"],
      },
    ],
  };
}
