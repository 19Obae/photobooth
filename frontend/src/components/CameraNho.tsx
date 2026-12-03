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

interface Props {
  video: HTMLVideoElement | null;
  thongTinRef: RefObject<ThongTinTay>;
  latGuong: boolean;
  daoTay: boolean; // đảo nhãn tay trái/phải nếu nhận dạng bị ngược
  cheDoSticker: boolean; // đang đặt sticker: hiện việc tay đang làm
}

/** Camera nhỏ + khung xương + tay trái/phải + việc đang làm, để vừa chỉnh sửa vừa theo dõi nhận diện */
export default function CameraNho({ video, thongTinRef, latGuong, daoTay, cheDoSticker }: Props) {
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
      const diem = tt.diem;
      const laTrai = tt.tayTrai === null ? null : daoTay ? !tt.tayTrai : tt.tayTrai;
      const mau = MAU_CU_CHI[tt.kieu] ?? "#00ff88";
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

      const tenTay = laTrai === null ? "Tay ?" : laTrai ? "Tay trái" : "Tay phải";
      let viec = NHAN_CU_CHI[tt.kieu] ?? "—";
      if (cheDoSticker && tt.kieu === "ZOOM" && laTrai !== null) {
        viec = laTrai ? "đổi cỡ sticker (dịch trái/phải)" : "xoay sticker (dịch trái/phải)";
      }
      ctx.fillStyle = "rgba(0,0,0,0.65)";
      ctx.fillRect(0, CAO - 22, RONG, 22);
      ctx.fillStyle = "#fff";
      ctx.font = "13px sans-serif";
      ctx.fillText(diem ? `${tenTay} · ${viec}` : "Chưa thấy bàn tay", 8, CAO - 7);
      id = requestAnimationFrame(ve);
    };
    id = requestAnimationFrame(ve);
    return () => cancelAnimationFrame(id);
  }, [video, thongTinRef, latGuong, daoTay, cheDoSticker]);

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