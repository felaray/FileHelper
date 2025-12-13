"use client";

import { useEffect, useRef } from "react";

export interface LogEntry {
    timestamp: string;
    type: "info" | "success" | "error" | "warning";
    message: string;
    duration?: number;
}

interface LogModalProps {
    isOpen: boolean;
    onClose: () => void;
    logs: LogEntry[];
    title?: string;
}

export function LogModal({ isOpen, onClose, logs, title = "分析日誌" }: LogModalProps) {
    const logEndRef = useRef<HTMLDivElement>(null);

    // Auto-scroll to bottom when new logs arrive
    useEffect(() => {
        if (logEndRef.current) {
            logEndRef.current.scrollIntoView({ behavior: "smooth" });
        }
    }, [logs]);

    if (!isOpen) return null;

    const getTypeColor = (type: LogEntry["type"]) => {
        switch (type) {
            case "success":
                return "text-green-400";
            case "error":
                return "text-red-400";
            case "warning":
                return "text-yellow-400";
            default:
                return "text-gray-400";
        }
    };

    const getTypeIcon = (type: LogEntry["type"]) => {
        switch (type) {
            case "success":
                return "✓";
            case "error":
                return "✗";
            case "warning":
                return "⚠";
            default:
                return "›";
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
            {/* Backdrop */}
            <div
                className="absolute inset-0 bg-black/70 backdrop-blur-sm"
                onClick={onClose}
            />

            {/* Modal */}
            <div className="relative w-full max-w-3xl max-h-[80vh] m-4 bg-gray-900 rounded-2xl border border-gray-700/50 shadow-2xl flex flex-col">
                {/* Header */}
                <div className="flex items-center justify-between px-6 py-4 border-b border-gray-700/50">
                    <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-blue-500/20 flex items-center justify-center">
                            <svg
                                className="w-5 h-5 text-blue-400"
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                            >
                                <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={2}
                                    d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                                />
                            </svg>
                        </div>
                        <h2 className="text-lg font-semibold text-white">{title}</h2>
                        <span className="text-sm text-gray-500">({logs.length} 筆記錄)</span>
                    </div>
                    <button
                        onClick={onClose}
                        className="p-2 rounded-lg hover:bg-gray-800 transition-colors"
                    >
                        <svg
                            className="w-5 h-5 text-gray-400"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                        >
                            <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M6 18L18 6M6 6l12 12"
                            />
                        </svg>
                    </button>
                </div>

                {/* Log content */}
                <div className="flex-1 overflow-y-auto p-4 font-mono text-sm">
                    {logs.length === 0 ? (
                        <div className="text-center py-8 text-gray-500">
                            尚無日誌記錄
                        </div>
                    ) : (
                        <div className="space-y-1">
                            {logs.map((log, idx) => (
                                <div
                                    key={idx}
                                    className="flex items-start gap-3 py-1.5 px-2 rounded hover:bg-gray-800/50"
                                >
                                    <span className="text-gray-600 text-xs whitespace-nowrap">
                                        {log.timestamp}
                                    </span>
                                    <span className={`${getTypeColor(log.type)} w-4`}>
                                        {getTypeIcon(log.type)}
                                    </span>
                                    <span className="text-gray-300 flex-1 break-all">
                                        {log.message}
                                    </span>
                                    {log.duration !== undefined && (
                                        <span className="text-gray-500 text-xs whitespace-nowrap">
                                            {log.duration}ms
                                        </span>
                                    )}
                                </div>
                            ))}
                            <div ref={logEndRef} />
                        </div>
                    )}
                </div>

                {/* Footer with stats */}
                <div className="px-6 py-3 border-t border-gray-700/50 flex items-center justify-between text-sm">
                    <div className="flex items-center gap-4 text-gray-500">
                        <span className="flex items-center gap-1">
                            <span className="text-green-400">✓</span>
                            {logs.filter((l) => l.type === "success").length} 成功
                        </span>
                        <span className="flex items-center gap-1">
                            <span className="text-red-400">✗</span>
                            {logs.filter((l) => l.type === "error").length} 錯誤
                        </span>
                        <span className="flex items-center gap-1">
                            <span className="text-yellow-400">⚠</span>
                            {logs.filter((l) => l.type === "warning").length} 警告
                        </span>
                    </div>
                    <button
                        onClick={() => {
                            const text = logs
                                .map((l) => `[${l.timestamp}] ${l.message}${l.duration ? ` (${l.duration}ms)` : ""}`)
                                .join("\n");
                            navigator.clipboard.writeText(text);
                        }}
                        className="px-3 py-1.5 text-gray-400 hover:text-white hover:bg-gray-800 rounded-lg transition-colors"
                    >
                        複製日誌
                    </button>
                </div>
            </div>
        </div>
    );
}
