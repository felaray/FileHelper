/**
 * Type definitions for FileHelper
 */

export interface FileInfo {
  path: string;
  name: string;
  ext: string;
  size: number;
  mtime?: string;
}

export interface Classification {
  path: string;
  category: string;
  subcategory?: string;
  confidence: number;
  reasons: string[];
  llm_used: boolean;
}

// Smart classification with rich metadata
export interface SmartClassification {
  path: string;
  filename: string;
  file_type: string;
  project: string | null;
  purpose: string;
  tags: string[];
  category: string;
  confidence: number;
  llm_used: boolean;
}

export interface ClassifyRequest {
  files: FileInfo[];
  use_llm?: boolean;
}

export interface ClassifyResponse {
  results: Classification[];
  total_files: number;
  llm_classifications: number;
}

export interface DuplicateGroup {
  hash: string;
  size: number;
  paths: string[];
}

export interface ScanResult {
  files: FileInfo[];
  totalSize: number;
  scanTime: number;
}

export interface CategoryStats {
  category: string;
  label: string;
  count: number;
  totalSize: number;
  files: Classification[];
}

// Category labels in Chinese
export const CATEGORY_LABELS: Record<string, string> = {
  work_docs: "工作文件",
  spreadsheets_finance: "表格/財務",
  presentations: "簡報",
  images: "圖片",
  videos: "影片",
  audio: "音訊",
  code: "程式碼",
  archives: "壓縮檔",
  apps_installers: "安裝檔",
  temp_cache: "暫存/快取",
  backups: "備份",
  certificates: "憑證/安全",
  config: "設定檔",
  data: "資料檔",
  unknown: "未分類",
};

// Category colors for UI
export const CATEGORY_COLORS: Record<string, string> = {
  work_docs: "#3B82F6",       // blue
  spreadsheets_finance: "#10B981", // green
  presentations: "#F59E0B",    // amber
  images: "#EC4899",           // pink
  videos: "#8B5CF6",           // purple
  audio: "#06B6D4",            // cyan
  code: "#6366F1",             // indigo
  archives: "#78716C",         // stone
  apps_installers: "#EF4444",  // red
  temp_cache: "#9CA3AF",       // gray
  backups: "#F97316",          // orange
  certificates: "#14B8A6",     // teal
  config: "#A855F7",           // purple
  data: "#0EA5E9",             // sky
  unknown: "#6B7280",          // gray
};

