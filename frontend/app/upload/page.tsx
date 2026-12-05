
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function UploadVideoPage() {
    const router = useRouter();

    const [title, setTitle] = useState("");
    const [description, setDescription] = useState("");
    const [videoFile, setVideoFile] = useState<File | null>(null);
    const [thumbnail, setThumbnail] = useState<File | null>(null);
    const [youtubeUrl, setYoutubeUrl] = useState("");

    const [uploadType, setUploadType] = useState<"file" | "youtube">("file");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const handleUpload = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setError("");

        if (!title.trim() || !description.trim()) {
            setError("Please enter title and description.");
            return;
        }

        if (uploadType === "file" && (!videoFile || !thumbnail)) {
            setError("Please select both video and thumbnail.");
            return;
        }

        if (uploadType === "youtube" && !youtubeUrl.trim()) {
            setError("Please enter a YouTube video URL.");
            return;
        }

        try {
            setLoading(true);

            const apiUrl = process.env.NEXT_PUBLIC_API_URL;

            if (!apiUrl) {
                throw new Error("API URL is missing.");
            }

            let response: Response;

            if (uploadType === "file") {
                const formData = new FormData();

                formData.append("title", title.trim());
                formData.append("description", description.trim());
                formData.append("videofile", videoFile!);
                formData.append("thumbnail", thumbnail!);

                response = await fetch(
                    `${apiUrl.replace(/\/+$/, "")}/video/upload`,
                    {
                        method: "POST",
                        credentials: "include",
                        body: formData
                    }
                );
            } else {
                response = await fetch(
                    `${apiUrl.replace(/\/+$/, "")}/video/youtube`,
                    {
                        method: "POST",
                        credentials: "include",
                        headers: {
                            "Content-Type": "application/json"
                        },
                        body: JSON.stringify({
                            title: title.trim(),
                            description: description.trim(),
                            youtubeUrl: youtubeUrl.trim()
                        })
                    }
                );
            }

            const result = await response.json();

            if (!response.ok) {
                throw new Error(
                    result.message || "Video could not be added."
                );
            }

            const uploadedVideo = result.data;

            if (!uploadedVideo?._id) {
                throw new Error("Video ID is missing.");
            }

            router.push(`/videos/${uploadedVideo._id}`);

        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Something went wrong."
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <main className="min-h-screen bg-slate-950 text-white px-6 py-12">
            <div className="max-w-2xl mx-auto">

                <h1 className="text-3xl font-bold mb-2">
                    Add Educational Video
                </h1>

                <p className="text-slate-400 mb-8">
                    Upload a video or add a YouTube link to VidAI.
                </p>

                <form
                    onSubmit={handleUpload}
                    className="space-y-6 bg-slate-900 p-6 rounded-2xl border border-slate-800"
                >

                    {/* Upload Type */}
                    <div>
                        <label className="block mb-3 font-medium">
                            Choose Video Source
                        </label>

                        <div className="grid grid-cols-2 gap-3">
                            <button
                                type="button"
                                onClick={() => {
                                    setUploadType("file");
                                    setError("");
                                }}
                                className={`p-3 rounded-lg font-semibold ${
                                    uploadType === "file"
                                        ? "bg-violet-600"
                                        : "bg-slate-800"
                                }`}
                            >
                                Upload Video File
                            </button>

                            <button
                                type="button"
                                onClick={() => {
                                    setUploadType("youtube");
                                    setError("");
                                }}
                                className={`p-3 rounded-lg font-semibold ${
                                    uploadType === "youtube"
                                        ? "bg-violet-600"
                                        : "bg-slate-800"
                                }`}
                            >
                                YouTube Link
                            </button>
                        </div>
                    </div>

                    {/* Title */}
                    <div>
                        <label className="block mb-2 font-medium">
                            Video Title
                        </label>

                        <input
                            type="text"
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            placeholder="Enter video title"
                            className="w-full p-3 rounded-lg bg-slate-800 border border-slate-700 outline-none"
                            required
                        />
                    </div>

                    {/* Description */}
                    <div>
                        <label className="block mb-2 font-medium">
                            Description
                        </label>

                        <textarea
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            placeholder="Describe your educational video"
                            rows={4}
                            className="w-full p-3 rounded-lg bg-slate-800 border border-slate-700 outline-none"
                            required
                        />
                    </div>

                    {/* File Upload */}
                    {uploadType === "file" && (
                        <>
                            <div>
                                <label className="block mb-2 font-medium">
                                    Select Video
                                </label>

                                <input
                                    type="file"
                                    accept="video/*"
                                    onChange={(e) =>
                                        setVideoFile(e.target.files?.[0] || null)
                                    }
                                    className="w-full text-sm"
                                    required
                                />

                                {videoFile && (
                                    <p className="text-sm text-green-400 mt-2">
                                        Selected: {videoFile.name}
                                    </p>
                                )}
                            </div>

                            <div>
                                <label className="block mb-2 font-medium">
                                    Select Thumbnail
                                </label>

                                <input
                                    type="file"
                                    accept="image/*"
                                    onChange={(e) =>
                                        setThumbnail(e.target.files?.[0] || null)
                                    }
                                    className="w-full text-sm"
                                    required
                                />

                                {thumbnail && (
                                    <p className="text-sm text-green-400 mt-2">
                                        Selected: {thumbnail.name}
                                    </p>
                                )}
                            </div>
                        </>
                    )}

                    {/* YouTube URL */}
                    {uploadType === "youtube" && (
                        <div>
                            <label className="block mb-2 font-medium">
                                YouTube Video URL
                            </label>

                            <input
                                type="url"
                                value={youtubeUrl}
                                onChange={(e) => setYoutubeUrl(e.target.value)}
                                placeholder="https://www.youtube.com/watch?v=..."
                                className="w-full p-3 rounded-lg bg-slate-800 border border-slate-700 outline-none"
                                required
                            />

                            <p className="mt-2 text-sm text-gray-400">
                                Paste a YouTube video link. The video must
                                allow embedding to play inside VidAI.
                            </p>
                        </div>
                    )}

                    {/* Error */}
                    {error && (
                        <p className="text-red-400 text-sm">
                            {error}
                        </p>
                    )}

                    {/* Submit */}
                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full bg-violet-600 hover:bg-violet-700 disabled:opacity-50 p-3 rounded-lg font-semibold"
                    >
                        {loading
                            ? "Please wait..."
                            : uploadType === "file"
                                ? "Upload Video"
                                : "Add YouTube Video"}
                    </button>

                </form>
            </div>
        </main>
    );
}
