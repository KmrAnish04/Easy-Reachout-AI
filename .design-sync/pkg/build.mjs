// Builds apps/web/src/components/ui as a package, for /design-sync only.
// Run from the repo root: node .design-sync/pkg/build.mjs
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const pkg = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(pkg, '../..');
const web = path.join(root, 'apps/web');
const ui = path.join(web, 'src/components/ui');
const dist = path.join(pkg, 'dist');
const slash = (p) => p.split(path.sep).join('/');
const fromWeb = createRequire(path.join(web, 'package.json'));
const fromSync = createRequire(path.join(root, '.ds-sync/package.json'));

fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist, { recursive: true });

// The types name @base-ui/react and class-variance-authority: resolve them
// from the web app's own dependencies.
const nm = path.join(pkg, 'node_modules');
if (!fs.existsSync(nm)) {
  fs.symlinkSync(path.join(web, 'node_modules'), nm, 'junction');
}

const files = fs
  .readdirSync(ui)
  .filter((f) => f.endsWith('.tsx') && !f.includes('.test.'))
  .sort();
const entry = path.join(dist, 'entry.ts');
fs.writeFileSync(
  entry,
  files.map((f) => `export * from '${slash(path.join(ui, f))}';\n`).join(''),
);

// A CommonJS helper in Base UI calls require('react'), which an ES module
// can't do in a browser: hand it the imported React instead.
const requiredReact = {
  name: 'required-react',
  setup(build) {
    build.onResolve({ filter: /^react(-dom)?$/ }, (args) =>
      args.kind === 'require-call'
        ? { path: args.path, namespace: 'required-react' }
        : undefined,
    );
    build.onLoad({ filter: /.*/, namespace: 'required-react' }, (args) => ({
      contents: `export * from '${args.path}';`,
      resolveDir: web,
    }));
  },
};

await fromSync('esbuild').build({
  plugins: [requiredReact],
  entryPoints: [entry],
  outfile: path.join(dist, 'index.js'),
  bundle: true,
  format: 'esm',
  jsx: 'automatic',
  target: 'es2020',
  external: ['react', 'react-dom', 'react/*', 'react-dom/*'],
  alias: { '@': path.join(web, 'src') },
  nodePaths: [path.join(web, 'node_modules')],
  define: { 'process.env.NODE_ENV': '"production"' },
  logLevel: 'warning',
});

const types = path.join(dist, 'types');
const tsconfig = path.join(web, 'tsconfig.ds-sync.tmp.json');
fs.writeFileSync(
  tsconfig,
  JSON.stringify({
    extends: './tsconfig.json',
    compilerOptions: {
      noEmit: false,
      incremental: false,
      composite: false,
      declaration: true,
      declarationMap: false,
      emitDeclarationOnly: true,
      // Components can use hooks and helpers from the rest of src.
      rootDir: './src',
      outDir: slash(types),
    },
    include: ['src/components/ui/*.tsx'],
  }),
);
try {
  execFileSync(
    process.execPath,
    [fromWeb.resolve('typescript/bin/tsc'), '-p', tsconfig],
    { cwd: web, stdio: 'inherit' },
  );
} finally {
  fs.rmSync(tsconfig);
}
// Keep only the components' own types, at the top level.
const uiTypes = path.join(types, 'components', 'ui');
for (const f of fs.readdirSync(uiTypes)) {
  fs.renameSync(path.join(uiTypes, f), path.join(types, f));
}
for (const entry of fs.readdirSync(types, { withFileTypes: true })) {
  if (entry.isDirectory()) {
    fs.rmSync(path.join(types, entry.name), { recursive: true });
  }
}
for (const f of fs.readdirSync(types)) {
  const p = path.join(types, f);
  fs.writeFileSync(
    p,
    fs.readFileSync(p, 'utf8').replaceAll('@/components/ui/', './'),
  );
}
fs.writeFileSync(
  path.join(types, 'index.d.ts'),
  files.map((f) => `export * from './${f.replace('.tsx', '')}';\n`).join(''),
);

// The web app's own theme, compiled with the classes the components and
// previews use, plus the utilities in safelist.css for a design's own layout.
const cssFrom = path.join(web, 'src/app/ds-sync.css');
const theme = fs
  .readFileSync(path.join(web, 'src/app/globals.css'), 'utf8')
  .replace(
    /@import ["']tailwindcss["'];/,
    `@import "tailwindcss" source(none);
@source "${slash(ui)}";
@source "${slash(path.join(root, '.design-sync/previews'))}";`,
  )
  // next/font sets this on <html> in the app; here the font ships as a file.
  .replace(
    '--font-sans: var(--font-sans);',
    "--font-sans: 'Inter', ui-sans-serif, system-ui, sans-serif;",
  )
  .replace(
    '--font-heading: var(--font-sans);',
    "--font-heading: 'Inter', ui-sans-serif, system-ui, sans-serif;",
  );
if (
  !theme.includes('source(none)') ||
  !theme.includes("--font-sans: 'Inter'")
) {
  throw new Error('globals.css changed shape: update the replacements above');
}
const safelist = fs.readFileSync(path.join(pkg, 'safelist.css'), 'utf8');
const postcss = fromWeb('postcss');
const tailwind = fromWeb('@tailwindcss/postcss');
const { css } = await postcss([
  tailwind({ base: web, optimize: false }),
]).process(`${theme}\n${safelist}`, { from: cssFrom });
fs.writeFileSync(path.join(dist, 'styles.css'), css);
console.log(`${files.length} component files, ${css.length} bytes of CSS`);
