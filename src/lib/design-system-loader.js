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
    const props = Object.entries(def.props || {})
      .map(([k, v]) => `    - ${k} (${v.type}${v.required ? ', required' : ''}): ${v.description || (Array.isArray(v.values) ? v.values.join(' | ') : '')}`)
      .join('\n');

    const visualizers = def.visualizers
      ? '\n  Visualizers:\n' + Object.entries(def.visualizers)
          .map(([k, v]) => `    - "${k}": ${v}`)
          .join('\n')
      : '';

    const constraints = def.constraints
      ? '\n  Constraints: ' + Object.values(def.constraints).join('. ')
      : '';

    return `Component: "${id}"
  Description: ${def.description}
  Variants: ${(def.variants || []).join(', ')}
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
