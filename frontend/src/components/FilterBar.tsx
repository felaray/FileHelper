"use client";

import { useMemo } from "react";

interface TagLayers {
    projects: [string, number][]; // [projectName, count]
    fileTypes: [string, number][]; // [tagName, count]
    special: [string, number][]; // [tagName, count]
}

interface FilterBarProps {
    tagLayers: TagLayers;
    activeTag: string | null;
    onTagSelect: (tag: string | null) => void;
    isAnalyzing?: boolean;
}

// Predefined nice colors for tags (will cycle through)
const TAG_COLORS = [
    "#3B82F6", // blue
    "#10B981", // green
    "#F59E0B", // amber
    "#EF4444", // red
    "#8B5CF6", // purple
    "#EC4899", // pink
    "#14B8A6", // teal
    "#F97316", // orange
    "#6366F1", // indigo
    "#0EA5E9", // sky
    "#A855F7", // violet
    "#84CC16", // lime
];

// Cache for consistent tag colors
const tagColorCache = new Map<string, string>();

export function getTagColor(tag: string): string {
    if (tagColorCache.has(tag)) {
        return tagColorCache.get(tag)!;
    }
    // Generate consistent color based on tag string hash
    let hash = 0;
    for (let i = 0; i < tag.length; i++) {
        hash = ((hash << 5) - hash) + tag.charCodeAt(i);
        hash = hash & hash;
    }
    const color = TAG_COLORS[Math.abs(hash) % TAG_COLORS.length];
    tagColorCache.set(tag, color);
    return color;
}

// Project uses a distinct purple gradient
const PROJECT_COLOR = "#8B5CF6";
// Special uses orange/red
const SPECIAL_COLOR = "#F97316";

export function FilterBar({
    tagLayers,
    activeTag,
    onTagSelect,
    isAnalyzing = false,
}: FilterBarProps) {
    const hasAnyTags = tagLayers.projects.length > 0 ||
        tagLayers.fileTypes.length > 0 ||
        tagLayers.special.length > 0;

    if (!hasAnyTags && !isAnalyzing) {
        return null;
    }

    const renderTagButton = (
        tag: string,
        count: number,
        color: string,
        type: "project" | "fileType" | "special"
    ) => {
        const isActive = activeTag === tag;

        return (
            <button
                key={`${type}-${tag}`}
                onClick={() => onTagSelect(isActive ? null : tag)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium transition-all flex-shrink-0"
                style={
                    isActive
                        ? {
                            background: `linear-gradient(135deg, ${color}, ${color}dd)`,
                            color: "white",
                            boxShadow: `0 4px 12px ${color}40`,
                        }
                        : {
                            backgroundColor: `${color}15`,
                            color: color,
                            border: `1px solid ${color}40`,
                        }
                }
            >
                <span>{tag}</span>
                <span
                    className="px-1.5 py-0.5 rounded-full text-xs"
                    style={{
                        backgroundColor: isActive ? "rgba(255,255,255,0.2)" : `${color}20`,
                    }}
                >
                    {count}
                </span>
            </button>
        );
    };

    return (
        <div className="flex flex-col gap-2 px-4 py-3 bg-gray-800/30 border-b border-gray-700/50">
            {/* Row 1: Projects */}
            {tagLayers.projects.length > 0 && (
                <div className="flex items-center gap-2">
                    <span className="text-xs text-gray-500 w-12 flex-shrink-0">專案</span>
                    <div className="flex items-center gap-1.5 flex-wrap">
                        {tagLayers.projects.map(([tag, count]) =>
                            renderTagButton(tag, count, PROJECT_COLOR, "project")
                        )}
                    </div>
                </div>
            )}

            {/* Row 2: File Types */}
            {tagLayers.fileTypes.length > 0 && (
                <div className="flex items-center gap-2">
                    <span className="text-xs text-gray-500 w-12 flex-shrink-0">類型</span>
                    <div className="flex items-center gap-1.5 flex-wrap">
                        {tagLayers.fileTypes.map(([tag, count]) =>
                            renderTagButton(tag, count, getTagColor(tag), "fileType")
                        )}
                    </div>
                </div>
            )}

            {/* Row 3: Special */}
            {tagLayers.special.length > 0 && (
                <div className="flex items-center gap-2">
                    <span className="text-xs text-gray-500 w-12 flex-shrink-0">特殊</span>
                    <div className="flex items-center gap-1.5 flex-wrap">
                        {tagLayers.special.map(([tag, count]) =>
                            renderTagButton(tag, count, SPECIAL_COLOR, "special")
                        )}
                    </div>
                </div>
            )}

            {/* Controls row: Clear button + Analyzing indicator */}
            <div className="flex items-center gap-2">
                {activeTag && (
                    <button
                        onClick={() => onTagSelect(null)}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium bg-red-500/20 text-red-400 border border-red-500/30 hover:bg-red-500/30 transition-all flex-shrink-0"
                    >
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                        清除篩選
                    </button>
                )}

                {isAnalyzing && (
                    <div className="flex items-center gap-2 ml-auto flex-shrink-0">
                        <div className="w-4 h-4 border-2 border-blue-500/30 border-t-blue-500 rounded-full animate-spin" />
                        <span className="text-xs text-gray-500">分析中...</span>
                    </div>
                )}
            </div>
        </div>
    );
}
