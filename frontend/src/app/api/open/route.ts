import { NextRequest, NextResponse } from "next/server";
import { exec } from "child_process";
import { promisify } from "util";
import path from "path";

const execAsync = promisify(exec);

export async function POST(request: NextRequest) {
    try {
        const { filePath, openFolder } = await request.json();

        if (!filePath || typeof filePath !== "string") {
            return NextResponse.json({ error: "Invalid path" }, { status: 400 });
        }

        // Determine what to open
        const targetPath = openFolder ? path.dirname(filePath) : filePath;

        // Windows: use explorer to open file or folder
        // The /select flag highlights the file in explorer
        const command = openFolder
            ? `explorer "${targetPath}"`
            : `explorer /select,"${filePath}"`;

        await execAsync(command);

        return NextResponse.json({ success: true, opened: targetPath });
    } catch (error) {
        console.error("Failed to open path:", error);
        return NextResponse.json(
            { error: "Failed to open path" },
            { status: 500 }
        );
    }
}
