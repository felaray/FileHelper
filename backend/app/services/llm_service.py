"""
LLM Service - Uses LM Studio's OpenAI-compatible API for local LLM inference
"""
import json
import re
import httpx
from typing import Optional

from app.prompts.classify import format_path_prompt
from app.models.schemas import Classification


class LLMService:
    """Service for LLM-based file classification using LM Studio"""
    
    # LM Studio default endpoint (OpenAI-compatible)
    LM_STUDIO_BASE_URL = "http://localhost:1234/v1"
    
    def __init__(self, base_url: Optional[str] = None):
        """Initialize the LLM service"""
        self.base_url = base_url or self.LM_STUDIO_BASE_URL
        self.client = httpx.Client(timeout=120.0)
        
        print(f"�️ LM Studio LLM Service initialized")
        print(f"� Endpoint: {self.base_url}")
    
    def is_gpu_available(self) -> bool:
        """Check if LM Studio server is available"""
        try:
            response = self.client.get(f"{self.base_url}/models")
            return response.status_code == 200
        except Exception:
            return False
    
    def classify_path(
        self,
        path: str,
        filename: str,
        ext: str,
        size: int,
    ) -> Classification:
        """
        Classify a file based on its path using LLM
        """
        prompt = format_path_prompt(path, filename, ext, size)
        
        response = self._chat(
            system_prompt="分類檔案。只輸出JSON: {\"category\":\"類別\",\"confidence\":0.0-1.0,\"reason\":\"原因\"}",
            user_prompt=prompt,
            max_tokens=80,
        )
        
        try:
            result = self._parse_json_response(response)
            return Classification(
                path=path,
                category=result.get("category", "unknown"),
                confidence=float(result.get("confidence", 0.5)),
                reasons=[result.get("reason", "LLM 分析")],
                llm_used=True,
            )
        except Exception as e:
            print(f"⚠️ Failed to parse LLM response: {e}")
            print(f"   Response was: {response}")
            return Classification(
                path=path,
                category="unknown",
                confidence=0.3,
                reasons=[f"LLM 分析失敗: {str(e)}"],
                llm_used=True,
            )
    
    def _chat(self, system_prompt: str, user_prompt: str, max_tokens: int = 500) -> str:
        """Send a chat request to LM Studio (OpenAI-compatible API)"""
        payload = {
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
            "max_tokens": max_tokens,
            "temperature": 0.1,
            "stream": False,
        }
        
        response = self.client.post(
            f"{self.base_url}/chat/completions",
            json=payload,
        )
        response.raise_for_status()
        
        data = response.json()
        return data["choices"][0]["message"]["content"]
    
    def _parse_json_response(self, response: str) -> dict:
        """Parse JSON from LLM response"""
        response = response.strip()
        
        json_match = re.search(r'\{[^{}]*\}', response, re.DOTALL)
        if json_match:
            return json.loads(json_match.group())
        
        return json.loads(response)
    
    def generate(self, prompt: str, system_prompt: str = "你是一個智慧助手。", max_tokens: int = 500) -> str:
        """Generic text generation method"""
        return self._chat(system_prompt, prompt, max_tokens)
    
    def parse_json_array(self, response: str) -> list:
        """Parse JSON array from LLM response"""
        response = response.strip()
        
        if response.startswith("```"):
            lines = response.split("\n")
            response = "\n".join(lines[1:-1] if lines[-1] == "```" else lines[1:])
        
        array_match = re.search(r'\[.*\]', response, re.DOTALL)
        if array_match:
            return json.loads(array_match.group())
        
        return json.loads(response)
    
    def __del__(self):
        """Cleanup"""
        if hasattr(self, 'client'):
            self.client.close()
