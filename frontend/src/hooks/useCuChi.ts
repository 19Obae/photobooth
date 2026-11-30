import { useEffect, useRef, useState } from "react";
import { FilesetResolver, HandLandmarker, type NormalizedLandmark } from "@mediapipe/tasks-vision";
import { CAU_HINH_MAC_DINH, type CauHinhCuChi } from "../gesture/cauHinhCuChi";
import { MayTrangThaiST1, type TrangThaiST1, type TuyChonST1 } from "../gesture/mayTrangThaiST1";
import {
  phanLoaiCuChi,
  tinhDoChumToanBan,
  type KieuCuChi,
} from "../gesture/nhanDienCuChi";

export type TrangThaiAI = "DANG_TAI" | "SAN_SANG" | "LOI";

/** Dữ liệu đổi mỗi khung hình: để trong ref, KHÔNG dùng state */
export interface ThongTinTay {
  diem: NormalizedLandmark[] | null;
  kieu: KieuCuChi;
  tienTrinh: number;
  doChum: number; // độ chụm toàn bàn tay (dùng cho zoom), mặc định 1
}

const layTuyChon = (c: CauHinhCuChi): TuyChonST1 => ({
  thoiGianGiuOnDinhMs: c.thoiGianGiuOnDinhMs,
  khoangNghiMs: c.khoangNghiGiuaHaiLanChupMs,
  dungSaiMatCuChiMs: 200,
});

export function useCuChi(
  video: HTMLVideoElement | null,
  onLenhChup: () => void,
  cauHinh: CauHinhCuChi = CAU_HINH_MAC_DINH,
) {
  const [trangThaiAI, setTrangThaiAI] = useState<TrangThaiAI>("DANG_TAI");
  const [trangThaiST1, setTrangThaiST1] = useState<TrangThaiST1>("CHO");
  const [kieuCuChi, setKieuCuChi] = useState<KieuCuChi>("KHONG");
  const [thongBao, setThongBao] = useState("");
  const [coTay, setCoTay] = useState(false);
  const [fpsAI, setFpsAI] = useState(0);
  const thongTinRef = useRef<ThongTinTay>({
    diem: null,
    kieu: "KHONG",
    tienTrinh: 0,
    doChum: 1,
  });
  const cbRef = useRef(onLenhChup);
  const cauHinhRef = useRef(cauHinh);

  useEffect(() => {
    cbRef.current = onLenhChup;
    cauHinhRef.current = cauHinh;
  });

  useEffect(() => {
    if (!video) return;
    let huy = false;
    let landmarker: HandLandmarker | null = null;
    let idLap = 0;
    let lanCuoi = -1;
    let demAI = 0;
    let mocAI = performance.now();
    const coRVFC = "requestVideoFrameCallback" in video;
    const may = new MayTrangThaiST1(layTuyChon(cauHinhRef.current));

    const datLich = () => {
      idLap = coRVFC
        ? video.requestVideoFrameCallback((tm) => xuLy(tm))
        : requestAnimationFrame((tm) => xuLy(tm));
    };

    const xuLy = (tm: number) => {
      if (huy || !landmarker) return;
      try {
        if (video.readyState >= 2 && video.videoHeight > 0 && tm > lanCuoi) {
          lanCuoi = tm;
          const cfg = cauHinhRef.current;
          const tyLe = video.videoWidth / video.videoHeight;

          const diem = landmarker.detectForVideo(video, tm).landmarks[0] ?? null;
          const kieu: KieuCuChi = diem ? phanLoaiCuChi(diem, tyLe) : "KHONG";

          setCoTay(diem !== null);
          demAI++;
          if (tm - mocAI >= 1000) {
            setFpsAI(demAI);
            demAI = 0;
            mocAI = tm;
          }

          may.capNhatTuyChon(layTuyChon(cfg));
          const suKien = may.capNhat(tm, diem !== null, kieu === "CHUP");
          thongTinRef.current = {
            diem,
            kieu,
            tienTrinh: may.tienTrinh,
            doChum: diem ? tinhDoChumToanBan(diem, tyLe) : 1,
          };

          setTrangThaiST1(may.trangThai);
          setKieuCuChi(kieu);
          for (const sk of suKien) {
            if (sk.loai === "THONG_BAO") setThongBao(sk.noiDung);
            else if (sk.loai === "XOA_THONG_BAO") setThongBao("");
            else cbRef.current(); // phatLenhChup()
          }
        }
      } catch (loi) {
        console.error("Lỗi nhận diện bàn tay:", loi);
        setTrangThaiAI("LOI");
        return;
      }
      datLich();
    };

    (async () => {
      try {
        const vision = await FilesetResolver.forVisionTasks(`${import.meta.env.BASE_URL}wasm`);
        const tao = (delegate: "GPU" | "CPU") =>
          HandLandmarker.createFromOptions(vision, {
            baseOptions: {
              modelAssetPath: `${import.meta.env.BASE_URL}models/hand_landmarker.task`,
              delegate,
            },
            runningMode: "VIDEO",
            numHands: 1,
            minHandDetectionConfidence: cauHinhRef.current.nguongNhanBietCuChi,
            minHandPresenceConfidence: cauHinhRef.current.nguongNhanBietCuChi,
            minTrackingConfidence: 0.8, // ĐỔI: trước là 0.5
          });
        let lm: HandLandmarker;
        try {
          lm = await tao("GPU");
        } catch {
          lm = await tao("CPU");
        }
        if (huy) {
          lm.close();
          return;
        }
        landmarker = lm;
        setTrangThaiAI("SAN_SANG");
        datLich();
      } catch (loi) {
        console.error("Không tải được mô hình nhận diện:", loi);
        if (!huy) setTrangThaiAI("LOI");
      }
    })();

    return () => {
      huy = true;
      if (coRVFC) video.cancelVideoFrameCallback(idLap);
      else cancelAnimationFrame(idLap);
      landmarker?.close();
    };
  }, [video]);

  return { trangThaiAI, trangThaiST1, kieuCuChi, thongBao, thongTinRef, coTay, fpsAI };
}