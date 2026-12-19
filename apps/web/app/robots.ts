import type { MetadataRoute } from "next";

/** Portfolio demo of a made-up hotel: no crawler may index any page. */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", disallow: "/" } };
}
