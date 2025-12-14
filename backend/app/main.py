"""
FileHelper Backend - FastAPI LLM Service
"""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager

from app.routers import classify
from app.routers import folder_router
from app.services.llm_service import LLMService
from app.services.folder_service import FolderAnalysisService

# Global service instances
llm_service: LLMService | None = None
folder_service: FolderAnalysisService | None = None


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan - load/unload LLM models"""
    global llm_service, folder_service
    
    print("🚀 Loading LLM models...")
    
    # Load folder analysis service (primary)
    folder_service = FolderAnalysisService()
    folder_router.folder_service = folder_service  # Inject into router
    
    # Also keep legacy LLM service for backwards compatibility
    llm_service = LLMService()
    
    print("✅ All models loaded successfully!")
    yield
    
    print("👋 Shutting down...")
    del folder_service
    del llm_service


app = FastAPI(
    title="FileHelper LLM Service",
    description="AI-powered file classification using local LLM",
    version="0.2.0",
    lifespan=lifespan,
)

# CORS for Next.js frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allow all origins for development
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include routers
app.include_router(classify.router, prefix="/api", tags=["classify"])
app.include_router(folder_router.router, prefix="/api/folder", tags=["folder"])


@app.get("/")
async def root():
    return {"message": "FileHelper LLM Service", "status": "running"}


@app.get("/health")
async def health():
    return {
        "status": "healthy",
        "llm_loaded": llm_service is not None,
        "folder_service_loaded": folder_service is not None,
        "gpu_available": folder_service.is_gpu_available() if folder_service else False,
    }


def get_llm_service() -> LLMService:
    """Dependency to get LLM service instance"""
    if llm_service is None:
        raise RuntimeError("LLM service not initialized")
    return llm_service
