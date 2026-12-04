export const name = "Samuel Asamoah Tekyi";
export const description =
  "Researcher and practitioner working across data science, AI governance and intelligent data systems.";
export const siteUrl = "https://Stekyi.github.io/asamoahtekyi";
export const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");
export const pathFor = (path = "") => {
  const clean = path.replace(/^\/+|\/+$/g, "");
  const isFile = /\.[^/]+$/.test(clean);
  return `${basePath}/${clean}${clean && !isFile ? "/" : ""}`;
};
export const links = {
  orcid: "https://orcid.org/0009-0007-7410-3618",
  linkedin: "https://www.linkedin.com/in/asamoahtekyi/",
  github: "https://github.com/Stekyi",
  email: "Samueltekyi@gmail.com"
};
export const externalProfiles = [
  { label: "ORCID", href: links.orcid, mark: "iD" },
  { label: "LinkedIn", href: links.linkedin, mark: "in" },
  { label: "GitHub", href: links.github, mark: "⌘" }
];
