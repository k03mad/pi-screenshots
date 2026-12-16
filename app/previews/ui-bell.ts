import type {ExtensionAPI} from '@earendil-works/pi-coding-agent';

export default (pi: ExtensionAPI): void => {
  pi.on('session_start', (_event, ctx) => {
    setTimeout(async () => {
      await ctx.ui.select('Enable parallel execution by default?', ['Yes', 'No']);
      ctx.shutdown();
    }, 350);
  });
};
