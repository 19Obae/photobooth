const PAD = 24; // khoảng trắng viền và giữa các khung (chỉ khi dùng khung mặc định)

export function ghepPhotoStrip(
  khung: HTMLCanvasElement[],
  khungPhu: HTMLCanvasElement | null = null,
): HTMLCanvasElement | null {
  if (khung.length === 0) return null;
  const w = khung[0].width;
  const h = khung[0].height;
  const c = document.createElement("canvas");
  const pad = khungPhu ? 0 : PAD; // có khung riêng thì ảnh khít mép, không chừa viền
  c.width = w + pad * 2;
  c.height = khung.length * h + (khung.length + 1) * pad;
  const ctx = c.getContext("2d");
  if (!ctx) return null;
  if (!khungPhu) {
    ctx.fillStyle = "#fff"; // chỉ khung mặc định mới có nền trắng
    ctx.fillRect(0, 0, c.width, c.height);
  }
  khung.forEach((k, i) => {
    ctx.drawImage(k, pad, pad + i * (h + pad), w, h);
  });
  if (khungPhu) {
    ctx.drawImage(khungPhu, 0, 0, c.width, c.height);
    c.dataset.coKhung = "1"; // để giao diện bỏ tờ giấy trắng quanh ảnh
  }
  return c;
}