// ===== frontend/src/hooks/useXacThuc.ts (FILE MỚI) =====
import { useContext } from "react";
import { XacThucContext, type GiaTriXacThuc } from "../context/xacThuc";

export function useXacThuc(): GiaTriXacThuc {
  const g = useContext(XacThucContext);
  if (!g) throw new Error("useXacThuc phải nằm trong XacThucProvider.");
  return g;
}