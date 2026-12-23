import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

describe('release metadata', () => {
  it('updates compatibility and checksum when preparing a release', () => {
    const root = mkdtempSync(join(tmpdir(), 'headlamp-release-test-'));
    const plugin = join(root, 'headlamp-plugin');
    const scripts = join(root, 'scripts');
    mkdirSync(plugin);
    mkdirSync(scripts);

    try {
      const source = resolve(
        fileURLToPath(import.meta.url),
        '../../../scripts/prepare-plugin-release.mjs'
      );
      const script = join(scripts, 'prepare-plugin-release.mjs');
      copyFileSync(source, script);
      writeFileSync(join(plugin, 'package.json'), '{"version":"1.3.0"}');
      writeFileSync(join(plugin, 'package-lock.json'), '{"version":"1.3.0","packages":{"":{}}}');
      writeFileSync(
        join(plugin, 'artifacthub-pkg.yml'),
        'version: 1.3.0\nheadlamp/plugin/version-compat: ">=0.22"\n' +
          'headlamp/plugin/archive-checksum: "SHA256:old"\n'
      );
      writeFileSync(join(plugin, 'README.md'), 'version: 1.3.0\n');
      writeFileSync(join(plugin, 'DEPLOYMENT.md'), 'version: 1.3.0\n');
      writeFileSync(join(root, 'CHANGELOG.md'), '## Unreleased\n');

      execFileSync(process.execPath, [script, '1.4.0', '--checksum=abc123']);

      const metadata = readFileSync(join(plugin, 'artifacthub-pkg.yml'), 'utf8');
      expect(metadata).toContain('version: 1.4.0');
      expect(metadata).toContain('headlamp/plugin/version-compat: ">=0.47"');
      expect(metadata).toContain('headlamp/plugin/archive-checksum: "SHA256:abc123"');
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
