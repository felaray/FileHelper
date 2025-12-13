"use client";

import { useState, useMemo } from "react";
import type { SmartClassification } from "@/types";
import { CATEGORY_COLORS } from "@/types";

interface TreeViewProps {
    results: SmartClassification[];
}

interface TreeNode {
    name: string;
    path: string;
    isFolder: boolean;
    children: Map<string, TreeNode>;
    file?: SmartClassification;
}

export function TreeView({ results }: TreeViewProps) {
    const [expandedFolders, setExpandedFolders] = useState<Set<string>>(new Set());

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
        const hasChildren = node.children.size > 0;
        const indent = depth * 20;

        if (node.isFolder) {
            const sortedChildren = Array.from(node.children.values()).sort((a, b) => {
                // Folders first, then files
                if (a.isFolder && !b.isFolder) return -1;
                if (!a.isFolder && b.isFolder) return 1;
                return a.name.localeCompare(b.name);
            });

            return (
                <div key={node.path || "root"}>
                    {node.path && (
                        <div
                            className="flex items-center gap-2 py-1.5 px-2 hover:bg-gray-700/30 rounded cursor-pointer group"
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

            return (
                <div
                    key={node.path}
                    className="flex items-center gap-2 py-1.5 px-2 hover:bg-gray-700/30 rounded group"
                    style={{ paddingLeft: `${indent + 8}px` }}
                >
                    {/* Spacer for alignment */}
                    <div className="w-4" />

                    {/* File icon with category color */}
                    <span
                        className="w-3 h-3 rounded-sm flex-shrink-0"
                        style={{ backgroundColor: categoryColor }}
                    />

                    {/* File name - clickable */}
                    <button
                        onClick={() => openPath(node.path, false)}
                        className="text-gray-300 truncate flex-1 text-left hover:text-blue-400 hover:underline"
                        title={file?.purpose || node.name}
                    >
                        {node.name}
                    </button>

                    {/* File type badge */}
                    {file && (
                        <span className="text-xs px-1.5 py-0.5 rounded bg-gray-700 text-gray-400 flex-shrink-0">
                            {file.file_type}
                        </span>
                    )}

                    {/* Confidence */}
                    {file && (
                        <span className="text-xs text-gray-500 flex-shrink-0">
                            {Math.round(file.confidence * 100)}%
                        </span>
                    )}
                </div>
            );
        }
    };

    return (
        <div className="bg-gray-800/50 rounded-xl border border-gray-700/50">
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-gray-700/50">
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

            {/* Tree content */}
            <div className="p-2 max-h-[600px] overflow-y-auto font-mono text-sm">
                {results.length > 0 ? (
                    renderNode(tree)
                ) : (
                    <div className="text-center py-8 text-gray-500">尚無檔案</div>
                )}
            </div>
        </div>
    );
}
