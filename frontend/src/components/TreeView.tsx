"use client";

import { useState, useMemo, useEffect } from "react";
import type { SmartClassification } from "@/types";
import { CATEGORY_COLORS } from "@/types";
import { getTagColor } from "./FilterBar";

interface TreeViewProps {
    results: SmartClassification[];
    allResults: SmartClassification[]; // All results for calculating folder tags
    activeTag: string | null;
    onFileSelect: (file: SmartClassification) => void;
    selectedFile: SmartClassification | null;
    folderStats: Map<string, { duration: number }>;
}

interface TreeNode {
    name: string;
    path: string;
    isFolder: boolean;
    children: Map<string, TreeNode>;
    file?: SmartClassification;
}

// Calculate folder stats (aggregate tags and file count)
function calculateFolderInfo(
    folderPath: string,
    allResults: SmartClassification[]
): { tags: string[]; fileCount: number } {
    const filesInFolder = allResults.filter((f) => {
        const fileFolder =
            f.path.substring(0, f.path.lastIndexOf("\\")) ||
            f.path.substring(0, f.path.lastIndexOf("/"));
        return fileFolder === folderPath || f.path.startsWith(folderPath + "\\") || f.path.startsWith(folderPath + "/");
    });

    const tagSet = new Set<string>();
    filesInFolder.forEach((f) => f.tags.forEach((t) => tagSet.add(t)));

    return {
        tags: Array.from(tagSet).slice(0, 5), // Limit to 5 tags
        fileCount: filesInFolder.length,
    };
}

// Calculate cumulative time for a folder (including all subfolders)
function calculateCumulativeTime(
    folderPath: string,
    folderStats: Map<string, { duration: number }>
): number {
    let totalTime = 0;
    folderStats.forEach((stats, path) => {
        if (path === folderPath || path.startsWith(folderPath + "\\") || path.startsWith(folderPath + "/")) {
            totalTime += stats.duration;
        }
    });
    return totalTime;
}

// Format milliseconds to HH:MM:SS or MM:SS
function formatDuration(ms: number): string {
    const totalSeconds = Math.floor(ms / 1000);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    if (hours > 0) {
        return `${hours}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    }
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

export function TreeView({
    results,
    allResults,
    activeTag,
    onFileSelect,
    selectedFile,
    folderStats,
}: TreeViewProps) {
    const [expandedFolders, setExpandedFolders] = useState<Set<string>>(new Set());

    // Auto-expand folders when activeTag changes
    useEffect(() => {
        if (activeTag) {
            // Collect all folder paths that contain matching files
            const foldersToExpand = new Set<string>();

            results.forEach((file) => {
                const parts = file.path.split(/[/\\]/).filter(Boolean);
                // Add all parent folders of matching files
                for (let i = 1; i < parts.length; i++) {
                    foldersToExpand.add(parts.slice(0, i).join("\\"));
                }
            });

            setExpandedFolders(foldersToExpand);
        }
    }, [activeTag, results]);

    // Build tree structure from flat file list
    const tree = useMemo(() => {
        const root: TreeNode = {
            name: "root",
            path: "",
            isFolder: true,
            children: new Map(),
        };

        for (const file of results) {
            // Split path into parts (handle both \ and /)
            const parts = file.path.split(/[/\\]/).filter(Boolean);
            let current = root;

            for (let i = 0; i < parts.length; i++) {
                const part = parts[i];
                const isLastPart = i === parts.length - 1;
                const currentPath = parts.slice(0, i + 1).join("\\");

                if (!current.children.has(part)) {
                    current.children.set(part, {
                        name: part,
                        path: currentPath,
                        isFolder: !isLastPart,
                        children: new Map(),
                        file: isLastPart ? file : undefined,
                    });
                }

                current = current.children.get(part)!;
            }
        }

        return root;
    }, [results]);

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

    const toggleFolder = (path: string) => {
        setExpandedFolders((prev) => {
            const next = new Set(prev);
            if (next.has(path)) {
                next.delete(path);
            } else {
                next.add(path);
            }
            return next;
        });
    };

    const expandAll = () => {
        const allFolders = new Set<string>();
        const collectFolders = (node: TreeNode) => {
            if (node.isFolder && node.path) {
                allFolders.add(node.path);
            }
            node.children.forEach((child) => collectFolders(child));
        };
        collectFolders(tree);
        setExpandedFolders(allFolders);
    };

    const collapseAll = () => {
        setExpandedFolders(new Set());
    };

    const renderNode = (node: TreeNode, depth: number = 0): React.ReactNode => {
        const isExpanded = expandedFolders.has(node.path);
        const indent = depth * 20;

        if (node.isFolder) {
            const sortedChildren = Array.from(node.children.values()).sort((a, b) => {
                // Folders first, then files
                if (a.isFolder && !b.isFolder) return -1;
                if (!a.isFolder && b.isFolder) return 1;
                return a.name.localeCompare(b.name);
            });

            // Get folder info
            const folderInfo = calculateFolderInfo(node.path, allResults);
            const stats = folderStats.get(node.path);

            return (
                <div key={node.path || "root"}>
                    {node.path && (
                        <div className="group">
                            {/* Folder row */}
                            <div
                                className="flex items-center gap-2 py-1.5 px-2 hover:bg-gray-700/30 rounded cursor-pointer"
                                style={{ paddingLeft: `${indent + 8}px` }}
                                onClick={() => toggleFolder(node.path)}
                            >
                                {/* Expand/collapse arrow */}
                                <svg
                                    className={`w-4 h-4 text-gray-500 transition-transform ${isExpanded ? "rotate-90" : ""}`}
                                    fill="none"
                                    stroke="currentColor"
                                    viewBox="0 0 24 24"
                                >
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                                </svg>

                                {/* Folder icon */}
                                <span className="text-yellow-500">
                                    {isExpanded ? "📂" : "📁"}
                                </span>

                                {/* Folder name */}
                                <span className="text-gray-200 flex-1 truncate">{node.name}</span>

                                {/* File count */}
                                <span className="text-xs text-gray-500">
                                    {node.children.size}
                                </span>

                                {/* Analysis duration (cumulative for folder) */}
                                {(() => {
                                    const cumulativeTime = calculateCumulativeTime(node.path, folderStats);
                                    if (cumulativeTime > 0) {
                                        return (
                                            <span className="text-xs text-green-400/70" title={`累計 ${cumulativeTime}ms`}>
                                                {formatDuration(cumulativeTime)}
                                            </span>
                                        );
                                    }
                                    return null;
                                })()}

                                {/* Open folder button */}
                                <button
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        openPath(node.path, true);
                                    }}
                                    className="opacity-0 group-hover:opacity-100 text-xs text-blue-400 hover:underline"
                                >
                                    開啟
                                </button>
                            </div>

                            {/* Folder properties (shown when expanded) */}
                            {isExpanded && folderInfo.tags.length > 0 && (
                                <div
                                    className="flex flex-wrap gap-1.5 py-1.5 px-2 bg-gray-800/30 border-l-2 border-blue-500/30 mb-1"
                                    style={{ marginLeft: `${indent + 28}px` }}
                                >
                                    <span className="text-xs text-gray-500 mr-1">標籤:</span>
                                    {folderInfo.tags.map((tag) => {
                                        const tagColor = getTagColor(tag);
                                        return (
                                            <span
                                                key={tag}
                                                className="px-1.5 py-0.5 text-xs rounded"
                                                style={{
                                                    backgroundColor: `${tagColor}20`,
                                                    color: tagColor,
                                                    border: `1px solid ${tagColor}40`,
                                                }}
                                            >
                                                {tag}
                                            </span>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    )}

                    {/* Children */}
                    {(isExpanded || !node.path) && (
                        <div>
                            {sortedChildren.map((child) => renderNode(child, node.path ? depth + 1 : 0))}
                        </div>
                    )}
                </div>
            );
        } else {
            // File node
            const file = node.file;
            const categoryColor = file ? CATEGORY_COLORS[file.category] || CATEGORY_COLORS.unknown : CATEGORY_COLORS.unknown;
            const isSelected = selectedFile?.path === node.path;

            return (
                <div
                    key={node.path}
                    className={`flex items-center gap-2 py-1.5 px-2 rounded group cursor-pointer transition-colors ${isSelected
                        ? "bg-blue-500/20 border border-blue-500/30"
                        : "hover:bg-gray-700/30"
                        }`}
                    style={{ paddingLeft: `${indent + 8}px` }}
                    onClick={() => file && onFileSelect(file)}
                >
                    {/* Spacer for alignment */}
                    <div className="w-4" />

                    {/* File icon with category color */}
                    <span
                        className="w-3 h-3 rounded-sm flex-shrink-0"
                        style={{ backgroundColor: categoryColor }}
                    />

                    {/* File name */}
                    <span
                        className={`truncate flex-1 text-left ${isSelected ? "text-blue-300" : "text-gray-300"
                            }`}
                        title={file?.purpose || node.name}
                    >
                        {node.name}
                    </span>

                    {/* File type badge */}
                    {file && (
                        <span className="text-xs px-1.5 py-0.5 rounded bg-gray-700 text-gray-400 flex-shrink-0">
                            {file.file_type}
                        </span>
                    )}

                    {/* Open file button */}
                    <button
                        onClick={(e) => {
                            e.stopPropagation();
                            openPath(node.path, false);
                        }}
                        className="opacity-0 group-hover:opacity-100 text-xs text-blue-400 hover:underline flex-shrink-0"
                    >
                        開啟
                    </button>
                </div>
            );
        }
    };

    return (
        <div className="h-full flex flex-col">
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-gray-700/50 flex-shrink-0">
                <div className="flex items-center gap-2">
                    <span className="text-gray-400">📁</span>
                    <span className="font-medium text-white">檔案樹狀檢視</span>
                    <span className="text-sm text-gray-500">({results.length} 個檔案)</span>
                </div>
                <div className="flex gap-2">
                    <button
                        onClick={expandAll}
                        className="text-xs px-2 py-1 rounded bg-gray-700 hover:bg-gray-600 text-gray-300"
                    >
                        全部展開
                    </button>
                    <button
                        onClick={collapseAll}
                        className="text-xs px-2 py-1 rounded bg-gray-700 hover:bg-gray-600 text-gray-300"
                    >
                        全部收合
                    </button>
                </div>
            </div>

            {/* Filter indicator */}
            {activeTag && (
                <div className="px-4 py-2 bg-blue-500/10 border-b border-blue-500/20 flex-shrink-0">
                    <p className="text-sm text-blue-400">
                        🔍 已套用濾鏡: <span className="font-medium">{activeTag}</span>
                        <span className="text-blue-300/60 ml-2">
                            (顯示 {results.length} 個檔案)
                        </span>
                    </p>
                </div>
            )}

            {/* Tree content */}
            <div className="flex-1 overflow-y-auto p-2 font-mono text-sm">
                {results.length > 0 ? (
                    renderNode(tree)
                ) : (
                    <div className="text-center py-8 text-gray-500">
                        {activeTag ? "沒有符合濾鏡的檔案" : "尚無檔案"}
                    </div>
                )}
            </div>
        </div>
    );
}
