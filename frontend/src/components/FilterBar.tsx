"use client";

import { useMemo } from "react";

interface FilterBarProps {
    tags: [string, number][]; // [tagName, count]
    activeTag: string | null;
    onTagSelect: (tag: string | null) => void;
    duplicateCount?: number;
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

export function FilterBar({
    tags,
    activeTag,
    onTagSelect,
    duplicateCount = 0,
    isAnalyzing = false,
}: FilterBarProps) {
    // Add duplicate as special tag if there are duplicates
    const allTags = useMemo(() => {
        if (duplicateCount > 0) {
            return [["重複", duplicateCount] as [string, number], ...tags];
        }
        return tags;
    }, [tags, duplicateCount]);

    if (allTags.length === 0) {
        return (
            <div className="flex items-center gap-2 px-4 py-3 bg-gray-800/30 border-b border-gray-700/50">
                <span className="text-sm text-gray-500">
                    {isAnalyzing ? "正在分析 Tags..." : "尚無 Tags"}
                </span>
                {isAnalyzing && (
                    <div className="w-4 h-4 border-2 border-blue-500/30 border-t-blue-500 rounded-full animate-spin" />
                )}
            </div>
        );
    }

    return (
        <div className="flex items-center gap-2 px-4 py-3 bg-gray-800/30 border-b border-gray-700/50 overflow-x-auto">
            {/* Clear filter button */}
            {activeTag && (
                <button
                    onClick={() => onTagSelect(null)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium bg-red-500/20 text-red-400 border border-red-500/30 hover:bg-red-500/30 transition-all flex-shrink-0"
                >
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                    清除濾鏡
                </button>
            )}

            {/* Tag bubbles */}
            {allTags.map(([tag, count]) => {
                const isActive = activeTag === tag;
                const isDuplicate = tag === "重複";
                const tagColor = isDuplicate ? "#F97316" : getTagColor(tag);

                return (
                    <button
                        key={tag}
                        onClick={() => onTagSelect(isActive ? null : tag)}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium transition-all flex-shrink-0`}
                        style={
                            isActive
                                ? {
                                    background: `linear-gradient(135deg, ${tagColor}, ${tagColor}dd)`,
                                    color: "white",
                                    boxShadow: `0 4px 12px ${tagColor}40`,
                                }
                                : {
                                    backgroundColor: `${tagColor}15`,
                                    color: tagColor,
                                    border: `1px solid ${tagColor}40`,
                                }
                        }
                    >
                        <span>{tag}</span>
                        <span
                            className="px-1.5 py-0.5 rounded-full text-xs"
                            style={{
                                backgroundColor: isActive ? "rgba(255,255,255,0.2)" : `${tagColor}20`,
                            }}
                        >
                            {count}
                        </span>
                    </button>
                );
            })}

            {/* Analyzing indicator */}
            {isAnalyzing && (
                <div className="flex items-center gap-2 ml-auto flex-shrink-0">
                    <div className="w-4 h-4 border-2 border-blue-500/30 border-t-blue-500 rounded-full animate-spin" />
                    <span className="text-xs text-gray-500">分析中...</span>
                </div>
            )}
        </div>
    );
}
