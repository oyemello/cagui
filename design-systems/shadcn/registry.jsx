// design-systems/shadcn/registry.jsx
// Maps static componentId strings to real React components.
// Only sprint-board and confluence-summary are static — everything else is generated at runtime.

import { SprintBoard } from './components/SprintBoard';
import { ConfluenceSummary } from './components/ConfluenceSummary';

export const registry = {
  'sprint-board': SprintBoard,
  'confluence-summary': ConfluenceSummary,
};
