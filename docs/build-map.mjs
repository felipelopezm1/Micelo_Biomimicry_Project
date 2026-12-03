/**
 * The build map of Micelo_Biomimicry_Project: how it was built, stage by stage. Hephaestus draws it in the armory.
 * Append a stage for every change that adds or reshapes a part (never reorder: nodes and edges
 * point at stages by index), add its parts to `nodes` and its threads to `edges`.
 */
export const sheets = { land: { w: 1600, h: 760 }, port: { w: 520, h: 1810 } };

export const stages = [
  { name: "genesis", short: "genesis", date: "2026-12-03", time: "12:56",
    text: "Brought into the forge from felipelopezm1/Micelo_Biomimicry_Project on 2026-12-03 by felipelopezm1. What was built before this is in the repository's own history.",
    commits: [] },
];

export const regions = [
  { id: "project", name: "Micelo_Biomimicry_Project",
    land: { x: 30, y: 14, w: 1540, h: 730, label: "micelo_biomimicry_project" },
    port: { x: 10, y: 14, w: 500, h: 1780, label: "micelo_biomimicry_project" } },
];

export const nodes = [
  { id: "repo", label: "felipelopezm1/Micelo_Biomimicry_Project", sub: "repository", kind: "service", region: "project", stage: 0, w: 0.3,
    what: "Co-crear una red micelar de comunicación bioinspirada que facilite la conexión, colaboración,  regeneración y resiliencia  de RI3BIOMIMICRY NETWORK, convirtiéndose en un referente y modelo de comunicación para otras organizaciones y proyectos de impacto Bioinspirados." },
  { id: "brain", label: "brain", sub: "memory", kind: "store", region: "project", stage: 0, w: 0.3,
    what: "Skills, docs and the hash-chained trail of every quest." },
];

export const edges = [
  ["repo", "brain", "brain/", 0],
];
