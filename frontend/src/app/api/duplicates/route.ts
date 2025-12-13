/**
 * Duplicates API Route - Find duplicate files
 */
import { NextRequest, NextResponse } from "next/server";
import { findDuplicates } from "@/lib/hasher";
import type { FileInfo } from "@/types";

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { files } = body as { files: FileInfo[] };

        if (!files || !Array.isArray(files)) {
            return NextResponse.json(
                { error: "Files array is required" },
                { status: 400 }
            );
        }

        const startTime = Date.now();
        const duplicates = await findDuplicates(files);
        const processTime = Date.now() - startTime;

        return NextResponse.json({
            duplicates,
            processTime,
            groupCount: duplicates.length,
            duplicateFileCount: duplicates.reduce((sum, g) => sum + g.paths.length, 0),
        });
    } catch (error) {
        console.error("Duplicate detection error:", error);
        return NextResponse.json(
            { error: error instanceof Error ? error.message : "Detection failed" },
            { status: 500 }
        );
    }
}
