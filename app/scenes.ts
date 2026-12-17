export interface Shot {
  repo: string;
  cols: number;
  rows: number;
  marker: string;
  name?: 'before' | 'after' | 'cleanup';
  steps?: [waitFor: string, send: string][];
  model?: string;
  project?: string;
  skipExtension?: boolean;
}

const shots: Shot[] = [
  {repo: 'pi-cmd-btw', cols: 86, rows: 28, marker: 'signal.aborted'},
  {repo: 'pi-cmd-context', cols: 76, rows: 36, marker: 'auth/session.ts'},
  {
    repo: 'pi-config-backup',
    cols: 69,
    rows: 24,
    marker: 'SKILL.md',
    project: 'project',
    steps: [
      ['/backup', '\r'],
      ['Backup created', '!unzip -Z1 ~/Backups/pi/*.zip\r'],
    ],
  },
  {
    repo: 'pi-openai-fast',
    cols: 67,
    rows: 10,
    marker: 'Fast mode on',
    model: 'openai-codex/gpt-6.3-astra',
    steps: [['/openai-fast', '\r']],
  },
  {
    repo: 'pi-session-name',
    cols: 97,
    rows: 21,
    marker: 'Document the local development setup',
    skipExtension: true,
  },
  {repo: 'pi-session-temp', cols: 62, rows: 16, marker: 'Session 2', steps: [['/new', '\r']]},
  {
    repo: 'pi-session-temp',
    cols: 62,
    rows: 19,
    marker: 'Eligible',
    name: 'cleanup',
    steps: [['Freed 1.25 MB', '\r']],
  },
  {repo: 'pi-tool-background', cols: 96, rows: 29, marker: 'api/permissions.test.ts'},
  {repo: 'pi-tool-recall', cols: 88, rows: 32, marker: '3 messages'},
  {repo: 'pi-tool-todo', cols: 88, rows: 31, marker: 'Document the API'},
  {repo: 'pi-tool-web', cols: 85, rows: 23, marker: 'nodejs/undici'},
  {repo: 'pi-ui-bell', cols: 86, rows: 24, marker: 'parallel execution by default'},
  {
    repo: 'pi-ui-clean-copy',
    cols: 89,
    rows: 27,
    marker: '--reporter=list',
    name: 'before',
    project: 'project',
  },
  {
    repo: 'pi-ui-clean-copy',
    cols: 89,
    rows: 27,
    marker: '--reporter=list',
    name: 'after',
    project: 'project',
  },
  {repo: 'pi-ui-edit', cols: 90, rows: 27, marker: 'Updated', name: 'before'},
  {repo: 'pi-ui-edit', cols: 90, rows: 27, marker: 'Updated', name: 'after'},
  {
    repo: 'pi-ui-footer',
    cols: 82,
    rows: 23,
    marker: '4d7h',
    model: 'openai/gpt-6.3-astra',
    project: 'git/storefront',
  },
  {repo: 'pi-ui-timer', cols: 86, rows: 24, marker: '↓ 1.2k ── 01:23', skipExtension: true},
];

export default shots;
