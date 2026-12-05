const PAD = 24; // khoảng trắng viền và giữa các khung

/** Ghép các khung thành dải dọc, nền trắng; khungPhu (PNG trong suốt) kéo giãn phủ kín toàn ảnh */
export function ghepPhotoStrip(
  khung: HTMLCanvasElement[],
  khungPhu: HTMLCanvasElement | null = null,
): HTMLCanvasElement | null {
  if (khung.length === 0) return null;
  const w = khung[0].width;
  const h = khung[0].height;
  const c = document.createElement("canvas");
  c.width = w + PAD * 2;
  c.height = khung.length * h + (khung.length + 1) * PAD;
  const ctx = c.getContext("2d");
  if (!ctx) return null;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, c.width, c.height);
  khung.forEach((k, i) => {
    ctx.drawImage(k, PAD, PAD + i * (h + PAD), w, h);
  });
  if (khungPhu) ctx.drawImage(khungPhu, 0, 0, c.width, c.height);
  return c;
}