// lib/component-generator/transpiler.js
// Transpiles AI-generated JSX to plain JS, with a security validation pass first.
// Uses Babel with a custom AST plugin that enforces the import allowlist
// and blocks forbidden identifiers/globals.

import * as babel from '@babel/core';
import transformReactJsx from '@babel/plugin-transform-react-jsx';
import transformModulesCjs from '@babel/plugin-transform-modules-commonjs';
import { ALLOWED_IMPORTS, FORBIDDEN_IDENTIFIERS, FORBIDDEN_MODULES } from './import-allowlist.js';

// Custom Babel plugin that walks the AST and rejects violations
function securityPlugin() {
  return {
    name: 'cagui-security',
    visitor: {
      // Block non-allowlisted imports
      ImportDeclaration(nodePath) {
        const source = nodePath.node.source.value;

        // Check forbidden Node modules
        if (FORBIDDEN_MODULES.has(source)) {
          throw new Error(`Security violation: import of forbidden module "${source}"`);
        }

        // Check against allowlist
        // Allow exact matches and wildcard sub-path matches (e.g. '@/components/ui/card')
        const allowed = [...ALLOWED_IMPORTS].some(allowed => {
          if (allowed === source) return true;
          // Allow any sub-path under @/components/ui/ and lucide-react
          if (allowed === '@/components/ui/*' && source.startsWith('@/components/ui/')) return true;
          return false;
        });

        if (!allowed) {
          throw new Error(`Security violation: import of non-allowlisted module "${source}"`);
        }
      },

      // Block dynamic import() with non-literal argument
      // Note: we do NOT block require() — Babel's CJS transform emits require() calls
      // for every import statement, and our _require() shim intercepts them at runtime.
      CallExpression(nodePath) {
        const callee = nodePath.node.callee;
        // Block dynamic import() with non-literal argument
        if (callee.type === 'Import') {
          const arg = nodePath.node.arguments[0];
          if (!arg || arg.type !== 'StringLiteral') {
            throw new Error('Security violation: dynamic import() with non-literal argument');
          }
        }
      },

      // Block access to forbidden globals and window.* / document.* / process.*
      MemberExpression(nodePath) {
        const obj = nodePath.node.object;
        if (obj.type === 'Identifier') {
          const forbidden = ['window', 'document', 'process', 'global', 'globalThis', 'self'];
          if (forbidden.includes(obj.name)) {
            throw new Error(`Security violation: access to "${obj.name}" is not allowed`);
          }
        }
      },

      // Block forbidden identifiers used as expressions
      Identifier(nodePath) {
        // Only check when the identifier is being used as a standalone reference,
        // not as a property key or in import/export declarations
        const { parent } = nodePath;
        const isPropertyKey = parent.type === 'MemberExpression' && parent.property === nodePath.node && !parent.computed;
        const isObjectKey = parent.type === 'ObjectProperty' && parent.key === nodePath.node && !parent.computed;
        const isImportSpecifier = parent.type === 'ImportSpecifier' || parent.type === 'ImportDefaultSpecifier';
        const isExportSpecifier = parent.type === 'ExportSpecifier';

        if (!isPropertyKey && !isObjectKey && !isImportSpecifier && !isExportSpecifier) {
          if (FORBIDDEN_IDENTIFIERS.has(nodePath.node.name)) {
            throw new Error(`Security violation: use of forbidden identifier "${nodePath.node.name}"`);
          }
        }
      },

      // Block string literals that look like URLs or absolute paths
      StringLiteral(nodePath) {
        const val = nodePath.node.value;
        const { parent } = nodePath;
        // Only check string literals that aren't import sources (those are handled above)
        if (parent.type !== 'ImportDeclaration') {
          if (/^https?:\/\//i.test(val) || /^\/\/((?![@])[^/])/.test(val)) {
            throw new Error(`Security violation: URL-like string literal "${val.slice(0, 60)}"`);
          }
        }
      },
    },
  };
}

/**
 * Transpile AI-generated JSX source code to plain JavaScript.
 * Throws if the code contains security violations.
 *
 * @param {string} sourceCode - Raw JSX source from the AI
 * @returns {string} Compiled JavaScript module code
 */
export function transpileComponent(sourceCode) {
  // Do NOT strip imports before Babel. Let @babel/plugin-transform-modules-commonjs
  // convert them to require() calls with proper named-export destructuring:
  //   import { Card } from '@/components/ui/card'
  //   → var _card = require('@/components/ui/card'); var Card = _card.Card;
  // Our _require() shim then resolves the module from INJECTED_DEPS at runtime.

  let result;
  try {
    result = babel.transformSync(sourceCode, {
      filename: 'generated-component.jsx',
      presets: [],
      plugins: [
        securityPlugin,
        [transformReactJsx, { runtime: 'classic' }],
        [transformModulesCjs, { strict: false }],
      ],
      parserOpts: {
        plugins: ['jsx'],
      },
      generatorOpts: {
        compact: false,
      },
    });
  } catch (err) {
    // Re-throw with a clean message
    throw new Error(`Component transpilation failed: ${err.message}`);
  }

  if (!result || !result.code) {
    throw new Error('Component transpilation produced no output');
  }

  // buildEsmModule already imports React at the top via ESM — don't prepend
  // a second var React = require('react') or the browser throws
  // "Identifier 'React' has already been declared"
  const factoryBody = buildFactoryBody(result.code);

  return factoryBody;
}

/**
 * Converts the Babel CommonJS output into an ESM module the browser can import().
 * We inline the React/Recharts/shadcn dependencies as browser-resolvable imports
 * by rewriting the require() calls back to import statements.
 *
 * This is a lightweight rewrite — not a full bundler. It handles the specific
 * pattern Babel emits: `var _react = require('react')` etc.
 */
/**
 * Wraps Babel CJS output into a factory function string.
 * The browser evaluates it via new Function('React','Recharts','LucideReact', body)
 * so no import statements are needed — dependencies are injected as arguments.
 *
 * Returned string is the raw function body (no "function" wrapper),
 * ready to be passed as the last argument to new Function(...argNames, body).
 */
function buildFactoryBody(cjsCode) {
  // Replace require() calls with _require() which reads from the injected __deps__ map
  const shimmedCode = cjsCode.replace(/require\(/g, '_require(');

  // The factory receives a single __deps__ object keyed by module path.
  // new Function('__deps__', body) is called with INJECTED_DEPS from GeneratedComponentLoader.
  return `
// __deps__ is the full dependency map injected by GeneratedComponentLoader
function _require(mod) {
  if (__deps__[mod]) return __deps__[mod];
  throw new Error('Module "' + mod + '" is not available in generated components');
}

// Bring React into scope directly (needed by classic JSX runtime: React.createElement)
var React = __deps__['react'];

// Simulate CommonJS exports object
var exports = {};
var module = { exports: exports };

${shimmedCode}

// Return the default export
return (module.exports && module.exports.default)
  ? module.exports.default
  : (exports.default || Object.values(exports).find(function(v){ return typeof v === 'function'; }) || null);
`.trim();
}
