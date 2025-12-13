# FileHelper

**AI 驅動的智慧檔案分類與重複偵測工具**

利用本地 LLM (ROCm 7 + AMD GPU) 分析檔案路徑語意，結合規則引擎進行智慧分類，並透過 Hash 比對找出重複檔案。

---

## ✨ 功能特色

### 🏷️ 智慧分類
- **規則引擎**：依據路徑關鍵字 + 副檔名快速分類 (毫秒級)
- **LLM 分析**：透過本地 LLM 理解路徑語意，提供更精準的分類建議
- **信心分數**：每個分類結果都附帶信心分數和判斷原因

### 🔍 重複檔案偵測
- **完全重複**：SHA-256 Hash 比對，找出內容完全相同的檔案
- **效能優化**：先用檔案大小分桶，再計算 Hash，大幅減少 I/O

### 🖼️ 圖片內容分析 (規劃中)
- 使用 Vision LLM 分析圖片內容
- 自動識別截圖、文件照片、照片類型

---

## 🏗️ 技術架構

```
┌─────────────────────────────────────────────────────────┐
│                    FileHelper                           │
├─────────────────────────────────────────────────────────┤
│                                                         │
│   ┌─────────────────────────────────────────────────┐   │
│   │          Next.js (Frontend + API Gateway)       │   │
│   │                 localhost:3000                  │   │
│   │                                                 │   │
│   │   ┌──────────┐ ┌──────────┐ ┌───────────────┐   │   │
│   │   │   掃描    │ │  分類     │ │   重複偵測    │   │   │
│   │   │   UI     │ │  結果     │ │   結果       │   │   │
│   │   └──────────┘ └──────────┘ └───────────────┘   │   │
│   └──────────────────────┬──────────────────────────┘   │
│                          │ HTTP API                     │
│   ┌──────────────────────▼──────────────────────────┐   │
│   │         Python FastAPI (LLM Service)            │   │
│   │                 localhost:8000                  │   │
│   │                                                 │   │
│   │   ┌─────────────────────────────────────────┐   │   │
│   │   │       PyTorch + ROCm 7 RC               │   │   │
│   │   │   ┌─────────────┐  ┌─────────────────┐  │   │   │
│   │   │   │ Qwen2.5     │  │ LLaVA (Vision)  │  │   │   │
│   │   │   │ 路徑分類     │  │ 圖片分析        │  │   │   │
│   │   │   └─────────────┘  └─────────────────┘  │   │   │
│   │   └─────────────────────────────────────────┘   │   │
│   └─────────────────────────────────────────────────┘   │
│                          │                              │
│                    AMD GPU (9070 XT)                    │
│                       ROCm 7 RC                         │
└─────────────────────────────────────────────────────────┘
```

---

## 📁 專案結構

```
FileHelper/
├── frontend/                    # Next.js 前端
│   ├── src/
│   │   ├── app/                 # App Router
│   │   │   ├── page.tsx         # 主頁面
│   │   │   ├── settings/        # 設定頁面
│   │   │   └── api/             # API Routes (Gateway)
│   │   ├── components/          # React 元件
│   │   │   ├── FileTree.tsx
│   │   │   ├── CategoryView.tsx
│   │   │   └── DuplicateList.tsx
│   │   ├── lib/                 # 工具函式
│   │   │   ├── scanner.ts       # 檔案掃描
│   │   │   ├── hasher.ts        # Hash 計算
│   │   │   └── rules.ts         # 規則引擎
│   │   └── types/
│   │       └── index.ts
│   ├── package.json
│   └── next.config.ts
│
├── backend/                     # Python FastAPI 後端
│   ├── app/
│   │   ├── main.py              # FastAPI 入口
│   │   ├── routers/
│   │   │   ├── classify.py      # 分類 API
│   │   │   └── vision.py        # 圖片分析 API
│   │   ├── services/
│   │   │   ├── llm_service.py   # LLM 推理服務
│   │   │   └── vision_service.py
│   │   ├── models/
│   │   │   └── schemas.py       # Pydantic schemas
│   │   └── prompts/
│   │       ├── classify.py      # 分類 prompts
│   │       └── vision.py        # 圖片分析 prompts
│   ├── requirements.txt
│   └── pyproject.toml
│
├── config/
│   ├── rules.json               # 分類規則
│   └── categories.json          # 類別定義
│
├── README.md
└── docker-compose.yml           # (可選) 容器化部署
```

---

## 🔧 環境需求

### 硬體
- **GPU**: AMD Radeon RX 9070 XT / 9070 / 9060 XT (RDNA 4)
- **VRAM**: 16GB (可跑 14B 參數模型)

### 軟體
- **OS**: Windows 11
- **Python**: 3.13
- **Node.js**: 20+
- **Visual Studio 2022** (含 MSVC v143, C++ ATL, CMake Tools, Windows 11 SDK)

### ROCm 7 RC 安裝
```powershell
# 建立 Python 虛擬環境
py -V:3.13 -m venv .venv
.\.venv\Scripts\activate

# 安裝 PyTorch (RDNA 4)
python -m pip install --index-url https://d2awnip2yjpvqn.cloudfront.net/v2/gfx120X-all/ torch torchvision torchaudio

# 驗證
python -c "import torch; print(torch.cuda.is_available())"
```

---

## 🚀 快速開始

### 1. 克隆專案
```bash
git clone https://github.com/yourusername/FileHelper.git
cd FileHelper
```

### 2. 啟動後端 (Python)
```powershell
cd backend
py -V:3.13 -m venv .venv
.\.venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

### 3. 啟動前端 (Next.js)
```powershell
cd frontend
npm install
npm run dev
```

### 4. 開啟瀏覽器
訪問 http://localhost:3000

---

## 📊 分類類別

| 類別 | 說明 | 範例副檔名 |
|------|------|-----------|
| `work_docs` | 工作文件 | .doc, .docx, .pdf, .md |
| `spreadsheets_finance` | 表格/財務 | .xlsx, .csv |
| `presentations` | 簡報 | .pptx, .key |
| `images` | 圖片 | .png, .jpg, .webp, .svg |
| `videos` | 影片 | .mp4, .mov, .mkv |
| `audio` | 音訊 | .mp3, .wav, .m4a |
| `code` | 程式碼 | .ts, .py, .cs, .go |
| `archives` | 壓縮檔 | .zip, .7z, .rar |
| `apps_installers` | 安裝檔 | .exe, .msi, .dmg |
| `temp_cache` | 暫存/快取 | tmp, cache, node_modules |
| `backups` | 備份 | .bak, .backup |
| `unknown` | 未分類 | - |

---

## 🧠 LLM 模型建議

| 模型 | VRAM | 用途 | 建議 |
|------|------|------|------|
| `Qwen/Qwen2.5-7B-Instruct` | ~5GB | 快速分類 | 開發測試用 |
| `Qwen/Qwen2.5-14B-Instruct` | ~10GB | 生產分類 | ⭐ 推薦 |
| `llava-hf/llava-v1.6-mistral-7b-hf` | ~8GB | 圖片分析 | Vision 功能 |

---

## 📄 輸出格式

### 分類結果
```json
{
  "files": [
    {
      "path": "D:/Downloads/report_final.pdf",
      "ext": ".pdf",
      "size": 1234567,
      "category": "work_docs",
      "subcategory": null,
      "confidence": 0.85,
      "reasons": ["ext:.pdf -> work_docs", "llm: 檔名包含 report，判斷為工作文件"]
    }
  ]
}
```

### 重複檔案
```json
{
  "duplicates": [
    {
      "hash": "sha256:a1b2c3...",
      "size": 1234567,
      "paths": [
        "D:/Downloads/report.pdf",
        "D:/Work/Archive/report.pdf"
      ]
    }
  ]
}
```

---

## 📝 License

MIT
