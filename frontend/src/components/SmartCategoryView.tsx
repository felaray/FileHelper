"use client";

import { useState } from "react";
import type { SmartClassification } from "@/types";
import { CATEGORY_LABELS, CATEGORY_COLORS } from "@/types";

interface SmartCategoryViewProps {
    results: SmartClassification[];
}

export function SmartCategoryView({ results }: SmartCategoryViewProps) {
    const [expandedCategory, setExpandedCategory] = useState<string | null>(null);
    const [viewMode, setViewMode] = useState<"category" | "project">("category");

    // Function to open file/folder in Windows Explorer
    const openPath = async (filePath: string, openFolder: boolean) => {
        try {
            await fetch("/api/open", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ filePath, openFolder }),
            });
        } catch (error) {
            console.error("Failed to open path:", error);
        }
    };

    // Group by category
    const byCategory = results.reduce(
        (acc, item) => {
            const cat = item.category || "unknown";
            if (!acc[cat]) acc[cat] = [];
            acc[cat].push(item);
            return acc;
        },
        {} as Record<string, SmartClassification[]>
    );

    // Group by project
    const byProject = results.reduce(
        (acc, item) => {
            const proj = item.project || "無專案";
            if (!acc[proj]) acc[proj] = [];
            acc[proj].push(item);
            return acc;
        },
        {} as Record<string, SmartClassification[]>
    );

    const groups = viewMode === "category" ? byCategory : byProject;

    const toggleExpand = (key: string) => {
        setExpandedCategory(expandedCategory === key ? null : key);
    };

    return (
        <div className="space-y-4">
            {/* View mode toggle */}
            <div className="flex gap-2 mb-4">
                <button
                    onClick={() => setViewMode("category")}
                    className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${viewMode === "category"
                        ? "bg-blue-500/20 text-blue-400 border border-blue-500/30"
                        : "text-gray-400 hover:text-white hover:bg-gray-700/50"
                        }`}
                >
                    按類別
                </button>
                <button
                    onClick={() => setViewMode("project")}
                    className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${viewMode === "project"
                        ? "bg-purple-500/20 text-purple-400 border border-purple-500/30"
                        : "text-gray-400 hover:text-white hover:bg-gray-700/50"
                        }`}
                >
                    按專案
                </button>
            </div>

            {/* Category/Project groups */}
            {Object.entries(groups)
                .sort((a, b) => b[1].length - a[1].length)
                .map(([key, items]) => {
                    const isExpanded = expandedCategory === key;
                    const categoryColor =
                        viewMode === "category"
                            ? CATEGORY_COLORS[key] || CATEGORY_COLORS.unknown
                            : "#A855F7";
                    const label =
                        viewMode === "category"
                            ? CATEGORY_LABELS[key] || key
                            : key;

                    return (
                        <div
                            key={key}
                            className="bg-gray-800/50 rounded-xl border border-gray-700/50 overflow-hidden"
                        >
                            {/* Header */}
                            <button
                                onClick={() => toggleExpand(key)}
                                className="w-full px-4 py-3 flex items-center justify-between hover:bg-gray-700/30 transition-colors"
                            >
                                <div className="flex items-center gap-3">
                                    <div
                                        className="w-3 h-3 rounded-full"
                                        style={{ backgroundColor: categoryColor }}
                                    />
                                    <span className="font-medium text-white">{label}</span>
                                    <span className="text-sm text-gray-400">
                                        ({items.length} 個檔案)
                                    </span>
                                </div>
                                <svg
                                    className={`w-5 h-5 text-gray-400 transition-transform ${isExpanded ? "rotate-180" : ""
                                        }`}
                                    fill="none"
                                    stroke="currentColor"
                                    viewBox="0 0 24 24"
                                >
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={2}
                                        d="M19 9l-7 7-7-7"
                                    />
                                </svg>
                            </button>

                            {/* Expanded content */}
                            {isExpanded && (
                                <div className="border-t border-gray-700/50">
                                    {items.map((item, idx) => (
                                        <div
                                            key={idx}
                                            className="px-4 py-3 border-b border-gray-700/30 last:border-b-0 hover:bg-gray-700/20"
                                        >
                                            <div className="flex items-start justify-between gap-4">
                                                <div className="flex-1 min-w-0">
                                                    {/* Filename and file type */}
                                                    <div className="flex items-center gap-2 mb-1">
                                                        <button
                                                            onClick={() => openPath(item.path, false)}
                                                            className="font-medium text-white truncate hover:text-blue-400 hover:underline text-left"
                                                            title="點擊在檔案總管中顯示"
                                                        >
                                                            {item.filename}
                                                        </button>
                                                        <span className="text-xs px-2 py-0.5 rounded-full bg-gray-700 text-gray-300">
                                                            {item.file_type}
                                                        </span>
                                                    </div>

                                                    {/* Purpose */}
                                                    <p className="text-sm text-gray-400 mb-2">
                                                        {item.purpose}
                                                    </p>

                                                    {/* Tags */}
                                                    {item.tags.length > 0 && (
                                                        <div className="flex flex-wrap gap-1">
                                                            {item.tags.map((tag, tagIdx) => (
                                                                <span
                                                                    key={tagIdx}
                                                                    className="text-xs px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-400"
                                                                >
                                                                    #{tag}
                                                                </span>
                                                            ))}
                                                        </div>
                                                    )}

                                                    {/* Path - clickable to open folder */}
                                                    <button
                                                        onClick={() => openPath(item.path, true)}
                                                        className="text-xs text-gray-500 mt-2 truncate block text-left hover:text-blue-400 hover:underline max-w-full"
                                                        title="點擊開啟資料夾"
                                                    >
                                                        📁 {item.path}
                                                    </button>
                                                </div>

                                                {/* Confidence and LLM indicator */}
                                                <div className="flex flex-col items-end gap-1">
                                                    <span className="text-sm font-medium text-gray-300">
                                                        {Math.round(item.confidence * 100)}%
                                                    </span>
                                                    {item.llm_used && (
                                                        <span className="text-xs px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-400">
                                                            LLM
                                                        </span>
                                                    )}
                                                    {item.project && viewMode === "category" && (
                                                        <span className="text-xs px-2 py-0.5 rounded-full bg-gray-600 text-gray-300">
                                                            {item.project}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    );
                })}

            {/* Empty state */}
            {Object.keys(groups).length === 0 && (
                <div className="text-center py-8 text-gray-400">尚無分類結果</div>
            )}
        </div>
    );
}
