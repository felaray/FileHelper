/**
 * Scan API Route - Server-side file scanning
 */
import { NextRequest, NextResponse } from "next/server";
import { scanDirectory } from "@/lib/scanner";

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { path: rootPath, maxDepth, excludePatterns } = body;

        if (!rootPath) {
            return NextResponse.json(
                { error: "Path is required" },
                { status: 400 }
            );
        }

        const startTime = Date.now();
        const files = await scanDirectory(rootPath, {
            maxDepth,
            excludePatterns,
        });
        const scanTime = Date.now() - startTime;

        const totalSize = files.reduce((sum, f) => sum + f.size, 0);

        return NextResponse.json({
            files,
            totalSize,
            scanTime,
            count: files.length,
        });
    } catch (error) {
        console.error("Scan error:", error);
        return NextResponse.json(
            { error: error instanceof Error ? error.message : "Scan failed" },
            { status: 500 }
        );
    }
}
