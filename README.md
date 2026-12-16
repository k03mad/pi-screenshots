# Pi screenshots

Generate SVG screenshots of Pi extensions from offline terminal sessions.

On macOS or Linux, use Node.js 26, Git and `unzip`. Clone this project next to the `pi-*` repositories you want to capture and install their dependencies.

```bash
npm i
npm run generate                      # build the gallery at output/index.html
npm run preview -- pi-tool-web        # generate and open a preview
npm run update -- pi-ui-edit          # replace tracked SVGs in ../pi-ui-edit
```

Omit repository names to target **all extensions**. Only `update` writes to sibling repositories. It stops if any target has local changes.

Define shots in [app/scenes.ts](app/scenes.ts). For `pi-ui-footer`, the generator looks for [app/sessions/ui-footer.jsonl](app/sessions/ui-footer.jsonl) and [app/previews/ui-footer.ts](app/previews/ui-footer.ts). Both are optional. `pi-ui-bell` also needs `pi-ui-timer` for the active tab.
