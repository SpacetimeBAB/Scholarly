// TEMPORARY, remove before merging: the size box for the bare test pages.
const bar = document.createElement('div');
bar.style.cssText = 'position:fixed;left:0;right:0;top:40%;height:10px;background:#d11';
const box = document.createElement('pre');
box.style.cssText = 'position:fixed;left:50%;top:45%;transform:translateX(-50%);margin:0;padding:12px;background:#fff;border:2px solid #000;font:16px/1.5 ui-monospace,monospace';
document.body.append(bar, box);
setInterval(() => {
  box.textContent = [
    document.title,
    `page width ${document.documentElement.clientWidth}`,
    `inner ${innerWidth} x ${innerHeight}`,
    `outer ${outerWidth} x ${outerHeight}`,
    `screen ${screen.width} x ${screen.height}`,
    `zoom ${visualViewport?.scale.toFixed(2)}`,
  ].join('\n');
}, 400);
