// Runs locally what CI runs for each project: ESLint, tests with coverage,
// the production dependency audit, then the frontend build or a backend
// start with a call to /api/health. Every step runs even if an earlier one
// failed, and a summary is printed at the end.
//
// Usage: npm run check               (both projects)
//        npm run check -- backend    (only one)
import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const projects = ['backend', 'frontend'];

const run = (cwd, command) => {
  // shell: true lets Windows find npm.cmd and npx.cmd.
  const result = spawnSync(command, { cwd, stdio: 'inherit', shell: true });
  return result.status === 0;
};

const freePort = () => new Promise((resolve, reject) => {
  const server = net.createServer();
  server.on('error', reject);
  server.listen(0, () => {
    const { port } = server.address();
    server.close(() => resolve(port));
  });
});

const sleep = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

// Starts the API on a free port, with a database in memory so the owner's
// data file is not touched, and waits up to 15 seconds for /api/health.
const checkBackendHealth = async (cwd) => {
  const port = await freePort();
  const server = spawn(process.execPath, ['src/startServer.js'], {
    cwd,
    env: { ...process.env, PORT: String(port), DB_PATH: ':memory:' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let log = '';
  server.stdout.on('data', (chunk) => { log += chunk; });
  server.stderr.on('data', (chunk) => { log += chunk; });

  try {
    for (let attempt = 0; attempt < 30; attempt += 1) {
      if (server.exitCode !== null) break;
      try {
        const response = await fetch(`http://localhost:${port}/api/health`);
        if (response.ok) {
          console.log(`/api/health answered ${response.status}: ${await response.text()}`);
          return true;
        }
      } catch {
        // Not listening yet.
      }
      await sleep(500);
    }
    console.error(`The backend did not answer /api/health on port ${port}.\n${log}`);
    return false;
  } finally {
    server.kill();
  }
};

const stepsFor = (project) => [
  ['ESLint', (cwd) => run(cwd, 'npx eslint .')],
  ['Tests', (cwd) => run(cwd, 'npm test')],
  ['Audit', (cwd) => run(cwd, 'npm audit --omit=dev --audit-level=high')],
  project === 'frontend'
    ? ['Build', (cwd) => run(cwd, 'npm run build')]
    : ['Health', checkBackendHealth],
];

const requested = process.argv.slice(2);
const unknown = requested.filter((name) => !projects.includes(name));
if (unknown.length > 0) {
  console.error(`Unknown project: ${unknown.join(', ')}. Use backend and/or frontend.`);
  process.exit(2);
}

const results = [];
for (const project of requested.length > 0 ? requested : projects) {
  const cwd = path.join(root, project);
  if (!existsSync(path.join(cwd, 'node_modules'))) {
    console.error(`\n${project}: node_modules is missing. Run "npm install" in ${project}/ first.`);
    results.push([project, 'Install', false]);
    continue;
  }
  for (const [name, step] of stepsFor(project)) {
    console.log(`\n=== ${project}: ${name} ===`);
    results.push([project, name, await step(cwd)]);
  }
}

console.log('\n=== Summary ===');
for (const [project, name, ok] of results) {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${project}  ${name}`);
}

process.exit(results.every(([, , ok]) => ok) ? 0 : 1);
