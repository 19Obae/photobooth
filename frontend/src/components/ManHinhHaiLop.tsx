import { useCallback, useEffect, useRef, useState } from "react";
import Konva from "konva";
import type { Context } from "konva/lib/Context";
import type { Shape as KShape } from "konva/lib/Shape";
import { HandLandmarker } from "@mediapipe/tasks-vision";
import { Image as KImage, Layer, Shape, Stage } from "react-konva";
import { useWebcam, type TrangThaiWebcam } from "../hooks/useWebcam";
import { useCuChi } from "../hooks/useCuChi";
import type { TrangThaiST1 } from "../gesture/mayTrangThaiST1";
import type { KieuCuChi } from "../gesture/nhanDienCuChi";
import { mucPhongTuChum } from "../gesture/nhanDienCuChi";
import { useKiemTraAnhSang } from "../hooks/useKiemTraAnhSang";

const RONG = 960;
const CAO = 540;
const MAU_VE = "#ff4fd8";
// Lật gương bằng CSS cho toàn bộ canvas (ảnh + khung xương + nét vẽ cùng lật)
const LAT_GUONG = true;

type Diem2D = { x: number; y: number };

// Tọa độ trong hệ canvas chưa lật (khớp với ảnh video gốc)
const toCanvas = (d: Diem2D): Diem2D => ({ x: d.x * RONG, y: d.y * CAO });
// Phóng quanh tâm, đúng với phép scale của KImage
const toScreen = (p: Diem2D, s: number): Diem2D => ({
  x: RONG / 2 + (p.x - RONG / 2) * s,
  y: CAO / 2 + (p.y - CAO / 2) * s,
});

const THONG_BAO: Record<Exclude<TrangThaiWebcam, "SAN_SANG">, string> = {
  DANG_KHOI_DONG: "Đang bật webcam...",
  BI_TU_CHOI:
    "Bạn đã từ chối quyền webcam. Bấm biểu tượng ổ khóa cạnh thanh địa chỉ → cho phép Camera → bấm Thử lại.",
  KHONG_CO: "Không tìm thấy webcam. Hãy cắm webcam rồi bấm Thử lại.",
  DANG_BAN: "Webcam đang được ứng dụng khác sử dụng. Hãy đóng ứng dụng đó rồi bấm Thử lại.",
  MAT_TIN_HIEU: "Mất tín hiệu webcam. Bấm Thử lại.",
};

const NHAN_ST1: Record<TrangThaiST1, string> = {
  CHO: "Chờ",
  DANG_GIU: "Đang giữ cử chỉ",
  XAC_NHAN: "Xác nhận",
  KHOANG_NGHI: "Khoảng nghỉ",
};

const NHAN_CU_CHI: Record<KieuCuChi, string> = {
  CHUP: "Chụp (V-sign)",
  ZOOM: "Zoom (chụm / mở tay)",
  VE: "Vẽ (ngón trỏ)",
  KHONG: "—",
};

const MAU_CU_CHI: Record<KieuCuChi, string> = {
  CHUP: "#ffd400",
  ZOOM: "#00c8ff",
  VE: MAU_VE,
  KHONG: "#00ff88",
};

const chu = { position: "absolute", color: "#0f0", font: "12px monospace" } as const;

export default function ManHinhHaiLop() {
  const { videoRef, video, trangThai, thuLai } = useWebcam();
  const [soLenhChup, setSoLenhChup] = useState(0);
  const phatLenhChup = useCallback(() => setSoLenhChup((n) => n + 1), []);
  const { trangThaiAI, trangThaiST1, kieuCuChi, thongBao, thongTinRef, coTay, fpsAI } =
    useCuChi(video, phatLenhChup);
  const { anhSangYeu, doSang } = useKiemTraAnhSang(video);
  const lopDuoiRef = useRef<Konva.Layer>(null);
  const lopTrenRef = useRef<Konva.Layer>(null);
  const imgRef = useRef<Konva.Image>(null);
  const mucPhongRef = useRef(1);
  const netRef = useRef<Diem2D[][]>([]);
  const netHienTaiRef = useRef<Diem2D[] | null>(null);
  const [fps, setFps] = useState(0);
  const [mucPhongHienThi, setMucPhongHienThi] = useState(1);

  // Vòng vẽ Konva: đo FPS, zoom, ghi nét. Không set state mỗi khung để tránh render lại liên tục
  useEffect(() => {
    const lopDuoi = lopDuoiRef.current;
    const lopTren = lopTrenRef.current;
    if (!lopDuoi || !lopTren) return;
    let dem = 0;
    let moc = performance.now();
    const anim = new Konva.Animation(() => {
      dem++;
      const bayGio = performance.now();
      if (bayGio - moc >= 1000) {
        setFps(dem);
        setMucPhongHienThi(mucPhongRef.current);
        dem = 0;
        moc = bayGio;
      }

      const tt = thongTinRef.current;

      // ZOOM: chụm càng sâu càng to, mở càng rộng càng nhỏ; không thấy tay thì giữ nguyên
      if (tt.diem && tt.kieu === "ZOOM") {
        const dich = mucPhongTuChum(tt.doChum);
        mucPhongRef.current += (dich - mucPhongRef.current) * 0.1;
      }
      imgRef.current?.scale({ x: mucPhongRef.current, y: mucPhongRef.current });

      // VE: ghi đầu ngón trỏ (landmark 8); đổi cử chỉ thì tách nét
      if (tt.diem && tt.kieu === "VE") {
        if (!netHienTaiRef.current) {
          netHienTaiRef.current = [];
          netRef.current.push(netHienTaiRef.current);
        }
        if (netHienTaiRef.current.length < 2000) {
          netHienTaiRef.current.push(toCanvas(tt.diem[8]));
        }
      } else {
        netHienTaiRef.current = null;
      }
    }, [lopDuoi, lopTren]);
    anim.start();
    return () => {
      anim.stop();
    };
  }, [thongTinRef]);

  // Khung xương: vẽ đường nối bằng stroke, vẽ điểm bằng fill (tách hai lệnh để không bị tô kín)
  const veTay = (ctx: Context, shape: KShape) => {
    const tt = thongTinRef.current;
    if (!tt.diem) return;
    const s = mucPhongRef.current;
    const p = tt.diem.map((d) => toScreen(toCanvas(d), s));
    const mau = MAU_CU_CHI[tt.kieu];

    shape.stroke(mau);
    shape.strokeWidth(2);
    ctx.beginPath();
    for (const { start, end } of HandLandmarker.HAND_CONNECTIONS) {
      ctx.moveTo(p[start].x, p[start].y);
      ctx.lineTo(p[end].x, p[end].y);
    }
    ctx.strokeShape(shape);

    shape.fill(mau);
    ctx.beginPath();
    for (const d of p) {
      ctx.moveTo(d.x + 4, d.y);
      ctx.arc(d.x, d.y, 4, 0, Math.PI * 2);
    }
    ctx.fillShape(shape);
  };

  // Nét vẽ bằng ngón trỏ
  const veNet = (ctx: Context, shape: KShape) => {
    const s = mucPhongRef.current;
    shape.stroke(MAU_VE);
    ctx.beginPath();
    for (const net of netRef.current) {
      if (net.length < 2) continue;
      const dau = toScreen(net[0], s);
      ctx.moveTo(dau.x, dau.y);
      for (let i = 1; i < net.length; i++) {
        const q = toScreen(net[i], s);
        ctx.lineTo(q.x, q.y);
      }
    }
    ctx.strokeShape(shape);
  };

  // Vòng tiến trình giữ cử chỉ
  const veTienTrinh = (ctx: Context, shape: KShape) => {
    const { tienTrinh } = thongTinRef.current;
    if (tienTrinh <= 0) return;
    shape.stroke("#ffd400");
    ctx.beginPath();
    ctx.arc(RONG / 2, 60, 28, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * tienTrinh);
    ctx.strokeShape(shape);
  };

  const datLai = () => {
    mucPhongRef.current = 1;
    setMucPhongHienThi(1);
    netRef.current = [];
    netHienTaiRef.current = null;
  };

    // Video nền: cùng luồng webcam, phóng to + làm mờ để lấp khoảng trống khi thu nhỏ
  const videoNenRef = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const nen = videoNenRef.current;
    if (nen && video && video.srcObject) nen.srcObject = video.srcObject;
  }, [video]);
  
  const sanSang = trangThai === "SAN_SANG";

  return (
    <div style={{ position: "relative", width: RONG, height: CAO, background: "#111" }}>
      {/* Nền: cùng hình webcam, phóng to và làm mờ, hiện ra khi phóng nhỏ */}
      {sanSang && (
        <video
          ref={videoNenRef}
          autoPlay
          playsInline
          muted
          style={{
            position: "absolute",
            top: -40,
            left: -40,
            width: RONG + 80,
            height: CAO + 80,
            objectFit: "cover",
            filter: "blur(24px) brightness(0.55)",
            transform: LAT_GUONG ? "scaleX(-1)" : "none",
            zIndex: 0,
          }}
        />
      )}
      {/* Canvas được lật bằng CSS: ảnh, khung xương và nét vẽ luôn khớp nhau */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          transform: LAT_GUONG ? "scaleX(-1)" : "none",
          transformOrigin: "center",
        }}
      >
        <Stage width={RONG} height={CAO}>
          <Layer ref={lopDuoiRef} listening={false}>
            {sanSang && video && (
              <KImage
                ref={imgRef}
                image={video}
                x={RONG / 2}
                y={CAO / 2}
                offsetX={RONG / 2}
                offsetY={CAO / 2}
                width={RONG}
                height={CAO}
              />
            )}
          </Layer>
          <Layer ref={lopTrenRef} listening={false}>
            <Shape sceneFunc={veNet} strokeWidth={6} lineCap="round" lineJoin="round" listening={false} />
            <Shape sceneFunc={veTay} listening={false} />
            <Shape sceneFunc={veTienTrinh} strokeWidth={8} lineCap="round" listening={false} />
          </Layer>
        </Stage>
      </div>

      <video ref={videoRef} playsInline muted style={{ display: "none" }} />

      {sanSang && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            border: `4px solid ${coTay ? "#00ff88" : "#ff4444"}`,
            pointerEvents: "none",
            zIndex: 2,
          }}
        />
      )}
      {sanSang && (
        <div
          style={{
            position: "absolute",
            top: 8,
            left: "50%",
            transform: "translateX(-50%)",
            background: coTay ? "#00aa55" : "#aa2222",
            color: "#fff",
            padding: "4px 10px",
            borderRadius: 6,
            font: "14px sans-serif",
            zIndex: 3,
          }}
        >
          {coTay ? "Đã thấy bàn tay" : "Chưa thấy bàn tay"} · AI {fpsAI} FPS
        </div>
      )}

      {sanSang ? (
        <>
          <div style={{ ...chu, top: 8, left: 8, zIndex: 3 }}>
            {fps} FPS · AI:{" "}
            {trangThaiAI === "SAN_SANG" ? "sẵn sàng" : trangThaiAI === "LOI" ? "lỗi" : "đang tải"}
          </div>
          <div style={{ ...chu, top: 8, right: 8, zIndex: 3 }}>
            ST1: {NHAN_ST1[trangThaiST1]} · Cử chỉ: {NHAN_CU_CHI[kieuCuChi]}
          </div>
          <div style={{ ...chu, top: 28, left: 8, color: "#fff", zIndex: 3 }}>
            Phóng: {mucPhongHienThi.toFixed(2)}x
          </div>
          {trangThaiAI === "DANG_TAI" && (
            <div style={{ ...chu, top: 48, left: 8, color: "#fff", zIndex: 3 }}>
              Đang tải mô hình nhận diện tay...
            </div>
          )}
          {trangThaiAI === "LOI" && (
            <div style={{ ...chu, top: 48, left: 8, color: "#f66", zIndex: 3 }}>
              Không tải được mô hình nhận diện. Hãy dùng nút bấm.
            </div>
          )}
          {anhSangYeu && (
            <div
              style={{
                position: "absolute",
                top: 44,
                left: "50%",
                transform: "translateX(-50%)",
                background: "rgba(180, 90, 0, 0.9)",
                color: "#fff",
                padding: "6px 12px",
                borderRadius: 6,
                font: "14px sans-serif",
                zIndex: 3,
                textAlign: "center",
                whiteSpace: "nowrap",
              }}
            >
                          {`Ánh sáng yếu (${doSang}/255). Hãy bật thêm đèn hoặc quay về phía nguồn sáng.`}
            <br />
            Nếu cử chỉ không nhận được, hãy dùng nút bấm bên dưới.
            </div>
          )}
          {thongBao && (
            <div
              style={{
                position: "absolute",
                bottom: 56,
                left: 0,
                right: 0,
                textAlign: "center",
                color: "#fff",
                font: "18px sans-serif",
                textShadow: "0 0 6px #000",
                zIndex: 3,
              }}
            >
              {thongBao}
            </div>
          )}
          <div
            style={{
              position: "absolute",
              bottom: 12,
              left: 0,
              right: 0,
              textAlign: "center",
              zIndex: 3,
            }}
          >
            <button onClick={phatLenhChup}>Chụp (nút)</button>{" "}
            <button onClick={datLai}>Xóa nét & đặt lại</button>
            <span style={{ ...chu, position: "static", marginLeft: 12 }}>
              Lệnh chụp: {soLenhChup}
            </span>
          </div>
        </>
      ) : (
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 12,
            color: "#fff",
            padding: 24,
            textAlign: "center",
          }}
        >
          <p>{THONG_BAO[trangThai]}</p>
          {trangThai !== "DANG_KHOI_DONG" && <button onClick={thuLai}>Thử lại</button>}
        </div>
      )}
    </div>
  );
}