import os
import tempfile
import subprocess
import secrets
import traceback
from pathlib import Path
from typing import Literal
from urllib.parse import urlparse

import requests
import yt_dlp
from dotenv import load_dotenv
from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel, HttpUrl
from faster_whisper import WhisperModel
DENO_BIN = Path(__file__).resolve().parent / ".deno" / "bin"

os.environ["PATH"] = (
    str(DENO_BIN) + os.pathsep + os.environ.get("PATH", "")
)

load_dotenv()

app = FastAPI(title="VidAI Transcription API")

API_KEY = os.getenv("TRANSCRIPTION_API_KEY")
MODEL_SIZE = os.getenv("WHISPER_MODEL", "small")

if not API_KEY:
    raise RuntimeError("TRANSCRIPTION_API_KEY is missing from .env")

whisper_model = None


class TranscriptionRequest(BaseModel):
    videoUrl: HttpUrl
    sourceType: Literal["youtube", "upload"] = "upload"


def get_model():
    global whisper_model

    if whisper_model is None:
        print("Whisper model loading started", flush=True)
        whisper_model = WhisperModel(
            MODEL_SIZE,
            device="cpu",
            compute_type="int8"
        )
        print("Whisper model loading completed", flush=True)

    return whisper_model
def download_youtube_audio(url, destination):
    print("YouTube audio download started", flush=True)

    ydl_options = {
        "format": "bestaudio/best",
        "outtmpl": str(destination) + ".%(ext)s",
        "noplaylist": True,
        "quiet": False,
        "no_warnings": False,
        "socket_timeout": 30,
        "retries": 3,
    }

    try:
        with yt_dlp.YoutubeDL(ydl_options) as ydl:
            info = ydl.extract_info(str(url), download=True)
            downloaded_file = Path(ydl.prepare_filename(info))

        if not downloaded_file.exists() or downloaded_file.stat().st_size == 0:
            raise HTTPException(
                status_code=422,
                detail="YouTube audio download produced an empty file"
            )

        print("YouTube audio download completed", flush=True)
        return downloaded_file

    except Exception as error:
        print("YouTube audio download error:", repr(error), flush=True)
        raise HTTPException(
            status_code=502,
            detail="Unable to download YouTube audio. The video may be restricted or unavailable."
        )
print("STEP1: Starting Cloudinary video download function")


def download_video(url, destination):
    print("STEP2: Cloudinary download started", flush=True)

    parsed = urlparse(str(url))

    if (
        parsed.scheme != "https"
        or parsed.hostname != "res.cloudinary.com"
        or parsed.port is not None
        or parsed.username is not None
        or parsed.password is not None
    ):
        raise HTTPException(
            status_code=400,
            detail="Only valid Cloudinary URLs are accepted"
        )

    max_size = 500 * 1024 * 1024
    downloaded = 0

    try:
        with requests.get(
            str(url),
            stream=True,
            timeout=(30, 320),
            headers={
                "User-Agent": "Mozilla/5.0",
                "Accept": "video/*,audio/*,*/*"
            }
        ) as response:

            response.raise_for_status()

            content_type = response.headers.get(
                "Content-Type", ""
            ).lower()

            if not (
                content_type.startswith("video/")
                or content_type.startswith("audio/")
                or content_type == "application/octet-stream"
            ):
                raise HTTPException(
                    status_code=415,
                    detail=f"Unexpected media content type: {content_type}"
                )

            with open(destination, "wb") as file:
                for chunk in response.iter_content(
                    chunk_size=1024 * 1024
                ):
                    if not chunk:
                        continue

                    downloaded += len(chunk)

                    if downloaded > max_size:
                        raise HTTPException(
                            status_code=413,
                            detail="Media is too large"
                        )

                    file.write(chunk)

            if downloaded == 0:
                raise HTTPException(
                    status_code=400,
                    detail="Downloaded media is empty"
                )

    except requests.Timeout as error:
        print("Cloudinary download timed out:", repr(error))
        raise HTTPException(
            status_code=504,
            detail="Cloudinary media download timed out. Please try again."
        )

    except requests.RequestException as error:
        print("Cloudinary download error:", repr(error))
        raise HTTPException(
            status_code=502,
            detail="Unable to download Cloudinary media"
        )



@app.get("/health")
def health_check():
    return {
        "success": True,
        "message": "VidAI transcription service is running"
    }


@app.post("/transcribe")
def transcribe_video(
    request: TranscriptionRequest,
    x_transcription_key: str = Header(None)
):
    if not x_transcription_key:
        raise HTTPException(
            status_code=401,
            detail="Unauthorized"
        )

    if not secrets.compare_digest(API_KEY, x_transcription_key):
        raise HTTPException(
            status_code=401,
            detail="Invalid API key"
        )


    with tempfile.TemporaryDirectory() as temp_dir:

        video_path = Path(temp_dir) / "video"
        audio_path = Path(temp_dir) / "audio.wav"

        if request.sourceType == "youtube":
            video_path = download_youtube_audio(
                request.videoUrl,
                video_path
            )
        else:
            download_video(request.videoUrl, video_path)

        print("FFmpeg audio extraction started", flush=True)

        try:
            subprocess.run(
                [
                    "ffmpeg",
                    "-nostdin",
                    "-y",
                    "-i", str(video_path),
                    "-vn",
                    "-ac", "1",
                    "-ar", "16000",
                    "-c:a", "pcm_s16le",
                    str(audio_path)
                ],
                check=True,
                capture_output=True,
                timeout=1800
            )

        except subprocess.TimeoutExpired:
            raise HTTPException(
                status_code=504,
                detail="Audio extraction timed out"
            )

        except subprocess.CalledProcessError:
            raise HTTPException(
                status_code=422,
                detail="Audio extraction failed"
            )
        except Exception:
            traceback.print_exc()
            raise

        print("FFmpeg audio extraction completed successfully", flush=True)
        probe = subprocess.run(
            [
                "ffprobe",
                "-v", "error",
                "-show_entries", "format=duration",
                "-of", "default=noprint_wrappers=1:nokey=1",
                str(audio_path)
            ],
            capture_output=True,
            text=True,
            check=True
        )

        print("Actual extracted audio duration:", probe.stdout.strip(), "seconds", flush=True)
        
        try:
            model=get_model()
        except Exception as error:
            print("Whisper model loading error",str(error))
            traceback.print_exc()
            raise HTTPException(
                status_code=503,
                detail="Transcription model is unavailable"
            )
      
        print("Whisper transcription started", flush=True)
        print("Audio file size:", audio_path.stat().st_size, "bytes", flush=True)

        try:
            segments, info = model.transcribe(
                str(audio_path),
                language=None,
                beam_size=5,
                vad_filter=False,
                condition_on_previous_text=True
            )

            print("Detected language:", info.language, flush=True)
            print("Audio duration:", info.duration, "seconds", flush=True)

            transcript = "\n".join(
                segment.text.strip()
                for segment in segments
                if segment.text.strip()
            ).strip()

            print("Whisper transcription completed", flush=True)

        except Exception:
            traceback.print_exc()
            raise HTTPException(
                status_code=500,
                detail="Transcription failed"
            )

        if not transcript:
            raise HTTPException(
                status_code=422,
                detail="No speech detected"
            )
        if len(transcript)>50000:
           raise HTTPException(
                           status_code=413,
                           detail="Transcription exceeds th maximum allowed length of 50,000 characters"
                       )

        return {
            "success": True,
            "transcript": transcript,
            "language": info.language,
            "duration": info.duration
        }