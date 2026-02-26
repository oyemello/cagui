// lib/design-system-loader.js
// Loads the active design system's manifest and registry.
// To swap: set ACTIVE_DESIGN_SYSTEM env var (or change the default below).
// The manifest is used server-side (injected into AI prompts).
// The registry is used client-side (resolves componentId → React component).

import manifest from '../../design-systems/shadcn/manifest.json';

export function getManifest() {
  return manifest;
}

export function getActiveDesignSystemName() {
  return process.env.ACTIVE_DESIGN_SYSTEM || 'shadcn';
}

// Returns a concise string representation of the manifest for AI prompt injection.
// The AI only needs component definitions + composition rules, not the full token spec.
export function buildManifestPrompt() {
  const m = getManifest();
  const components = Object.entries(m.components).map(([id, def]) => {
    const d = def as any;
    const props = Object.entries(d.props || {})
      .map(([k, v]) => `    - ${k} (${(v as any).type}${(v as any).required ? ', required' : ''}): ${(v as any).description || (Array.isArray((v as any).values) ? (v as any).values.join(' | ') : '')}`)
      .join('\n');

    const visualizers = d.visualizers
      ? '\n  Visualizers:\n' + Object.entries(d.visualizers)
          .map(([k, v]) => `    - "${k}": ${v}`)
          .join('\n')
      : '';

    const constraints = d.constraints
      ? '\n  Constraints: ' + Object.values(d.constraints as Record<string, string>).join('. ')
      : '';

    return `Component: "${id}"
  Description: ${d.description}
  Variants: ${(d.variants || []).join(', ')}
  Props:\n${props}${visualizers}${constraints}`;
  }).join('\n\n');

  const layouts = Object.entries(m.layouts)
    .map(([k, v]) => `  - "${k}": ${v}`)
    .join('\n');

  const principles = Object.entries(m.designPrinciples)
    .map(([k, v]) => `  ${k}: ${v}`)
    .join('\n');

  return `## Available Components\n\n${components}\n\n## Layouts\n${layouts}\n\n## Design Principles\n${principles}`;
}
