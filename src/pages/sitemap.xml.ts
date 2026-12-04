import type { APIRoute } from "astro";
import { getCollection } from "astro:content";
import { siteUrl } from "../lib/site";

export const prerender = true;

export const GET: APIRoute = async () => {
  const staticPaths = ["", "about/", "research/", "projects/", "articles/", "credentials/", "events/", "cv/", "consulting/", "collaboration/", "contact/"];
  const collections = await Promise.all([
    getCollection("projects"),
    getCollection("publications"),
    getCollection("credentials"),
    getCollection("articles", ({ data }) => data.status === "published")
  ]);
  const dynamicPaths = [
    ...collections[0].map(({ id }) => `projects/${id}/`),
    ...collections[1].map(({ id }) => `publications/${id}/`),
    ...collections[2].map(({ id }) => `credentials/${id}/`),
    ...collections[3].map(({ id }) => `articles/${id}/`)
  ];
  const urls = [...staticPaths, ...dynamicPaths]
    .map((path) => `<url><loc>${new URL(path, `${siteUrl}/`).toString()}</loc></url>`)
    .join("");
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`, {
    headers: { "Content-Type": "application/xml; charset=utf-8" }
  });
};
