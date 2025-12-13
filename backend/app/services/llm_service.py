"""
LLM Service - Handles loading and inference with local LLM using ROCm
"""
import json
import re
import torch
from transformers import AutoModelForCausalLM, AutoTokenizer
from typing import Optional

from app.prompts.classify import format_path_prompt
from app.models.schemas import Classification


class LLMService:
    """Service for LLM-based file classification"""
    
    # Use 3B model for faster inference (7B was too slow)
    DEFAULT_MODEL = "Qwen/Qwen2.5-3B-Instruct"
    
    def __init__(self, model_name: Optional[str] = None):
        """Initialize the LLM service and load the model"""
        self.model_name = model_name or self.DEFAULT_MODEL
        self.device = "cuda" if torch.cuda.is_available() else "cpu"
        
        print(f"📦 Loading model: {self.model_name}")
        print(f"🎮 Device: {self.device}")
        
        if self.device == "cuda":
            print(f"🎮 GPU: {torch.cuda.get_device_name(0)}")
            print(f"💾 VRAM: {torch.cuda.get_device_properties(0).total_memory / 1024**3:.1f} GB")
        
        # Load tokenizer
        self.tokenizer = AutoTokenizer.from_pretrained(
            self.model_name,
            trust_remote_code=True,
        )
        
        # Load model with appropriate settings for GPU
        self.model = AutoModelForCausalLM.from_pretrained(
            self.model_name,
            torch_dtype=torch.float16 if self.device == "cuda" else torch.float32,
            device_map="auto",
            trust_remote_code=True,
        )
        
        print(f"✅ Model loaded successfully!")
    
    def is_gpu_available(self) -> bool:
        """Check if GPU is available"""
        return self.device == "cuda"
    
    def classify_path(
        self,
        path: str,
        filename: str,
        ext: str,
        size: int,
    ) -> Classification:
        """
        Classify a file based on its path using LLM
        
        Args:
            path: Full file path
            filename: File name
            ext: File extension
            size: File size in bytes
            
        Returns:
            Classification result
        """
        # Format the prompt
        prompt = format_path_prompt(path, filename, ext, size)
        
        # Prepare messages for chat model
        messages = [
            {"role": "system", "content": "分類檔案。只輸出JSON: {\"category\":\"類別\",\"confidence\":0.0-1.0,\"reason\":\"原因\"}"},
            {"role": "user", "content": prompt},
        ]
        
        # Tokenize
        text = self.tokenizer.apply_chat_template(
            messages,
            tokenize=False,
            add_generation_prompt=True,
        )
        
        model_inputs = self.tokenizer([text], return_tensors="pt").to(self.device)
        
        # Generate - use minimal tokens for speed
        with torch.no_grad():
            generated_ids = self.model.generate(
                **model_inputs,
                max_new_tokens=80,  # Reduced for faster inference
                temperature=0.1,   # Lower for more deterministic output
                do_sample=False,   # Greedy decoding is faster
                pad_token_id=self.tokenizer.eos_token_id,
            )
        
        # Decode only the new tokens
        generated_ids = [
            output_ids[len(input_ids):]
            for input_ids, output_ids in zip(model_inputs.input_ids, generated_ids)
        ]
        
        response = self.tokenizer.batch_decode(generated_ids, skip_special_tokens=True)[0]
        
        # Parse JSON response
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
    
    def _parse_json_response(self, response: str) -> dict:
        """Parse JSON from LLM response, handling markdown code blocks"""
        # Remove markdown code blocks if present
        response = response.strip()
        
        # Try to find JSON in the response
        json_match = re.search(r'\{[^{}]*\}', response, re.DOTALL)
        if json_match:
            return json.loads(json_match.group())
        
        # If no match, try parsing the whole response
        return json.loads(response)
    
    def generate(self, prompt: str, system_prompt: str = "你是一個智慧助手。", max_tokens: int = 500) -> str:
        """
        Generic text generation method
        
        Args:
            prompt: User prompt
            system_prompt: System instruction
            max_tokens: Maximum tokens to generate
            
        Returns:
            Generated text response
        """
        messages = [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": prompt},
        ]
        
        text = self.tokenizer.apply_chat_template(
            messages,
            tokenize=False,
            add_generation_prompt=True,
        )
        
        model_inputs = self.tokenizer([text], return_tensors="pt").to(self.device)
        
        with torch.no_grad():
            generated_ids = self.model.generate(
                **model_inputs,
                max_new_tokens=max_tokens,
                temperature=0.1,
                do_sample=False,
                pad_token_id=self.tokenizer.eos_token_id,
            )
        
        generated_ids = [
            output_ids[len(input_ids):]
            for input_ids, output_ids in zip(model_inputs.input_ids, generated_ids)
        ]
        
        response = self.tokenizer.batch_decode(generated_ids, skip_special_tokens=True)[0]
        return response
    
    def parse_json_array(self, response: str) -> list:
        """Parse JSON array from LLM response"""
        response = response.strip()
        
        # Remove markdown code blocks
        if response.startswith("```"):
            lines = response.split("\n")
            response = "\n".join(lines[1:-1] if lines[-1] == "```" else lines[1:])
        
        # Try to find JSON array
        array_match = re.search(r'\[.*\]', response, re.DOTALL)
        if array_match:
            return json.loads(array_match.group())
        
        return json.loads(response)
    
    def __del__(self):
        """Cleanup when service is destroyed"""
        if hasattr(self, 'model'):
            del self.model
        if hasattr(self, 'tokenizer'):
            del self.tokenizer
        if torch.cuda.is_available():
            torch.cuda.empty_cache()
