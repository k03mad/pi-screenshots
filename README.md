# Pi screenshots

Generate SVG screenshots of Pi extensions from offline terminal sessions.

On macOS or Linux, use Node.js 26, Git, `unzip` and `pi` on your `PATH`. Clone this project next to the `pi-*` repositories you want to capture and install their dependencies.

```bash
npm i
npm run generate                      # build the gallery at output/index.html
npm run preview -- pi-tool-web        # generate and open a preview
npm run update -- pi-ui-edit          # replace tracked SVGs in ../pi-ui-edit
```

Omit repository names to target **all extensions**. Only `update` writes to sibling repositories. It stops if any target has local changes.

Each extension defines its own screenshots in `demo/scene.ts`. Export an array of [scenes](app/lib/scenes.ts), for example:

```ts
export default [{marker: 'Ready'}];
```

The terminal defaults to 100 columns × 22 rows. Override `rows` for shorter or taller demos. Keep `cols` at the default for consistent text size across READMEs.

The generator loads `demo/session.jsonl` and `demo/preview.ts` if present. A scene can set `name` to change the default `screenshot.svg` filename or `activeTab` to show another extension’s screenshot in the foreground. Only run demos from trusted repositories.

For a side-by-side comparison, `before` overrides the scene on the left. The right side uses the original scene. Override `interact` if the expected result differs without the extension.

```ts
export default [{marker: 'edit retry.ts', before: {skipExtension: true}}];
```

Set `env: {PI_IMAGE_PROTOCOL: 'kitty'}` to capture single-cell Kitty graphics.
