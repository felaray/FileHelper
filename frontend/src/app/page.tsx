"use client";

import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { FilterBar } from "@/components/FilterBar";
import { TreeView } from "@/components/TreeView";
import { FileInspector } from "@/components/FileInspector";
import { LogModal, type LogEntry } from "@/components/LogModal";
import type { FileInfo, DuplicateGroup, SmartClassification } from "@/types";

type Status = "idle" | "scanning" | "classifying" | "detecting" | "error" | "cancelled";

interface ProgressState {
  phase: string;
  current: number;
  total: number;
  currentFolder?: string;
}

function formatTime(date: Date): string {
  return date.toLocaleTimeString("zh-TW", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    fractionalSecondDigits: 3,
  });
}

// Group files by folder
function groupFilesByFolder(files: FileInfo[]): Map<string, FileInfo[]> {
  const folderMap = new Map<string, FileInfo[]>();
  for (const file of files) {
    const folder = file.path.substring(0, file.path.lastIndexOf("\\")) ||
      file.path.substring(0, file.path.lastIndexOf("/"));
    if (!folderMap.has(folder)) {
      folderMap.set(folder, []);
    }
    folderMap.get(folder)!.push(file);
  }
  return folderMap;
}

export default function Home() {
  const [path, setPath] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<string | null>(null);

  // Progress state
  const [progress, setProgress] = useState<ProgressState>({
    phase: "",
    current: 0,
    total: 0,
  });

  // Log state
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [isLogOpen, setIsLogOpen] = useState(false);

  // Cancel control
  const abortControllerRef = useRef<AbortController | null>(null);
  const isCancelledRef = useRef(false);

  // Results
  const [files, setFiles] = useState<FileInfo[]>([]);
  const [smartResults, setSmartResults] = useState<SmartClassification[]>([]);
  const [duplicates, setDuplicates] = useState<DuplicateGroup[]>([]);
  const [folderStats, setFolderStats] = useState<Map<string, { duration: number }>>(new Map());
  const [projectRoots, setProjectRoots] = useState<string[]>([]);

  // New: Filter and selection state
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<SmartClassification | null>(null);

  // Stats
  const [scanTime, setScanTime] = useState(0);
  const [foldersProcessed, setFoldersProcessed] = useState(0);
  const [totalTime, setTotalTime] = useState(0);

  // Backend status
  const [backendStatus, setBackendStatus] = useState<{
    connected: boolean;
    folder_service_loaded: boolean;
    gpu_available: boolean;
  } | null>(null);

  // Calculate three-layer tags
  const tagLayers = useMemo(() => {
    // Layer 1: Projects (from projectRoots - path based)
    const projectTags = new Map<string, number>();
    projectRoots.forEach(projectPath => {
      // Extract project name from path
      const parts = projectPath.replace(/\//g, "\\").split("\\");
      const projectName = parts[parts.length - 1] || projectPath;
      // Count files in this project
      const count = smartResults.filter(file =>
        file.path.replace(/\//g, "\\").startsWith(projectPath.replace(/\//g, "\\"))
      ).length;
      if (count > 0) {
        projectTags.set(projectName, count);
      }
    });

    // Also add AI-detected projects from LLM analysis
    smartResults.forEach(file => {
      if (file.project) {
        const current = projectTags.get(file.project) || 0;
        projectTags.set(file.project, current + 1);
      }
    });

    // Layer 2: File type tags (from AI analysis)
    const fileTypeTags = new Map<string, number>();
    smartResults.forEach(file => {
      file.tags.forEach(tag => {
        fileTypeTags.set(tag, (fileTypeTags.get(tag) || 0) + 1);
      });
    });

    // Layer 3: Special tags
    const specialTags = new Map<string, number>();
    if (duplicates.length > 0) {
      const duplicateFileCount = duplicates.reduce((sum, d) => sum + d.paths.length, 0);
      specialTags.set("重複", duplicateFileCount);
    }

    return {
      projects: Array.from(projectTags.entries()).sort((a, b) => b[1] - a[1]),
      fileTypes: Array.from(fileTypeTags.entries()).sort((a, b) => b[1] - a[1]),
      special: Array.from(specialTags.entries()),
    };
  }, [smartResults, projectRoots, duplicates]);

  // Filter results based on active tag
  const filteredResults = useMemo(() => {
    if (!activeTag) return smartResults;
    if (activeTag === "重複") {
      // Special filter for duplicates
      const duplicatePaths = new Set(duplicates.flatMap(d => d.paths));
      return smartResults.filter(file => duplicatePaths.has(file.path));
    }
    // Filter by tags OR by project name
    return smartResults.filter(file =>
      file.tags.includes(activeTag) || file.project === activeTag
    );
  }, [smartResults, activeTag, duplicates]);

  // Add log entry
  const addLog = useCallback((type: LogEntry["type"], message: string, duration?: number) => {
    setLogs((prev) => [
      ...prev,
      {
        timestamp: formatTime(new Date()),
        type,
        message,
        duration,
      },
    ]);
  }, []);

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

  // Check backend health
  const checkHealth = useCallback(async () => {
    try {
      const response = await fetch("http://localhost:8000/health");
      if (response.ok) {
        const health = await response.json();
        setBackendStatus({
          connected: true,
          folder_service_loaded: health.folder_service_loaded || health.llm_loaded,
          gpu_available: health.gpu_available,
        });
      }
    } catch {
      setBackendStatus({
        connected: false,
        folder_service_loaded: false,
        gpu_available: false,
      });
    }
  }, []);

  useEffect(() => {
    checkHealth();
    const interval = setInterval(checkHealth, 5000);
    return () => clearInterval(interval);
  }, [checkHealth]);

  const handleCancel = () => {
    isCancelledRef.current = true;
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    setStatus("cancelled");
    setProgress({ phase: "已取消", current: 0, total: 0 });
    addLog("warning", "使用者取消了分析");
  };

  const handleScan = async () => {
    if (!path.trim()) {
      setError("請輸入要掃描的路徑");
      return;
    }

    // Reset state
    setError(null);
    setFiles([]);
    setSmartResults([]);
    setDuplicates([]);
    setFolderStats(new Map());
    setProjectRoots([]);
    setLogs([]);
    setActiveTag(null);
    setSelectedFile(null);
    isCancelledRef.current = false;
    abortControllerRef.current = new AbortController();

    const overallStart = Date.now();
    addLog("info", `開始分析路徑: ${path.trim()}`);

    try {
      // Phase 1: Scan files
      setStatus("scanning");
      setProgress({ phase: "掃描檔案中...", current: 0, total: 0 });

      const scanStart = Date.now();
      addLog("info", "開始掃描檔案系統...");

      const scanResponse = await fetch("/api/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path: path.trim() }),
        signal: abortControllerRef.current.signal,
      });

      if (!scanResponse.ok) {
        throw new Error("掃描失敗");
      }

      const scanResult = await scanResponse.json();
      const scanDuration = Date.now() - scanStart;

      setFiles(scanResult.files);
      setScanTime(scanResult.scanTime);
      addLog("success", `掃描完成，找到 ${scanResult.files.length} 個檔案`, scanDuration);

      if (isCancelledRef.current) return;

      // Phase 2: Project detection
      setStatus("classifying");
      const folderMap = groupFilesByFolder(scanResult.files);
      const folders = Array.from(folderMap.keys());

      setProgress({
        phase: "偵測專案邊界...",
        current: 0,
        total: folders.length
      });

      // Call project detection API
      try {
        const projectResponse = await fetch("http://localhost:8000/api/folder/detect-projects", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ folders }),
          signal: abortControllerRef.current.signal,
        });
        if (projectResponse.ok) {
          const projectData = await projectResponse.json();
          setProjectRoots(projectData.projects);
          addLog("success", `偵測到 ${projectData.projects.length} 個專案`);
        }
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
        console.error("Project detection failed:", err);
      }

      if (isCancelledRef.current) return;

      // Phase 3: Progressive folder analysis (streaming)
      setProgress({
        phase: "AI 智慧分析中...",
        current: 0,
        total: folders.length
      });
      setFoldersProcessed(0);

      const classifyStart = Date.now();
      addLog("info", `開始 AI 資料夾分析 (${folders.length} 個資料夾)...`);

      // Analyze each folder progressively
      for (let i = 0; i < folders.length; i++) {
        if (isCancelledRef.current) return;

        const folder = folders[i];
        const folderFiles = folderMap.get(folder)!;
        const folderStart = Date.now();

        try {
          const response = await fetch("http://localhost:8000/api/folder/analyze-single-folder", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              folder_path: folder,
              filenames: folderFiles.map(f => f.name)
            }),
            signal: abortControllerRef.current.signal,
          });

          if (response.ok) {
            const data = await response.json();
            const folderDuration = Date.now() - folderStart;

            // Progressively add results
            setSmartResults(prev => [...prev, ...data.results]);

            // Track folder stats
            setFolderStats(prev => {
              const next = new Map(prev);
              next.set(folder, { duration: folderDuration });
              return next;
            });
          }
        } catch (err) {
          if ((err as Error).name === "AbortError") return;
          console.error(`Failed to analyze folder ${folder}:`, err);
        }

        setFoldersProcessed(i + 1);
        setProgress({
          phase: `分析中... (${i + 1}/${folders.length})`,
          current: i + 1,
          total: folders.length,
          currentFolder: folder
        });
      }

      const classifyDuration = Date.now() - classifyStart;
      addLog("success", `分析完成: ${folders.length} 個資料夾`, classifyDuration);

      if (isCancelledRef.current) return;

      // Phase 3: Find duplicates
      setStatus("detecting");
      setProgress({ phase: "偵測重複檔案中...", current: 0, total: scanResult.files.length });

      const dupStart = Date.now();
      addLog("info", "開始偵測重複檔案...");

      try {
        const dupResponse = await fetch("/api/duplicates", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ files: scanResult.files }),
          signal: abortControllerRef.current.signal,
        });

        const dupDuration = Date.now() - dupStart;

        if (dupResponse.ok) {
          const dupResult = await dupResponse.json();
          setDuplicates(dupResult.duplicates);

          if (dupResult.duplicates.length > 0) {
            addLog("warning", `發現 ${dupResult.duplicates.length} 組重複檔案`, dupDuration);
          } else {
            addLog("success", "沒有發現重複檔案", dupDuration);
          }
        }
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
        addLog("error", `重複偵測失敗: ${(err as Error).message}`);
      }

      const overallDuration = Date.now() - overallStart;
      setTotalTime(overallDuration);
      setStatus("idle");
      setProgress({ phase: "完成!", current: files.length, total: files.length });
      addLog("success", `分析完成!`, overallDuration);

    } catch (err) {
      if ((err as Error).name === "AbortError") {
        setStatus("cancelled");
        addLog("warning", "分析已取消");
        return;
      }
      setError(err instanceof Error ? err.message : "發生錯誤");
      setStatus("error");
      addLog("error", `錯誤: ${err instanceof Error ? err.message : "未知錯誤"}`);
    }
  };

  const progressPercent = progress.total > 0 ? Math.round((progress.current / progress.total) * 100) : 0;
  const isRunning = status === "scanning" || status === "classifying" || status === "detecting";
  const isAnalyzing = status === "classifying";

  return (
    <div className="h-screen flex flex-col bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900">
      {/* Log Modal */}
      <LogModal
        isOpen={isLogOpen}
        onClose={() => setIsLogOpen(false)}
        logs={logs}
      />

      {/* Header - A區 */}
      <header className="border-b border-gray-700/50 bg-gray-900/50 backdrop-blur-xl flex-shrink-0">
        <div className="px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center">
                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
                </svg>
              </div>
              <div>
                <h1 className="text-xl font-bold text-white">FileHelper</h1>
                <p className="text-xs text-gray-400">AI 智慧資料夾分析</p>
              </div>
            </div>

            <div className="flex items-center gap-4">
              {/* Stats when results available */}
              {smartResults.length > 0 && (
                <div className="flex items-center gap-4 text-sm">
                  <span className="text-gray-400">
                    📁 {foldersProcessed} 資料夾
                  </span>
                  <span className="text-gray-400">
                    📄 {smartResults.length} 檔案
                  </span>
                  {duplicates.length > 0 && (
                    <span className="text-orange-400">
                      ⚠️ {duplicates.length} 組重複
                    </span>
                  )}
                </div>
              )}

              {/* Log button */}
              <button
                onClick={() => setIsLogOpen(true)}
                className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-gray-800/50 hover:bg-gray-700/50 border border-gray-700/50 transition-colors"
              >
                <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                <span className="text-sm text-gray-300">日誌</span>
                {logs.length > 0 && (
                  <span className="px-1.5 py-0.5 text-xs bg-blue-500/20 text-blue-400 rounded-full">
                    {logs.length}
                  </span>
                )}
              </button>

              {/* Backend status */}
              <div className="flex items-center gap-2">
                {backendStatus?.connected ? (
                  <>
                    <span className={`w-2 h-2 rounded-full ${backendStatus.gpu_available ? "bg-green-400" : "bg-yellow-400"}`} />
                    <span className="text-xs text-gray-400">
                      {backendStatus.folder_service_loaded ? (backendStatus.gpu_available ? "GPU 已連接" : "CPU 模式") : "載入中..."}
                    </span>
                  </>
                ) : (
                  <>
                    <span className="w-2 h-2 rounded-full bg-red-400" />
                    <span className="text-xs text-gray-400">後端未連接</span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Input section */}
          <div className="mt-4 flex gap-4">
            <div className="flex-1">
              <input
                type="text"
                value={path}
                onChange={(e) => setPath(e.target.value)}
                placeholder="輸入掃描路徑，例如: C:\Users\YourName\Documents"
                disabled={isRunning}
                className="w-full px-4 py-2.5 bg-gray-900/50 border border-gray-700 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 disabled:opacity-50"
              />
            </div>
            <div className="flex items-center gap-3">
              {isRunning ? (
                <button
                  onClick={handleCancel}
                  className="px-5 py-2.5 bg-red-500 text-white font-medium rounded-xl hover:bg-red-600 transition-all flex items-center gap-2"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                  停止
                </button>
              ) : (
                <button
                  onClick={handleScan}
                  disabled={!backendStatus?.connected}
                  className="px-5 py-2.5 bg-gradient-to-r from-blue-500 to-purple-600 text-white font-medium rounded-xl hover:from-blue-600 hover:to-purple-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                >
                  開始分析
                </button>
              )}
            </div>
          </div>

          {/* Progress bar */}
          {isRunning && (
            <div className="mt-4">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-sm text-gray-300">{progress.phase}</span>
                {progress.total > 0 && (
                  <span className="text-sm text-gray-400">{progressPercent}%</span>
                )}
              </div>
              <div className="h-2 bg-gray-700 rounded-full overflow-hidden">
                <div
                  className={`h-full bg-gradient-to-r from-blue-500 to-purple-600 transition-all duration-300 ease-out ${progress.total === 0 ? "animate-pulse w-full" : ""
                    }`}
                  style={{ width: progress.total > 0 ? `${progressPercent}%` : "100%" }}
                />
              </div>
              {progress.currentFolder && (
                <p className="mt-1 text-xs text-gray-500 truncate">
                  {progress.currentFolder}
                </p>
              )}
            </div>
          )}

          {/* Error/Cancelled state */}
          {status === "cancelled" && (
            <div className="mt-3 p-2.5 bg-yellow-500/10 border border-yellow-500/30 rounded-xl text-yellow-400 text-sm flex items-center gap-2">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              分析已取消
            </div>
          )}

          {error && (
            <div className="mt-3 p-2.5 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400 text-sm">
              {error}
            </div>
          )}
        </div>
      </header>

      {/* Filter Bar - B區 */}
      {(smartResults.length > 0 || isAnalyzing) && (
        <FilterBar
          tagLayers={tagLayers}
          activeTag={activeTag}
          onTagSelect={setActiveTag}
          isAnalyzing={isAnalyzing}
        />
      )}

      {/* Main content area - C區 + D區 */}
      {smartResults.length > 0 || isAnalyzing ? (
        <div className="flex-1 flex overflow-hidden">
          {/* Left: Tree View - C區 (60%) */}
          <div className="w-[60%] overflow-hidden border-r border-gray-700/50">
            <TreeView
              results={filteredResults}
              allResults={smartResults}
              activeTag={activeTag}
              onFileSelect={setSelectedFile}
              selectedFile={selectedFile}
              folderStats={folderStats}
            />
          </div>

          {/* Right: File Inspector - D區 (40%) */}
          <div className="w-[40%] bg-gray-800/30 overflow-hidden">
            <FileInspector
              file={selectedFile}
              onOpenFile={(path) => openPath(path, false)}
              onOpenFolder={(path) => openPath(path, true)}
            />
          </div>
        </div>
      ) : (
        /* Empty state */
        <div className="flex-1 flex flex-col items-center justify-center">
          <div className="w-20 h-20 rounded-full bg-gray-800/50 flex items-center justify-center mb-6">
            <svg className="w-10 h-10 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
            </svg>
          </div>
          <h2 className="text-xl font-medium text-white mb-2">開始分析你的檔案</h2>
          <p className="text-gray-400 max-w-md text-center">
            輸入要掃描的資料夾路徑，AI 會智慧分析每個資料夾的內容，辨識檔案類型、所屬專案和用途
          </p>
        </div>
      )}
    </div>
  );
}
