import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

const article = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/articles" }),
  schema: z.object({
    title: z.string(),
    subtitle: z.string().optional(),
    date: z.coerce.date().optional(),
    updated: z.coerce.date().optional(),
    author: z.string().default("Samuel Asamoah Tekyi"),
    type: z.string().default("Research note"),
    category: z.string().optional(),
    tags: z.array(z.string()).default([]),
    abstract: z.string().optional(),
    featured: z.boolean().default(false),
    status: z.enum(["draft", "published"]).default("draft"),
    cover: z.string().optional(),
    coverAlt: z.string().optional(),
    references: z.array(z.object({ label: z.string(), url: z.string().url().optional() })).default([])
  })
});

const project = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/projects" }),
  schema: z.object({
    title: z.string(),
    year: z.string().optional(),
    status: z.string().default("Completed"),
    summary: z.string(),
    area: z.string(),
    methods: z.array(z.string()).default([]),
    technologies: z.array(z.string()).default([]),
    outcomes: z.array(z.string()).default([]),
    organisation: z.string().optional(),
    github: z.string().url().optional(),
    paper: z.string().url().optional(),
    demo: z.string().url().optional(),
    pdf: z.string().optional(),
    doi: z.string().optional(),
    featured: z.boolean().default(false)
  })
});

const publication = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/publications" }),
  schema: z.object({
    title: z.string(),
    authors: z.array(z.string()).default(["Samuel Asamoah Tekyi"]),
    year: z.number().optional(),
    venue: z.string().optional(),
    abstract: z.string().optional(),
    keywords: z.array(z.string()).default([]),
    type: z.string().default("Working paper"),
    status: z.string().default("In preparation"),
    doi: z.string().optional(),
    pdf: z.string().optional(),
    preprint: z.string().optional(),
    github: z.string().url().optional(),
    citation: z.string().optional(),
    bibtex: z.string().optional()
  })
});

const credential = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/credentials" }),
  schema: z.object({
    name: z.string(),
    issuer: z.string().optional(),
    year: z.number().optional(),
    category: z.string().default("Other"),
    credentialId: z.string().optional(),
    verificationUrl: z.string().url().optional(),
    skills: z.array(z.string()).default([]),
    expiry: z.string().optional(),
    featured: z.boolean().default(false)
  })
});

const event = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/events" }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    location: z.string().optional(),
    summary: z.string(),
    photos: z.array(z.object({
      image: z.string(),
      alt: z.string(),
      caption: z.string().optional()
    })).default([]),
    status: z.enum(["draft", "published"]).default("draft")
  })
});

export const collections = { articles: article, projects: project, publications: publication, credentials: credential, events: event };
