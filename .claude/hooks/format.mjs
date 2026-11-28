// PostToolUse : formate avec Prettier le fichier que Claude vient d'écrire.
import { spawnSync } from 'node:child_process';

let input = '';
process.stdin.on('data', (c) => (input += c));
process.stdin.on('end', () => {
  try {
    const file = JSON.parse(input)?.tool_input?.file_path;
    if (file) {
      spawnSync('npx', ['--no-install', 'prettier', '--write', '--ignore-unknown', file], { stdio: 'ignore' });
    }
  } catch {
    // ne jamais bloquer Claude pour un souci de formatage
  }
});
