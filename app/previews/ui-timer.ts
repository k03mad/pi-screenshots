import type {ExtensionAPI, Theme} from '@earendil-works/pi-coding-agent';

import {TimerEditor} from '../../../pi-ui-timer/index.ts';

class PreviewEditor extends TimerEditor {
  protected override renderTopBorder(width: number, hiddenLineCount: number): string {
    // freeze the indicator and both counters on every repaint
    this.startedAt = performance.now() - 83_800;
    this.tokens = 1234;
    return super.renderTopBorder(width, hiddenLineCount);
  }
}

export default (pi: ExtensionAPI): void => {
  pi.on('session_start', (_event, ctx) => {
    ctx.ui.setEditorComponent((ui, theme, keybindings) => {
      const editor = new PreviewEditor(ui, theme, keybindings, {embedWorkingStatus: true});
      editor.borderTheme = (): Theme => ctx.ui.theme;
      return editor;
    });
  });
};
