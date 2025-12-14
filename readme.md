# FileHelper v0.3

**AI 驅動的智慧檔案分類與管理工具**

使用本地 LLM (LM Studio + AMD GPU) 智慧分析資料夾結構，理解檔案用途與歸屬，並偵測重複檔案。

---

## ✨ 功能特色

### 🧠 智慧資料夾分析
- **資料夾上下文理解**：AI 一次分析整個資料夾的檔案列表，理解上下文關係
- **豐富輸出資訊**：
  - `file_type`: 檔案類型 (如: SSL憑證、設定檔、原始碼)
  - `project`: 所屬專案 (從路徑推斷)
  - `purpose`: 用途說明
  - `tags`: 相關標籤 (繁體中文, 2-4字)
  - `category`: 歸類類別
- **.txt 特例處理**：小型文字檔會讀取內容輔助判斷

### 🖥️ 三欄式佈局

```
┌──────────────────────────────────────────────────────┐
│  頂部：路徑輸入 + 分析按鈕 + 進度顯示                  │
├──────────────────────────────────────────────────────┤
│  專案  │ [專案A] [專案B] ...                          │
│  類型  │ [遊戲] [螢幕] [快照] ...                      │
│  特殊  │ [重複]                                       │
├────────────────────────────┬─────────────────────────┤
│                            │                         │
│  樹狀檔案結構 (60%)         │  檔案屬性面板 (40%)      │
│  - 點擊 Tag 自動展開相關    │  - 類型/專案/用途        │
│  - 資料夾顯示彙總 Tags      │  - 完整 Tags 列表       │
│  - 累計分析時間 (HH:MM:SS)  │  - 開啟檔案/資料夾       │
│                            │                         │
└────────────────────────────┴─────────────────────────┘
```

### 🏷️ 全局 Tag 濾鏡 (v0.2 新增)
- 點擊 Tag 泡泡快速篩選檔案
- 資料夾自動展開顯示匹配檔案
- 顏色基於 Tag 名稱雜湊，保持一致性
- 「重複」作為特殊 Tag 顯示

### ⚡ 即時串流分析 (v0.2 新增)
- 每分析完一個資料夾即時更新 UI
- 進度顯示：「分析中... (X/Y 資料夾)」
- 無需等待所有分析完成

### 🔌 LM Studio 整合 (v0.3 新增)
- 使用 LM Studio 作為 LLM 後端 (OpenAI-compatible API)
- 支援任何 GGUF 格式模型 (推薦 qwen2.5-7b-instruct)
- AMD/NVIDIA GPU 加速 (Vulkan/CUDA)
- **自適應批次大小**：從大批次開始，失敗自動減少重試
- **專案一致性**：跨批次追蹤已發現的專案名稱
- **後處理修正**：檔名前綴匹配填補 null 專案

### 🏷️ 分層標籤顯示 (v0.3 新增)
- 專案、類型、特殊標籤分層顯示
- 時間格式化為 HH:MM:SS
- 資料夾顯示累計分析時間

### 📁 檔案總管整合
- 點擊檔案名稱 → 在檔案總管中顯示並選取
- 點擊資料夾路徑 → 直接開啟資料夾

### 📋 日誌與進度
- 即時進度條
- 詳細操作日誌 (含時間戳記和耗時)
- 可隨時取消分析

---

## 🏗️ 技術架構

```
┌─────────────────────────────────────────────────────────────┐
│                     FileHelper v0.3                          │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│   ┌────────────────── Next.js 16 ──────────────────────┐    │
│   │                 localhost:3000                      │    │
│   │                                                     │    │
│   │  ┌─────────────┐ ┌──────────────┐ ┌─────────────┐  │    │
│   │  │ FilterBar   │ │  TreeView    │ │ FileInspec- │  │    │
│   │  │ 分層標籤濾鏡 │ │  樹狀檔案結構 │ │ tor 屬性面板 │  │    │
│   │  └─────────────┘ └──────────────┘ └─────────────┘  │    │
│   │                                                     │    │
│   │   API Routes: /scan, /duplicates, /open             │    │
│   └─────────────────────────┬───────────────────────────┘    │
│                             │ HTTP                           │
│   ┌─────────────────────────▼───────────────────────────┐    │
│   │                Python FastAPI                        │    │
│   │                 localhost:8000                       │    │
│   │   ┌─────────────────────────────────────────────┐   │    │
│   │   │      FolderAnalysisService                  │   │    │
│   │   │   - 自適應批次大小 (100→80→60→...)          │   │    │
│   │   │   - 專案名稱追蹤 & 後處理                    │   │    │
│   │   └──────────────────────┬──────────────────────┘   │    │
│   └──────────────────────────┼──────────────────────────┘    │
│                              │ HTTP (OpenAI API)             │
│   ┌──────────────────────────▼──────────────────────────┐    │
│   │                   LM Studio                          │    │
│   │                 localhost:1234                       │    │
│   │        qwen2.5-7b-instruct (GGUF)                   │    │
│   └──────────────────────────┬──────────────────────────┘    │
│                              │ Vulkan                        │
│                    AMD GPU (RX 9070 XT / RDNA 4)            │
└─────────────────────────────────────────────────────────────┘
```

---

## 📁 專案結構

```
FileHelper/
├── frontend/                      # Next.js 前端
│   ├── src/
│   │   ├── app/
│   │   │   ├── page.tsx           # 三欄式主頁面
│   │   │   └── api/
│   │   │       ├── scan/          # 檔案掃描
│   │   │       ├── duplicates/    # 重複偵測
│   │   │       └── open/          # 開啟路徑
│   │   ├── components/
│   │   │   ├── FilterBar          # Tag 濾鏡泡泡列 (v0.2)
│   │   │   ├── TreeView           # 樹狀檔案結構
│   │   │   ├── FileInspector      # 檔案屬性面板 (v0.2)
│   │   │   ├── DuplicateList      # 重複檔案列表
│   │   │   └── LogModal           # 日誌光箱
│   │   ├── lib/
│   │   │   ├── scanner.ts         # 檔案掃描
│   │   │   ├── hasher.ts          # Hash 計算
│   │   │   └── api.ts             # 後端 API 客戶端
│   │   └── types/
│   │       └── index.ts           # 型別定義
│   └── package.json
│
├── backend/                       # Python FastAPI 後端
│   ├── app/
│   │   ├── main.py                # FastAPI 入口
│   │   ├── routers/
│   │   │   ├── classify.py        # 舊版分類 API
│   │   │   └── folder_router.py   # 資料夾分析 API
│   │   ├── services/
│   │   │   ├── llm_service.py     # LLM 服務
│   │   │   └── folder_service.py  # 資料夾分析服務
│   │   ├── models/
│   │   │   └── schemas.py         # Pydantic schemas
│   │   └── prompts/
│   │       ├── classify.py        # 分類 prompts
│   │       └── folder_analysis.py # 資料夾分析 prompts
│   └── requirements.txt
│
└── README.md
```

---

## 🔧 環境需求

| 項目 | 需求 |
|------|------|
| **OS** | Windows 11 |
| **GPU** | AMD RDNA 4 (RX 9070 XT/9070/9060 XT) |
| **VRAM** | 16GB+ (3B 模型約 3GB) |
| **Python** | 3.13 |
| **Node.js** | 20+ |

---

## 🚀 快速開始

### 1. 後端 (Python + ROCm)
```powershell
cd backend
py -V:3.13 -m venv .venv
.\.venv\Scripts\activate

# ROCm 7 PyTorch (RDNA 4)
pip install --index-url https://d2awnip2yjpvqn.cloudfront.net/v2/gfx120X-all/ torch torchvision torchaudio

pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

### 2. 前端 (Next.js)
```powershell
cd frontend
npm install
npm run dev
```

### 3. 開啟瀏覽器
http://localhost:3000

---

## 📊 分類類別

| 類別 | 中文 | 顏色 |
|------|------|------|
| `work_docs` | 工作文件 | 🔵 藍色 |
| `spreadsheets_finance` | 表格/財務 | 🟢 綠色 |
| `presentations` | 簡報 | 🟡 琥珀 |
| `images` | 圖片 | 🩷 粉紅 |
| `videos` | 影片 | 🟣 紫色 |
| `audio` | 音訊 | 🔵 青色 |
| `code` | 程式碼 | 💙 靛藍 |
| `archives` | 壓縮檔 | ⚪ 石灰 |
| `apps_installers` | 安裝檔 | 🔴 紅色 |
| `temp_cache` | 暫存/快取 | ⚫ 灰色 |
| `backups` | 備份 | 🟠 橙色 |
| `certificates` | 憑證/安全 | 🩵 青綠 |
| `config` | 設定檔 | 💜 紫色 |
| `data` | 資料檔 | 🩵 天藍 |
| `unknown` | 未分類 | ⚫ 灰色 |

---

## 📄 API 端點

### 後端 (localhost:8000)

| 方法 | 路徑 | 說明 |
|------|------|------|
| GET | `/health` | 健康檢查 |
| POST | `/api/folder/analyze` | 智慧資料夾分析 (批次) |
| POST | `/api/folder/analyze-single-folder` | 單一資料夾分析 (串流) |
| POST | `/api/classify` | 舊版檔案分類 |

### 前端 API Routes (localhost:3000)

| 方法 | 路徑 | 說明 |
|------|------|------|
| POST | `/api/scan` | 掃描目錄 |
| POST | `/api/duplicates` | 偵測重複檔案 |
| POST | `/api/open` | 開啟檔案/資料夾 |

---

## 📤 輸出範例

### 智慧分類結果
```json
{
  "results": [
    {
      "path": "E:/Dev/Project/cert/server.crt",
      "filename": "server.crt",
      "file_type": "SSL 憑證",
      "project": "Project",
      "purpose": "HTTPS 加密用的伺服器憑證",
      "tags": ["資安", "憑證", "網頁"],
      "category": "certificates",
      "confidence": 0.9,
      "llm_used": true
    }
  ],
  "folders_processed": 5,
  "total_files": 42
}
```

---

## 📋 更新日誌

### v0.2.1 (2024-12-13)
- ✨ **三欄式佈局**：左側樹狀圖 60%、右側屬性面板 40%
- ✨ **Tag 濾鏡列**：點擊 Tag 快速篩選，「重複」作為特殊 Tag
- ✨ **FileInspector 面板**：顯示完整檔案屬性
- ✨ **資料夾屬性**：展開時顯示彙總 Tags 和分析耗時
- ✨ **自動展開**：點選 Tag 濾鏡自動展開相關資料夾
- ✨ **即時串流分析**：逐資料夾更新 UI
- 🔧 **繁體中文標籤**：標籤限 2-4 個中文字
- 🔧 **一致的顏色**：Tag 顏色基於雜湊值，確保一致性
- 🗑️ 移除舊版 Tab 切換 UI

### v0.1 (初版)
- 智慧資料夾分析
- 三種檢視模式 (分類/樹狀/重複)
- ROCm 7 + Qwen2.5-3B 支援

---

## 🗺️ Roadmap

### v0.3 (規劃中)
- [ ] 圖片內容分析 (Vision LLM)
- [ ] 批次檔案操作 (移動、刪除)
- [ ] 分類規則自訂
- [ ] 匯出報告 (CSV, JSON)

### v0.4 (規劃中)
- [ ] 監控模式 (Watch Mode)
- [ ] 自動分類與整理
- [ ] 多語言支援

---

## 📝 License

MIT
