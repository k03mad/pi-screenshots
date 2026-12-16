import type {ExtensionAPI} from '@earendil-works/pi-coding-agent';
import {TuiAltScreen} from '@earendil-works/pi-tui';

interface Selection {
  handleSelectionMouseEvent: (event: {release: boolean}) => void;
  getActiveSelectionText: () => string | undefined;
}

// Read Pi's own selection after the drag, without touching the system clipboard.
export default (pi: ExtensionAPI): void => {
  pi.on('session_start', (_event, ctx) => {
    const screen = TuiAltScreen.prototype as unknown as Selection;
    const handle = screen.handleSelectionMouseEvent;

    screen.handleSelectionMouseEvent = function (event): void {
      handle.call(this, event);

      if (event.release) {
        ctx.ui.setEditorText(this.getActiveSelectionText() ?? '');
      }
    };
  });
};
