

import { fetchTranscript } from "youtube-transcript-plus";

export const getYouTubeTranscript = async (youtubeUrl) => {
    if (!youtubeUrl || typeof youtubeUrl !== "string") {
        throw new Error("A valid YouTube URL is required");
    }

    try {
        const segments = await fetchTranscript(youtubeUrl, {
            retries: 3,
            retryDelay: 1000
        });

        if (!segments || segments.length === 0) {
            throw new Error("No captions are available for this video");
        }

        // Preserve every available caption segment
        const transcript = segments
            .map((segment) => segment.text?.trim())
            .filter(Boolean)
            .join("\n");

        if (!transcript.trim()) {
            throw new Error("The video transcript is empty");
        }

        console.log("Total caption segments:", segments.length);
        console.log("Transcript characters:", transcript.length);

        return {
            transcript,
            language: segments[0]?.lang || "unknown"
        };

    } catch (error) {
        console.error("YouTube transcript error:", error);

        throw new Error(
            "Unable to retrieve captions. This video may not have accessible captions."
        );
    }
};
