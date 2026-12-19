export default (files: string[]): string => {
  const cards = files.map(file => {
    const title = file.replace('/screenshot.svg', '').replace('.svg', '').replace('/', ' · ');
    return `<a href="${file}"><img src="${file}" alt="${title}"><strong>${title}</strong></a>`;
  });

  return `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Pi screenshots</title>
<style>
  * { box-sizing: border-box }
  body { background: #0d1117; color: #e6edf3; font: 15px system-ui; margin: auto; padding: 32px; max-width: 1800px }
  body.light { background: white; color: #1f2328 }
  header { display: flex; justify-content: space-between; align-items: center; gap: 14px; flex-wrap: wrap; margin-bottom: 32px }
  h1 { font-size: 21px; margin: 0 }
  main { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(465px, 100%), 1fr)); gap: 36px 24px }
  button { background: none; color: inherit; padding: 9px 14px; border: 1px solid #838c9966; border-radius: 10px; cursor: pointer }
  a { display: flex; flex-direction: column; justify-content: space-between; gap: 14px; text-decoration: none; color: inherit }
  a:hover { color: #629cff }
  img { margin: auto; max-width: 100%; height: auto }
  strong { font: 500 14px ui-monospace, monospace }
</style>
<header><h1>Pi · ${files.length} screenshots</h1><button onclick="document.body.classList.toggle('light')">Switch background</button></header>
<main>${cards.join('\n')}</main>
</html>
`;
};
