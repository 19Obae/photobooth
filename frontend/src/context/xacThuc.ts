// ===== frontend/src/context/xacThuc.ts (FILE MỚI) =====
import { createContext } from "react";
import type { NguoiDung } from "../api/xacThuc";

export interface GiaTriXacThuc {
  nguoiDung: NguoiDung | null;
  dangKhoiPhuc: boolean; // đang kiểm tra token đã lưu
  phienHetHan: boolean;
  dangNhap: (email: string, matKhau: string) => Promise<void>;
  dangKy: (hoTen: string, email: string, matKhau: string) => Promise<void>;
  dangXuat: () => void;
}
export const XacThucContext = createContext<GiaTriXacThuc | null>(null);