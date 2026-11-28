// Stop : refuse de rendre la main tant que `pnpm check` échoue.
// Garde-fous : rien tant que le projet n'est pas initialisé, et une seule relance
// (stop_hook_active) pour ne pas boucler indéfiniment.
import { existsSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

let input = '';
process.stdin.on('data', (c) => (input += c));
process.stdin.on('end', () => {
  let payload = {};
  try { payload = JSON.parse(input); } catch {}
  if (payload.stop_hook_active) process.exit(0);
  if (!existsSync('package.json')) process.exit(0);
  const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
  if (!pkg.scripts?.check) process.exit(0);

  const r = spawnSync('pnpm', ['-s', 'check'], { encoding: 'utf8' });
  if (r.status !== 0) {
    const tail = `${r.stdout ?? ''}${r.stderr ?? ''}`.split('\n').slice(-40).join('\n');
    process.stderr.write(`pnpm check échoue. Corrige avant de rendre la main :\n${tail}\n`);
    process.exit(2);
  }
});
