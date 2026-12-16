import type {ExtensionAPI} from '@earendil-works/pi-coding-agent';

import {add, entry} from '../../../pi-cmd-context/app/context.ts';
import panel from '../../../pi-cmd-context/app/panel.ts';

const root = entry('Context');
add(root, 11_680, 'Tool results', 'read', '#3 · src/auth/session.ts');
add(root, 10_240, 'Tool results', 'read', '#5 · tests/auth/login.test.ts');
add(root, 8350, 'Tool results', 'read', '#2 · src/routes/login.ts');
add(root, 7620, 'Tool results', 'read', '#8 · src/auth/tokens.ts');
add(root, 5240, 'Tool results', 'read', '#1 · src/server.ts');
add(root, 3840, 'Tool results', 'read', '#6 · src/db/users.ts');
add(root, 11_400, 'Tool results', 'bash', '#7 · npm');
add(root, 5170, 'Tool results', 'bash', '#4 · git');
add(root, 39_940, 'Thinking');
add(root, 33_140, 'Assistant');
add(root, 20_740, 'Tool calls', 'edit');
add(root, 440, 'Tool calls', 'read');
add(root, 220, 'Tool calls', 'bash');
add(root, 17_920, 'Summary', 'Compaction');
add(root, 11_320, 'System prompt', 'AGENTS.md');
add(root, 4270, 'System prompt', 'Pi & extensions');
add(root, 7940, 'User messages');
add(root, 620, 'Tools', 'read');
add(root, 670, 'Tools', 'edit');
add(root, 570, 'Tools', 'bash');
add(root, 480, 'Tools', 'write');

export default (pi: ExtensionAPI): void => {
  pi.on('session_start', (_event, ctx) => {
    const used = 212_480;
    const limit = 400_000;
    const free = limit - used;

    const stats = {
      root,
      images: 0,
      used,
      limit,
      free,
      source: 'Pi' as const,
      untilCompact: free - 16_384,
    };

    ctx.ui.custom<undefined>(
      (tui, theme, keys, done) => {
        const view = panel(stats, tui, theme, keys, done);

        // Expand Tool results, select read and expand its files.
        for (let i = 0; i < 3; i++) {
          view.handleInput?.('\u001B[C');
        }

        return view;
      },
      {overlay: true, overlayOptions: {anchor: 'center', width: 68, nonCapturing: true}},
    );
  });
};
