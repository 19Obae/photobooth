import { useEffect, useRef, type RefObject } from "react";
import type { ThongTinTay } from "../hooks/useCuChi";

const RONG = 320;
const CAO = 180;

const NOI_XUONG: [number, number][] = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];

const MAU_CU_CHI: Record<string, string> = {
  CHUP: "#ffd400",
  ZOOM: "#00c8ff",
  VE: "#ff4fd8",
  KHONG: "#00ff88",
};
const NHAN_CU_CHI: Record<string, string> = {
  CHUP: "Chụp (chữ V)",
  ZOOM: "Chụm / mở tay",
  VE: "Ngón trỏ (vẽ / di chuyển)",
  KHONG: "Không nhận dạng",
};

/** Lệnh Xác nhận/Hủy đang được nhận diện và tiến trình giữ (0..1) */
export interface LenhDangGiu {
  loai: "XAC_NHAN" | "HUY" | null;
  tienTrinh: number;
}

interface Props {
  video: HTMLVideoElement | null;
  thongTinRef: RefObject<ThongTinTay>;
  latGuong: boolean;
  lenhRef?: RefObject<LenhDangGiu>;
}

/** Camera nhỏ + khung xương + tên cử chỉ, để vừa chỉnh sửa vừa theo dõi nhận diện */
export default function CameraNho({ video, thongTinRef, latGuong, lenhRef }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = ref.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    let id = 0;
    const ve = () => {
      ctx.fillStyle = "#111";
      ctx.fillRect(0, 0, RONG, CAO);
      if (video && video.readyState >= 2) {
        ctx.save();
        if (latGuong) {
          ctx.translate(RONG, 0);
          ctx.scale(-1, 1);
        }
        ctx.drawImage(video, 0, 0, RONG, CAO);
        ctx.restore();
      }

      const tt = thongTinRef.current;
      const lenh = lenhRef?.current;
      const diem = tt.diem;
      const mauLenh = lenh?.loai === "XAC_NHAN" ? "#34c759" : lenh?.loai === "HUY" ? "#ff3b30" : null;
      const mau = mauLenh ?? MAU_CU_CHI[tt.kieu] ?? "#00ff88";
      if (diem && diem.length >= 21) {
        const x = (i: number) => (latGuong ? 1 - diem[i].x : diem[i].x) * RONG;
        const y = (i: number) => diem[i].y * CAO;
        ctx.strokeStyle = mau;
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (const [a, b] of NOI_XUONG) {
          ctx.moveTo(x(a), y(a));
          ctx.lineTo(x(b), y(b));
        }
        ctx.stroke();
        ctx.fillStyle = mau;
        for (let i = 0; i < 21; i++) {
          ctx.beginPath();
          ctx.arc(x(i), y(i), 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.fillStyle = "rgba(0,0,0,0.65)";
      ctx.fillRect(0, CAO - 22, RONG, 22);
      if (lenh?.loai && mauLenh) {
        ctx.fillStyle = mauLenh; // thanh tiến trình giữ lệnh
        ctx.fillRect(0, CAO - 22, RONG * lenh.tienTrinh, 22);
        ctx.fillStyle = "#fff";
        ctx.font = "13px sans-serif";
        ctx.fillText(lenh.loai === "XAC_NHAN" ? "Lệnh: Xác nhận (giữ)" : "Lệnh: Hủy (giữ)", 8, CAO - 7);
      } else {
        ctx.fillStyle = "#fff";
        ctx.font = "13px sans-serif";
        ctx.fillText(
          diem ? `Cử chỉ: ${NHAN_CU_CHI[tt.kieu] ?? "—"}` : "Chưa thấy bàn tay",
          8,
          CAO - 7,
        );
      }
      id = requestAnimationFrame(ve);
    };
    id = requestAnimationFrame(ve);
    return () => cancelAnimationFrame(id);
  }, [video, thongTinRef, latGuong, lenhRef]);

  return (
    <canvas
      ref={ref}
      width={RONG}
      height={CAO}
      style={{
        position: "sticky",
        top: 8,
        alignSelf: "flex-start",
        width: 280,
        height: 158,
        borderRadius: 8,
        border: "2px solid #444",
        pointerEvents: "none",
      }}
    />
  );
}