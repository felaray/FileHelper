"use client";

import type { SmartClassification } from "@/types";
import { CATEGORY_COLORS, CATEGORY_LABELS } from "@/types";

interface FileInspectorProps {
    file: SmartClassification | null;
    onOpenFile: (path: string) => void;
    onOpenFolder: (path: string) => void;
}

// File type icons mapping
const FILE_TYPE_ICONS: Record<string, string> = {
    "SSL憑證": "🔐",
    "憑證": "📜",
    "設定檔": "⚙️",
    "原始碼": "💻",
    "文件": "📄",
    "圖片": "🖼️",
    "影片": "🎬",
    "音訊": "🎵",
    "壓縮檔": "📦",
    "安裝檔": "💿",
    "資料檔": "📊",
    "私鑰": "🔑",
    "JSON": "📋",
    "YAML": "📝",
    "Markdown": "📝",
    "腳本": "📜",
};

function getFileTypeIcon(fileType: string): string {
    for (const [key, icon] of Object.entries(FILE_TYPE_ICONS)) {
        if (fileType.includes(key)) return icon;
    }
    return "📄";
}

export function FileInspector({ file, onOpenFile, onOpenFolder }: FileInspectorProps) {
    if (!file) {
        return (
            <div className="h-full flex flex-col items-center justify-center p-6 text-center">
                <div className="w-16 h-16 rounded-full bg-gray-800/50 flex items-center justify-center mb-4">
                    <svg className="w-8 h-8 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={1.5}
                            d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                        />
                    </svg>
                </div>
                <p className="text-gray-500 text-sm">選擇檔案以查看詳細資訊</p>
            </div>
        );
    }

    const categoryColor = CATEGORY_COLORS[file.category] || CATEGORY_COLORS.unknown;
    const categoryLabel = CATEGORY_LABELS[file.category] || "未分類";
    const fileTypeIcon = getFileTypeIcon(file.file_type);

    // Extract folder path
    const folderPath = file.path.substring(0, file.path.lastIndexOf("\\")) || file.path.substring(0, file.path.lastIndexOf("/"));

    return (
        <div className="h-full flex flex-col overflow-hidden">
            {/* Header */}
            <div className="p-4 border-b border-gray-700/50">
                <div className="flex items-start gap-3">
                    {/* File icon */}
                    <div
                        className="w-12 h-12 rounded-xl flex items-center justify-center text-2xl flex-shrink-0"
                        style={{ backgroundColor: `${categoryColor}20` }}
                    >
                        {fileTypeIcon}
                    </div>

                    {/* File name and type */}
                    <div className="flex-1 min-w-0">
                        <h3 className="font-medium text-white truncate" title={file.filename}>
                            {file.filename}
                        </h3>
                        <p className="text-sm text-gray-400">{file.file_type}</p>
                    </div>
                </div>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {/* Category badge */}
                <div>
                    <label className="text-xs text-gray-500 uppercase tracking-wide">分類</label>
                    <div className="mt-1 flex items-center gap-2">
                        <span
                            className="w-3 h-3 rounded-sm"
                            style={{ backgroundColor: categoryColor }}
                        />
                        <span className="text-gray-200">{categoryLabel}</span>
                        <span className="text-xs text-gray-500">
                            ({Math.round(file.confidence * 100)}% 信心度)
                        </span>
                    </div>
                </div>

                {/* Purpose */}
                <div>
                    <label className="text-xs text-gray-500 uppercase tracking-wide">用途</label>
                    <p className="mt-1 text-gray-300 text-sm">{file.purpose || "無說明"}</p>
                </div>

                {/* Project */}
                {file.project && (
                    <div>
                        <label className="text-xs text-gray-500 uppercase tracking-wide">所屬專案</label>
                        <p className="mt-1 text-purple-400 text-sm">📁 {file.project}</p>
                    </div>
                )}

                {/* All Tags */}
                <div>
                    <label className="text-xs text-gray-500 uppercase tracking-wide">
                        所有標籤 ({file.tags.length})
                    </label>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                        {file.tags.length > 0 ? (
                            file.tags.map((tag) => (
                                <span
                                    key={tag}
                                    className="px-2 py-0.5 rounded-full text-xs bg-blue-500/20 text-blue-400 border border-blue-500/30"
                                >
                                    {tag}
                                </span>
                            ))
                        ) : (
                            <span className="text-gray-500 text-sm">無標籤</span>
                        )}
                    </div>
                </div>

                {/* File path */}
                <div>
                    <label className="text-xs text-gray-500 uppercase tracking-wide">完整路徑</label>
                    <div className="mt-1 p-2 bg-gray-900/50 rounded-lg border border-gray-700/50">
                        <p className="text-xs text-gray-400 font-mono break-all">{file.path}</p>
                    </div>
                    <button
                        onClick={() => navigator.clipboard.writeText(file.path)}
                        className="mt-1 text-xs text-blue-400 hover:text-blue-300 hover:underline"
                    >
                        📋 複製路徑
                    </button>
                </div>

                {/* LLM indicator */}
                {file.llm_used && (
                    <div className="flex items-center gap-2 text-xs text-gray-500">
                        <span className="w-2 h-2 rounded-full bg-green-500"></span>
                        AI 分析
                    </div>
                )}
            </div>

            {/* Actions */}
            <div className="p-4 border-t border-gray-700/50 space-y-2">
                <button
                    onClick={() => onOpenFile(file.path)}
                    className="w-full px-4 py-2.5 bg-gradient-to-r from-blue-500 to-purple-600 text-white text-sm font-medium rounded-xl hover:from-blue-600 hover:to-purple-700 transition-all flex items-center justify-center gap-2"
                >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                    </svg>
                    開啟檔案
                </button>
                <button
                    onClick={() => onOpenFolder(folderPath)}
                    className="w-full px-4 py-2 bg-gray-700/50 text-gray-300 text-sm font-medium rounded-xl hover:bg-gray-600/50 transition-all flex items-center justify-center gap-2"
                >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
                    </svg>
                    開啟所在資料夾
                </button>
            </div>
        </div>
    );
}
