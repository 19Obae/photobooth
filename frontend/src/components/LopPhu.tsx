import { useEffect, type ReactNode } from "react";

interface Props {
  tieuDe: string;
  onDong: () => void; // phải ổn định (useCallback)
  doRong?: number;
  children: ReactNode;
}

/** Lớp phủ toàn màn hình; màn chụp bên dưới vẫn được giữ nguyên, không mất ảnh trong phiên */
export default function LopPhu({ tieuDe, onDong, doRong = 960, children }: Props) {
  useEffect(() => {
    const khiNhanPhim = (e: KeyboardEvent) => {
      if (e.key === "Escape") onDong();
    };
    window.addEventListener("keydown", khiNhanPhim);
    return () => window.removeEventListener("keydown", khiNhanPhim);
  }, [onDong]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={tieuDe}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1000,
        background: "rgba(0,0,0,0.9)",
        overflow: "auto",
        display: "flex",
        justifyContent: "center",
        padding: "56px 16px 16px",
        color: "#fff",
        font: "14px sans-serif",
      }}
    >
      <div style={{ width: "100%", maxWidth: doRong }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
          <h2 style={{ margin: 0, font: "600 18px sans-serif" }}>{tieuDe}</h2>
          <button onClick={onDong}>Đóng (Esc)</button>
        </div>
        {children}
      </div>
    </div>
  );
}