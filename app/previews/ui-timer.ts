import type {ExtensionAPI} from '@earendil-works/pi-coding-agent';

import {TimerEditor} from '../../../pi-ui-timer/index.ts';

export default (pi: ExtensionAPI): void => {
  pi.on('session_start', (_event, ctx) => {
    ctx.ui.setEditorComponent((ui, theme, keybindings) => {
      const editor = new TimerEditor(ui, theme, keybindings, {embedWorkingStatus: true});
      editor.startedAt = performance.now() - 83_000;
      return editor;
    });
  });
};
