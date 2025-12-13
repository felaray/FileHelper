"use client";

import type { DuplicateGroup } from "@/types";

interface DuplicateListProps {
    duplicates: DuplicateGroup[];
}

function formatSize(bytes: number): string {
    if (bytes === 0) return "0 B";
    const k = 1024;
    const sizes = ["B", "KB", "MB", "GB", "TB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
}

export function DuplicateList({ duplicates }: DuplicateListProps) {
    if (duplicates.length === 0) {
        return (
            <div className="text-center py-8 text-gray-400">
                <svg
                    className="w-12 h-12 mx-auto mb-3 opacity-50"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                >
                    <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={1.5}
                        d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                    />
                </svg>
                <p>沒有發現重複檔案</p>
            </div>
        );
    }

    const totalWaste = duplicates.reduce(
        (sum, g) => sum + g.size * (g.paths.length - 1),
        0
    );

    return (
        <div className="space-y-4">
            {/* Summary */}
            <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-4">
                <div className="flex items-center gap-3">
                    <svg
                        className="w-8 h-8 text-red-400"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                    >
                        <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                        />
                    </svg>
                    <div>
                        <p className="text-red-400 font-medium">
                            發現 {duplicates.length} 組重複檔案
                        </p>
                        <p className="text-sm text-gray-400">
                            可節省空間：{formatSize(totalWaste)}
                        </p>
                    </div>
                </div>
            </div>

            {/* Duplicate groups */}
            {duplicates.map((group, idx) => (
                <div
                    key={idx}
                    className="bg-gray-800/50 rounded-xl border border-gray-700/50 overflow-hidden"
                >
                    <div className="p-4 border-b border-gray-700/50 flex items-center justify-between">
                        <div>
                            <span className="text-sm text-gray-400">Hash: </span>
                            <code className="text-xs text-gray-500">{group.hash}</code>
                        </div>
                        <span className="text-sm text-gray-400">
                            {formatSize(group.size)} × {group.paths.length} 份
                        </span>
                    </div>
                    <div className="divide-y divide-gray-700/30">
                        {group.paths.map((path, pathIdx) => (
                            <div
                                key={pathIdx}
                                className="px-4 py-3 flex items-center justify-between hover:bg-gray-700/20 group"
                            >
                                <p className="text-sm text-white truncate flex-1">{path}</p>
                                <button
                                    onClick={() => navigator.clipboard.writeText(path)}
                                    className="ml-2 p-1.5 rounded-lg hover:bg-gray-600/50 opacity-0 group-hover:opacity-100 transition-opacity"
                                    title="複製路徑"
                                >
                                    <svg
                                        className="w-4 h-4 text-gray-400"
                                        fill="none"
                                        stroke="currentColor"
                                        viewBox="0 0 24 24"
                                    >
                                        <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            strokeWidth={2}
                                            d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"
                                        />
                                    </svg>
                                </button>
                            </div>
                        ))}
                    </div>
                </div>
            ))}
        </div>
    );
}
