"use client";

import { useState } from "react";
import type { Classification, CategoryStats } from "@/types";
import { CATEGORY_LABELS, CATEGORY_COLORS } from "@/types";

interface CategoryViewProps {
    classifications: Classification[];
}

function formatSize(bytes: number): string {
    if (bytes === 0) return "0 B";
    const k = 1024;
    const sizes = ["B", "KB", "MB", "GB", "TB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
}

export function CategoryView({ classifications }: CategoryViewProps) {
    const [expandedCategory, setExpandedCategory] = useState<string | null>(null);

    // Group by category
    const stats: CategoryStats[] = Object.entries(
        classifications.reduce(
            (acc, c) => {
                if (!acc[c.category]) {
                    acc[c.category] = {
                        category: c.category,
                        label: CATEGORY_LABELS[c.category] || c.category,
                        count: 0,
                        totalSize: 0,
                        files: [],
                    };
                }
                acc[c.category].count++;
                acc[c.category].files.push(c);
                return acc;
            },
            {} as Record<string, CategoryStats>
        )
    )
        .map(([, stat]) => stat)
        .sort((a, b) => b.count - a.count);

    return (
        <div className="space-y-3">
            {stats.map((stat) => (
                <div
                    key={stat.category}
                    className="bg-gray-800/50 rounded-xl overflow-hidden border border-gray-700/50"
                >
                    {/* Header */}
                    <button
                        onClick={() =>
                            setExpandedCategory(
                                expandedCategory === stat.category ? null : stat.category
                            )
                        }
                        className="w-full p-4 flex items-center justify-between hover:bg-gray-700/30 transition-colors"
                    >
                        <div className="flex items-center gap-3">
                            <div
                                className="w-4 h-4 rounded-full"
                                style={{ backgroundColor: CATEGORY_COLORS[stat.category] }}
                            />
                            <span className="font-medium text-white">{stat.label}</span>
                            <span className="text-gray-400 text-sm">({stat.count} 個檔案)</span>
                        </div>
                        <svg
                            className={`w-5 h-5 text-gray-400 transition-transform ${expandedCategory === stat.category ? "rotate-180" : ""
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
                    {expandedCategory === stat.category && (
                        <div className="border-t border-gray-700/50 max-h-64 overflow-y-auto">
                            {stat.files.map((file, idx) => (
                                <div
                                    key={idx}
                                    className="px-4 py-3 border-b border-gray-700/30 last:border-0 hover:bg-gray-700/20"
                                >
                                    <div className="flex items-center justify-between">
                                        <div className="flex-1 min-w-0">
                                            <p className="text-sm text-white truncate">{file.path}</p>
                                            <p className="text-xs text-gray-500 mt-1">
                                                {file.reasons.join(" | ")}
                                            </p>
                                        </div>
                                        <div className="flex items-center gap-2 ml-3">
                                            <span
                                                className={`text-xs px-2 py-1 rounded-full ${file.confidence > 0.8
                                                        ? "bg-green-500/20 text-green-400"
                                                        : file.confidence > 0.5
                                                            ? "bg-yellow-500/20 text-yellow-400"
                                                            : "bg-red-500/20 text-red-400"
                                                    }`}
                                            >
                                                {Math.round(file.confidence * 100)}%
                                            </span>
                                            {file.llm_used && (
                                                <span className="text-xs px-2 py-1 rounded-full bg-purple-500/20 text-purple-400">
                                                    LLM
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            ))}
        </div>
    );
}
