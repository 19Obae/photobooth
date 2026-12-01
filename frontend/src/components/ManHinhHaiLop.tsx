import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Konva from "konva";
import type { Context } from "konva/lib/Context";
import type { Shape as KShape } from "konva/lib/Shape";
import { HandLandmarker } from "@mediapipe/tasks-vision";
import { Image as KImage, Layer, Shape, Stage } from "react-konva";
import { useWebcam, type TrangThaiWebcam } from "../hooks/useWebcam";
import { useCuChi } from "../hooks/useCuChi";
import { useChupAnh, type KieuChup } from "../hooks/useChupAnh";
import { useChinhSua } from "../hooks/useChinhSua";
import CanvasAnh from "./CanvasAnh";
import { NHAN_BO_LOC, MAU_MAC_DINH, type BuocMau, type KieuBoLoc } from "../chinhsua/chinhSuaAnh";

import { useKiemTraAnhSang } from "../hooks/useKiemTraAnhSang";
import type { TrangThaiST1 } from "../gesture/mayTrangThaiST1";
import type { KieuCuChi } from "../gesture/nhanDienCuChi";
import { mucPhongTuChum } from "../gesture/nhanDienCuChi";

const RONG = 960;
const CAO = 540;
const KHUNG_W = Math.round((CAO * 4) / 3); // 720: khung tỉ lệ 4:3
const MAU_VE = "#ffffff";
// Lật gương bằng CSS cho toàn bộ canvas (ảnh + khung xương + nét vẽ cùng lật)
const ZOOM_MIN = 0.6; // phải khớp MUC_PHONG_MIN trong nhanDienCuChi.ts
const ZOOM_MAX = 3;
const LAT_GUONG = true;

type Diem2D = { x: number; y: number };

const toCanvas = (d: Diem2D): Diem2D => ({ x: d.x * RONG, y: d.y * CAO });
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

const KIEU_OPTIONS: { k: KieuChup; nhan: string }[] = [
  { k: 1, nhan: "Ảnh đơn" },
  { k: 3, nhan: "Dải 3 khung" },
  { k: 4, nhan: "Dải 4 khung" },
];

const chu = { position: "absolute", color: "#0f0", font: "12px monospace" } as const;

export default function ManHinhHaiLop() {
  const { videoRef, video, trangThai, thuLai } = useWebcam();

  const lopDuoiRef = useRef<Konva.Layer>(null);
  const lopTrenRef = useRef<Konva.Layer>(null);
  const imgRef = useRef<Konva.Image>(null);
  const videoNenRef = useRef<HTMLVideoElement>(null);
  const mucPhongRef = useRef(1);
  const netRef = useRef<Diem2D[][]>([]);
  const netHienTaiRef = useRef<Diem2D[] | null>(null);
  const [fps, setFps] = useState(0);
  const [mucPhongHienThi, setMucPhongHienThi] = useState(1);

    const laySnapshot = useCallback((): HTMLCanvasElement | null => {
    if (!video || video.readyState < 2 || video.videoWidth === 0) return null;
    const c = document.createElement("canvas");
    c.width = KHUNG_W;
    c.height = CAO;
    const ctx = c.getContext("2d");
    if (!ctx) return null;
    // Nền đặc để phóng < 1x không bị trong suốt
    ctx.fillStyle = "#111";
    ctx.fillRect(0, 0, KHUNG_W, CAO);
    const s = Number.isFinite(mucPhongRef.current) ? mucPhongRef.current : 1;
    // Thứ tự biến đổi ngược với thứ tự hiển thị: zoom quanh tâm -> lật -> cắt 4:3
    ctx.translate(-(RONG - KHUNG_W) / 2, 0);
    if (LAT_GUONG) {
      ctx.translate(RONG, 0);
      ctx.scale(-1, 1);
    }
    ctx.translate(RONG / 2, CAO / 2);
    ctx.scale(s, s);
    ctx.translate(-RONG / 2, -CAO / 2);
    ctx.drawImage(video, 0, 0, RONG, CAO);
    return c;
  }, [video]);

  // Lưu bản ĐÃ CHỈNH vào "Đã chụp trước đó" khi bắt đầu phiên chụp mới
  const anhDaChinhRef = useRef<HTMLCanvasElement | null>(null);
  const layAnhDaChinh = useCallback(() => anhDaChinhRef.current, []);

  const { kieu, setKieu, dang, conLai, chiSo, khung, ketQua, daLuu, loi, batChup, chupLai, reset } =
    useChupAnh(laySnapshot, layAnhDaChinh);

  const {
    anhHienTai,
    anhXemTruoc,
    buocCho,
    capNhatXemTruoc,
    huyXemTruoc,
    xacNhan,
    hoanTac,
    lamLai,
    coTheHoanTac,
    coTheLamLai,
  } = useChinhSua(ketQua);

  useEffect(() => {
    anhDaChinhRef.current = anhHienTai;
  }, [anhHienTai]);
  // Vòng Konva.Animation nằm trong effect cố định nên đọc trạng thái đếm ngược qua ref
  const dangChupRef = useRef(false);
  useEffect(() => {
    dangChupRef.current = dang;
  }, [dang]);
  // ST1 phát lệnh chụp (V-sign) hoặc nút bấm đều bắt đầu một phiên chụp
  const phatLenhChup = useCallback(() => batChup(), [batChup]);
  const { trangThaiAI, trangThaiST1, kieuCuChi, thongBao, thongTinRef, coTay, fpsAI } =
    useCuChi(video, phatLenhChup);
  const { anhSangYeu, doSang } = useKiemTraAnhSang(video);

  // Nền mờ: cùng luồng webcam
  useEffect(() => {
    const nen = videoNenRef.current;
    if (nen && video && video.srcObject) nen.srcObject = video.srcObject;
  }, [video]);

  const thumbs = useMemo(
    () => khung.map((k) => (k ? k.toDataURL("image/jpeg", 0.7) : null)),
    [khung],
  );
  const daLuuUrl = useMemo(
    () => daLuu.map((c) => c.toDataURL("image/jpeg", 0.7)),
    [daLuu],
  );

  // Vòng vẽ Konva: FPS, zoom, ghi nét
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

           // Khóa zoom khi đang đếm ngược để ảnh chụp không bị phóng/thu bất ngờ
      if (tt.diem && tt.kieu === "ZOOM" && !dangChupRef.current) {
        const dich = mucPhongTuChum(tt.doChum);
        if (Number.isFinite(dich)) {
          mucPhongRef.current += (dich - mucPhongRef.current) * 0.05; 
          //// 0.05 = chậm, mượt; 0.2 = nhanh; 1 = tức thì
        }
      }
      if (!Number.isFinite(mucPhongRef.current)) mucPhongRef.current = 1;
            mucPhongRef.current = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, mucPhongRef.current)); 
            // chặn zoom ngoài khoảng cho phép
      imgRef.current?.scale({ x: mucPhongRef.current, y: mucPhongRef.current });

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

  const veTienTrinh = (ctx: Context, shape: KShape) => {
    const { tienTrinh } = thongTinRef.current;
    if (tienTrinh <= 0) return;
    shape.stroke("#ffd400");
    ctx.beginPath();
    ctx.arc(RONG / 2, 60, 28, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * tienTrinh);
    ctx.strokeShape(shape);
  };

  const datLai = () => {
    reset();
    mucPhongRef.current = 1;
    setMucPhongHienThi(1);
    netRef.current = [];
    netHienTaiRef.current = null;
  };

    const taiVeCanvas = (c: HTMLCanvasElement) => {
    const a = document.createElement("a");
    a.href = c.toDataURL("image/png");
    a.download = `photobooth-${Date.now()}.png`;
    a.click();
  };
  const taiVe = () => {
    if (anhHienTai) taiVeCanvas(anhHienTai);
  };

  const dangXem = buocCho !== null;
  const mau = buocCho?.loai === "MAU" ? buocCho : null;
  const dangXoay = buocCho?.loai === "XOAY";

  const xoay = (delta: number) =>
    capNhatXemTruoc((truoc) =>
      truoc && truoc.loai === "XOAY"
        ? { loai: "XOAY", goc: truoc.goc + delta }
        : { loai: "XOAY", goc: delta },
    );
  const moChinhMau = () => capNhatXemTruoc(() => ({ loai: "MAU", ...MAU_MAC_DINH }));
  const datMau = (p: Partial<Omit<BuocMau, "loai">>) =>
    capNhatXemTruoc(
      (truoc) =>
        truoc && truoc.loai === "MAU"
          ? { ...truoc, ...p }
          : { loai: "MAU", ...MAU_MAC_DINH, ...p },
      Object.keys(p)[0], // kéo liên tiếp cùng một thanh trượt = một thao tác Hoàn tác
    );

  const sanSang = trangThai === "SAN_SANG";

  return (
    <div style={{ width: RONG }}>
            <div
        style={{
          position: "relative",
          width: RONG,
          height: CAO,
          background: "#111",
          overflow: "hidden", // cắt nền mờ tràn ra ngoài, tránh chặn chuột ở bảng nút bên dưới
        }}
      >
        {/* Nền mờ: hiện ra khi phóng nhỏ */}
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

        {/* Canvas lật bằng CSS: ảnh, khung xương và nét vẽ luôn khớp nhau */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            transform: LAT_GUONG ? "scaleX(-1)" : "none",
            transformOrigin: "center",
            zIndex: 1,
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

        {sanSang && (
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
                  bottom: 16,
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
          </>
        )}

        {/* Đếm ngược (SF01): nằm trên cùng, khung hình lấy từ lớp dưới */}
        {dang && (
          <div
            style={{
              position: "absolute",
              inset: 0,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              pointerEvents: "none",
              zIndex: 4,
            }}
          >
            <div
              style={{
                fontSize: 180,
                fontWeight: 700,
                color: "#fff",
                textShadow: "0 0 16px #000",
                lineHeight: 1,
              }}
            >
              {conLai}
            </div>
            <div style={{ color: "#fff", fontSize: 20, textShadow: "0 0 8px #000", marginTop: 8 }}>
              {kieu === 1 ? "Ảnh đơn" : `Khung ${chiSo + 1}/${kieu}`}
            </div>
          </div>
        )}

        {!sanSang && (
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

      {/* Bảng điều khiển: kiểu chụp, nút, khung đã chụp, kết quả */}
      {sanSang && (
                <div
          style={{
            marginTop: 12,
            display: "flex",
            flexDirection: "column",
            gap: 12,
            position: "relative",
            zIndex: 5, // luôn nằm trên mọi lớp absolute của khung canvas
          }}
        >
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            {KIEU_OPTIONS.map((o) => (
              <button
                key={o.k}
                onClick={() => setKieu(o.k)}
                disabled={dang}
                style={{ fontWeight: kieu === o.k ? 700 : 400 }}
              >
                {o.nhan}
              </button>
            ))}
            <button onClick={batChup} disabled={dang}>
              Chụp (nút)
            </button>
                       <button onClick={datLai} disabled={dang}>
              Xóa & đặt lại
            </button>
                        <button
              onClick={() => {
                mucPhongRef.current = 1;
                setMucPhongHienThi(1);
              }}
              disabled={dang}
            >
              Zoom 1x
            </button>
          </div>

          {loi && (
            <p role="alert" style={{ color: "#f66", margin: 0 }}>
              {loi}
            </p>
          )}

          {khung.some((k) => k !== null) && (
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
              {khung.map((_, i) => (
                <div key={i} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                  {thumbs[i] ? (
                    <img src={thumbs[i] ?? undefined} alt={`Khung ${i + 1}`} width={120} style={{ border: "1px solid #444" }} />
                  ) : (
                    <div style={{ width: 120, height: 90, background: "#333" }} />
                  )}
                  <button onClick={() => chupLai(i)} disabled={dang}>
                    Chụp lại {kieu === 1 ? "" : i + 1}
                  </button>
                </div>
              ))}
            </div>
          )}

          {ketQua && !dang && (
            <div style={{ display: "flex", gap: 16, alignItems: "flex-start", flexWrap: "wrap" }}>
              <CanvasAnh anh={anhXemTruoc ?? anhHienTai} maxW={480} maxH={520} />

              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 8,
                  minWidth: 260,
                  position: "sticky", // luôn nằm trong tầm nhìn khi cuộn qua dải ảnh cao
                  top: 8,
                  alignSelf: "flex-start",
                }}
              >
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <button onClick={hoanTac} disabled={!coTheHoanTac}>
                    Hoàn tác
                  </button>
                  <button onClick={lamLai} disabled={!coTheLamLai || dangXem}>
                    Làm lại
                  </button>
                  <button onClick={taiVe} disabled={dangXem}>
                    Tải ảnh về
                  </button>
                </div>

                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <button onClick={() => xoay(-90)} disabled={mau !== null}>
                    Xoay trái 90°
                  </button>
                  <button onClick={() => xoay(90)} disabled={mau !== null}>
                    Xoay phải 90°
                  </button>
                  <button onClick={moChinhMau} disabled={dangXoay || mau !== null}>
                    Chỉnh màu
                  </button>
                </div>

                {mau && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 6, color: "#fff", font: "13px sans-serif" }}>
                    <label>
                      Độ sáng {mau.sang}%
                      <input
                        type="range"
                        min={50}
                        max={150}
                        value={mau.sang}
                        onChange={(e) => datMau({ sang: Number(e.target.value) })}
                        style={{ width: "100%" }}
                      />
                    </label>
                    <label>
                      Tương phản {mau.tuongPhan}%
                      <input
                        type="range"
                        min={50}
                        max={150}
                        value={mau.tuongPhan}
                        onChange={(e) => datMau({ tuongPhan: Number(e.target.value) })}
                        style={{ width: "100%" }}
                      />
                    </label>
                    <label>
                      Bão hòa {mau.baoHoa}%
                      <input
                        type="range"
                        min={0}
                        max={200}
                        value={mau.baoHoa}
                        onChange={(e) => datMau({ baoHoa: Number(e.target.value) })}
                        style={{ width: "100%" }}
                      />
                    </label>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      {(Object.keys(NHAN_BO_LOC) as KieuBoLoc[]).map((k) => (
                        <button
                          key={k}
                          onClick={() => datMau({ boLoc: k })}
                          style={{ fontWeight: mau.boLoc === k ? 700 : 400 }}
                        >
                          {NHAN_BO_LOC[k]}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {dangXem && (
                  <div style={{ display: "flex", gap: 8 }}>
                    <button onClick={xacNhan}>Xác nhận</button>
                    <button onClick={huyXemTruoc}>Hủy</button>
                  </div>
                )}
              </div>
            </div>
          )}
                              {daLuuUrl.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <div style={{ color: "#fff", font: "14px sans-serif" }}>
                Đã chụp trước đó ({daLuuUrl.length})
              </div>
              <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
                {daLuuUrl.map((url, i) => (
                  <div key={i} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                    <img
                      src={url}
                      alt={`Kết quả cũ ${i + 1}`}
                      style={{ height: 120, border: "1px solid #444" }}
                    />
                    <button onClick={() => taiVeCanvas(daLuu[i])}>Tải về</button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}