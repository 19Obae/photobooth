import { useEffect, useRef, useState } from "react";
import Konva from "konva";
import { Image as KImage, Layer, Stage } from "react-konva";
import { useWebcam, type TrangThaiWebcam } from "../hooks/useWebcam";

const RONG = 960;
const CAO = 540;

const THONG_BAO: Record<Exclude<TrangThaiWebcam, "SAN_SANG">, string> = {
  DANG_KHOI_DONG: "Đang bật webcam...",
  BI_TU_CHOI:
    "Bạn đã từ chối quyền webcam. Bấm biểu tượng ổ khóa cạnh thanh địa chỉ → cho phép Camera → bấm Thử lại.",
  KHONG_CO: "Không tìm thấy webcam. Hãy cắm webcam rồi bấm Thử lại.",
  DANG_BAN: "Webcam đang được ứng dụng khác sử dụng. Hãy đóng ứng dụng đó rồi bấm Thử lại.",
  MAT_TIN_HIEU: "Mất tín hiệu webcam. Bấm Thử lại.",
};

export default function ManHinhHaiLop() {
  const { videoRef, video, trangThai, thuLai } = useWebcam();
  const lopDuoiRef = useRef<Konva.Layer>(null);
  const [fps, setFps] = useState(0);

  // Vòng vẽ lớp dưới + đo FPS thực tế của canvas
  useEffect(() => {
    const lop = lopDuoiRef.current;
    if (!lop) return;
    let dem = 0;
    let moc = performance.now();
    const anim = new Konva.Animation(() => {
      dem++;
      const bay_gio = performance.now();
      if (bay_gio - moc >= 1000) {
        setFps(dem);
        dem = 0;
        moc = bay_gio;
      }
    }, lop);
    anim.start();
    return () => {
      anim.stop();
    };
  }, []);

  const sanSang = trangThai === "SAN_SANG";

return (
    <div style={{ position: "relative", width: RONG, height: CAO, background: "#111" }}>
      <video ref={videoRef} playsInline muted style={{ display: "none" }} />

      <Stage width={RONG} height={CAO}>
        <Layer ref={lopDuoiRef} listening={false}>
          {sanSang && video && (
            <KImage image={video} x={RONG} y={0} width={RONG} height={CAO} scaleX={-1} />
          )}
        </Layer>
        {/* Lớp trên: nét vẽ, sticker, số đếm ngược (F3) */}
        <Layer listening={false} />
      </Stage>

      {sanSang ? (
        <div style={{ position: "absolute", top: 8, left: 8, color: "#0f0", font: "12px monospace" }}>
          {fps} FPS
        </div>
      ) : (
        <div
          style={{
            position: "absolute", inset: 0, display: "flex", flexDirection: "column",
            alignItems: "center", justifyContent: "center", gap: 12,
            color: "#fff", padding: 24, textAlign: "center",
          }}
        >
          <p>{THONG_BAO[trangThai]}</p>
          {trangThai !== "DANG_KHOI_DONG" && <button onClick={thuLai}>Thử lại</button>}
        </div>
      )}
    </div>
  );
}