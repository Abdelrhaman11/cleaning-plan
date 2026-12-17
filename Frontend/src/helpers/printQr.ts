import { floorLabel } from './format';
import { svgToDataUrl } from './download';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);

/**
 * Prints a room's QR sheet through a hidden iframe (no popup, so it is never blocked).
 * The SVG is embedded as an <img> data URL, so no markup from the server is ever executed.
 */
export function printRoomQr(room: { name: string; floor: number }, svg: string): void {
  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;';
  document.body.appendChild(iframe);

  const doc = iframe.contentDocument;
  const win = iframe.contentWindow;
  if (!doc || !win) {
    iframe.remove();
    return;
  }

  doc.open();
  doc.write(`<!doctype html><html><head><meta charset="utf-8"><title>QR - ${esc(room.name)}</title>
<style>
  @page { size: A4; margin: 18mm; }
  body { font-family: system-ui, Arial, sans-serif; text-align: center; margin: 0; }
  .sheet { border: 3px solid #0f172a; border-radius: 16px; padding: 28px 20px; }
  h1 { font-size: 40px; margin: 0 0 6px; }
  h2 { font-size: 22px; font-weight: 500; margin: 0 0 18px; color: #475569; }
  img { width: 360px; height: 360px; }
  p { font-size: 16px; color: #334155; margin: 14px 0 0; }
</style></head><body>
<div class="sheet"><h1>${esc(room.name)}</h1><h2>${esc(floorLabel(room.floor))}</h2>
<img id="qr" alt="QR code" src="${svgToDataUrl(svg)}"><p>Scan this code with the Cleaning Plan app when you enter the room.</p></div>
</body></html>`);
  doc.close();

  const cleanup = () => setTimeout(() => iframe.remove(), 1000);
  const go = () => {
    win.focus();
    win.print();
    cleanup();
  };
  const img = doc.getElementById('qr') as HTMLImageElement | null;
  if (img && !img.complete) img.onload = go;
  else setTimeout(go, 50);
}
