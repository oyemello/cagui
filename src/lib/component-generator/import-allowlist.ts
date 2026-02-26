// lib/component-generator/import-allowlist.js
// Single source of truth for what AI-generated components are allowed to import.
// Any import not in this list causes the transpiler to reject the generated code.

export const ALLOWED_IMPORTS = new Set([
  'react',
  'recharts',
  '@/components/ui/card',
  '@/components/ui/badge',
  '@/components/ui/button',
  '@/components/ui/separator',
  '@/components/ui/progress',
  '@/components/ui/tabs',
  '@/components/ui/tooltip',
  '@/components/ui/skeleton',
  '@/components/ui/chart',
  '@/lib/utils',
  'lucide-react',
]);

// Identifiers that must never appear in generated code (AST-level check)
export const FORBIDDEN_IDENTIFIERS = new Set([
  'eval',
  'Function',
  'fetch',
  'XMLHttpRequest',
  'WebSocket',
  'EventSource',
  'setTimeout',
  'setInterval',
  'setImmediate',
  'clearTimeout',
  'clearInterval',
  'localStorage',
  'sessionStorage',
  'indexedDB',
  'navigator',
  'location',
  '__proto__',
  '__defineGetter__',
  '__defineSetter__',
]);

// Node.js built-in modules — always forbidden
export const FORBIDDEN_MODULES = new Set([
  'fs', 'path', 'os', 'crypto', 'http', 'https', 'net', 'tls',
  'child_process', 'cluster', 'worker_threads', 'stream', 'buffer',
  'events', 'url', 'util', 'querystring', 'dns', 'readline',
  'process', 'module', 'require',
]);
