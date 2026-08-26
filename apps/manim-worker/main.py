import os
import sys
import re
import uuid
import shutil
import tempfile
import subprocess
from typing import Optional, Dict, Any, Literal
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
import boto3
from botocore.exceptions import BotoCoreError, ClientError

from recipes.function_graph import generate_function_graph_code
from recipes.geometry_construction import generate_geometry_code
from recipes.equation_transform import generate_equation_transform_code

app = FastAPI(title="AI Video Gen - Manim Worker", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

OUTPUT_DIR = os.getenv("OUTPUT_DIR", "/app/output")
os.makedirs(OUTPUT_DIR, exist_ok=True)
app.mount("/static", StaticFiles(directory=OUTPUT_DIR), name="static")

MINIO_ENDPOINT = os.getenv("MINIO_ENDPOINT", "http://minio:9000")
MINIO_ACCESS_KEY = os.getenv("MINIO_ACCESS_KEY", "minioadmin")
MINIO_SECRET_KEY = os.getenv("MINIO_SECRET_KEY", "minioadmin")
MINIO_BUCKET = os.getenv("MINIO_BUCKET", "ai-video-gen-assets")
MINIO_PUBLIC_URL = os.getenv("MINIO_PUBLIC_URL", "http://localhost:9000")


def get_s3_client():
    return boto3.client(
        "s3",
        endpoint_url=MINIO_ENDPOINT,
        aws_access_key_id=MINIO_ACCESS_KEY,
        aws_secret_access_key=MINIO_SECRET_KEY,
        region_name="us-east-1",
    )


def upload_to_minio(local_file_path: str, object_key: str) -> Optional[str]:
    try:
        s3 = get_s3_client()
        s3.upload_file(
            local_file_path,
            MINIO_BUCKET,
            object_key,
            ExtraArgs={"ContentType": "video/mp4"},
        )
        return f"{MINIO_PUBLIC_URL}/{MINIO_BUCKET}/{object_key}"
    except Exception as e:
        print(f"Warning: MinIO upload failed ({e}), falling back to local static URL", file=sys.stderr)
        return None


class RenderRecipeRequest(BaseModel):
    recipe_name: str
    params: Dict[str, Any] = {}
    duration_seconds: float = 6.0
    aspect_ratio: Literal["16:9", "9:16"] = "16:9"
    quality: Literal["l", "m", "h", "k"] = "m"


class RenderCodeRequest(BaseModel):
    python_code: str
    scene_class: str = "GeneratedScene"
    duration_seconds: float = 6.0
    aspect_ratio: Literal["16:9", "9:16"] = "16:9"
    quality: Literal["l", "m", "h", "k"] = "m"


class RenderResponse(BaseModel):
    success: bool
    video_url: Optional[str] = None
    local_path: Optional[str] = None
    duration_seconds: float
    stderr: str = ""
    stdout: str = ""
    error: Optional[str] = None


@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "service": "manim-worker",
        "version": "0.1.0",
        "output_dir": OUTPUT_DIR,
    }


def execute_manim_render(
    code_content: str,
    scene_class: str = "GeneratedScene",
    aspect_ratio: str = "16:9",
    quality: str = "m",
    duration_seconds: float = 6.0,
) -> RenderResponse:
    job_id = str(uuid.uuid4())
    temp_dir = tempfile.mkdtemp(prefix=f"manim_{job_id}_")
    script_path = os.path.join(temp_dir, "scene.py")

    with open(script_path, "w", encoding="utf-8") as f:
        f.write(code_content)

    # Calculate resolution based on aspect ratio and quality
    resolution_arg = "1920,1080" if aspect_ratio == "16:9" else "1080,1920"
    if quality == "l":
        resolution_arg = "854,480" if aspect_ratio == "16:9" else "480,854"
    elif quality == "m":
        resolution_arg = "1280,720" if aspect_ratio == "16:9" else "720,1280"

    # Auto-detect Scene class name if GeneratedScene is not present or custom class is defined
    target_class = scene_class
    match = re.search(r"class\s+([A-Za-z0-9_]+)\s*\(\s*(?:Scene|ThreeDScene|MovingCameraScene|VectorScene|LinearTransformationScene|SpecialThreeDScene)\s*\)", code_content)
    if match:
        target_class = match.group(1)

    cmd = [
        "manim",
        f"-q{quality}",
        f"-r", resolution_arg,
        "--media_dir", temp_dir,
        script_path,
        target_class,
    ]

    try:
        process = subprocess.run(
            cmd,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
            timeout=120,
        )

        stdout = process.stdout
        stderr = process.stderr

        if process.returncode != 0:
            return RenderResponse(
                success=False,
                duration_seconds=duration_seconds,
                stderr=stderr,
                stdout=stdout,
                error=f"Manim process failed with exit code {process.returncode}",
            )

        # Locate rendered MP4
        found_mp4 = None
        for root, _, files in os.walk(temp_dir):
            for file in files:
                if file.endswith(".mp4") and not file.startswith("partial_movie_files"):
                    found_mp4 = os.path.join(root, file)
                    break
            if found_mp4:
                break

        if not found_mp4 or not os.path.exists(found_mp4):
            return RenderResponse(
                success=False,
                duration_seconds=duration_seconds,
                stderr=stderr,
                stdout=stdout,
                error="Manim executed but output MP4 was not found",
            )

        dest_filename = f"manim_{job_id}.mp4"
        dest_path = os.path.join(OUTPUT_DIR, dest_filename)
        shutil.copy2(found_mp4, dest_path)

        # Upload to MinIO
        s3_key = f"manim/{dest_filename}"
        s3_url = upload_to_minio(dest_path, s3_key)

        video_url = s3_url if s3_url else f"/static/{dest_filename}"

        return RenderResponse(
            success=True,
            video_url=video_url,
            local_path=dest_path,
            duration_seconds=duration_seconds,
            stdout=stdout,
            stderr=stderr,
        )

    except subprocess.TimeoutExpired:
        return RenderResponse(
            success=False,
            duration_seconds=duration_seconds,
            error="Manim rendering timed out after 120 seconds",
        )
    except Exception as e:
        return RenderResponse(
            success=False,
            duration_seconds=duration_seconds,
            error=str(e),
        )
    finally:
        shutil.rmtree(temp_dir, ignore_errors=True)


@app.post("/render-recipe", response_model=RenderResponse)
def render_recipe(req: RenderRecipeRequest):
    if req.recipe_name == "function_graph":
        code = generate_function_graph_code(req.params, req.duration_seconds, req.aspect_ratio)
    elif req.recipe_name == "geometry_construction":
        code = generate_geometry_code(req.params, req.duration_seconds, req.aspect_ratio)
    elif req.recipe_name == "equation_transform":
        code = generate_equation_transform_code(req.params, req.duration_seconds, req.aspect_ratio)
    else:
        raise HTTPException(
            status_code=400,
            detail=f"Unknown recipe: '{req.recipe_name}'. Available recipes: function_graph, geometry_construction, equation_transform",
        )

    return execute_manim_render(
        code_content=code,
        scene_class="GeneratedScene",
        aspect_ratio=req.aspect_ratio,
        quality=req.quality,
        duration_seconds=req.duration_seconds,
    )


@app.post("/render-code", response_model=RenderResponse)
def render_code(req: RenderCodeRequest):
    return execute_manim_render(
        code_content=req.python_code,
        scene_class=req.scene_class,
        aspect_ratio=req.aspect_ratio,
        quality=req.quality,
        duration_seconds=req.duration_seconds,
    )
