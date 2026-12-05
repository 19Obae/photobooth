/** Lưu một blob về máy bằng cách bấm một thẻ <a> tạm */
export function luuTep(blob: Blob, ten: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = ten;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}