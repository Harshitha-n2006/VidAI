import mongoose from "mongoose";
import { getYouTubeTranscript } from "../services/youtubeTranscript.service.js";

import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import {Agent ,fetch as undiciFetch} from "undici"

import { video as VideoModel } from "../models/video.model.js";
import { AiContent } from "../models/aiConnect.model.js";

import {
    generateStudyMaterial,
    translateTranscriptToEnglish
} from "../services/ai.service.js";
const transcriptionAgent= new Agent({
    headersTimeout:30*60*1000,
    bodyTimeout:30*60*1000
})

    const getStudentAiContent=(aiContent)=>{
        const content=aiContent.toObject();
        return{
            ...content,
            quiz:content.quiz.map((question)=>{
                const{
                    correctAnswer,
                    explanation,
                    ...studentQuestion
                }=question;
                return studentQuestion;
                
            })||[]
        }
    }


// Generate AI study material from a manually provided transcript
const generateAiContent = asyncHandler(async (req, res) => {
    const { videoId } = req.params;
    const { transcript } = req.body;

    if (!mongoose.isValidObjectId(videoId)) {
        throw new ApiError(400, "Invalid video ID");
    }

    if (
        typeof transcript !== "string" ||
        !transcript.trim()
    ) {
        throw new ApiError(400, "Transcript is required");
    }

    if (transcript.length > 50000) {
        throw new ApiError(
            413,
            "Transcript is too long. Please provide a shorter transcript."
        );
    }

    const videoItem = await VideoModel.findById(videoId);

    if (!videoItem) {
        throw new ApiError(404, "Educational video not found");
    }

    if (String(videoItem.owner) !== String(req.user._id)) {
        throw new ApiError(
            403,
            "You are not authorized to generate content for this video"
        );
    }

    let aiContent = await AiContent.findOne({
        video: videoId
    });

    if (!aiContent) {
        aiContent = new AiContent({
            video: videoId,
            transcript: transcript.trim(),
            status: "processing"
        });
    } else {
        aiContent.transcript = transcript.trim();
        aiContent.status = "processing";
    }

    aiContent.errorMessage = "";
    await aiContent.save();
   

    try {
         
            const generatedContent = await generateStudyMaterial(
            transcript.trim()
        );
        
         

        aiContent.summary = generatedContent.summary;
        aiContent.importantTopics =
            generatedContent.importantTopics;
        aiContent.studyNotes = generatedContent.studyNotes;
        aiContent.importantQuestions =
            generatedContent.importantQuestions;
        aiContent.quiz = generatedContent.quiz;
        aiContent.status = "completed";

        await aiContent.save();

        return res.status(200).json(
            new ApiResponse(
                200,
                getStudentAiContent(aiContent),
                "AI study material generated successfully"
            )
        );
    } catch (error) {
        aiContent.status = "failed";
        aiContent.errorMessage = error instanceof ApiError
            ? error.message
            :
           "Trancription or AI generation failed .Please try again later.";

        await AiContent.findOneAndUpdate(
    { _id: aiContent._id },
    {
        $set: {
            status: "failed",
            errorMessage: aiContent.errorMessage
        }
    },
    { new: true }
);

throw error;
    }
});


// Automatically transcribe video and generate AI study material
// Automatically transcribe video and generate AI study material
const transcribeAndGenerateAiContent = asyncHandler(async (req, res) => {
    const { videoId } = req.params;

    // 1. Validate video ID
    if (!mongoose.isValidObjectId(videoId)) {
        throw new ApiError(400, "Invalid video ID");
    }

    // 2. Find video
    const videoItem = await VideoModel.findById(videoId);

    if (!videoItem) {
        throw new ApiError(404, "Educational video not found");
    }

    // 3. Check video ownership
    if (String(videoItem.owner) !== String(req.user._id)) {
        throw new ApiError(
            403,
            "You are not authorized to generate content for this video"
        );
    }

// 4. Check video source
const isYouTubeVideo =
    videoItem.sourceType === "youtube" &&
    Boolean(videoItem.youtubeUrl);

if (isYouTubeVideo) {
    console.log("YouTube video detected:", videoItem.youtubeUrl);
} else if (!videoItem.videofile) {
    throw new ApiError(400, "Video file URL not found");
}
    // 5. Atomically claim the AI content document
    let aiContent;

    try {
        aiContent = await AiContent.findOneAndUpdate(
            {
                video: videoId,
                status: { $ne: "processing" }
            },
            {
                $set: {
                    status: "processing",
                    errorMessage: ""
                },
                $setOnInsert: {
                    video: videoId
                }
            },
            {
                new: true,
                upsert: true,
                setDefaultsOnInsert: true
            }
        );
    } catch (error) {
        if (error.code === 11000) {
            throw new ApiError(
                409,
                "AI content generation is already in progress"
            );
        }

        throw error;
    }

    try {
        let transcript = aiContent.transcript?.trim();



// 6. Transcribe only if a transcript does not already exist
if (!transcript) {

    let videoUrl;
    let sourceType;

    if (isYouTubeVideo) {
        videoUrl = videoItem.youtubeUrl;
        sourceType = "youtube";

        // First try retrieving YouTube captions
        try {
            const youtubeData = await getYouTubeTranscript(videoUrl);

            transcript = youtubeData.transcript?.trim();

            if (transcript) {
                console.log(
                    "YouTube transcript retrieved. Language:",
                    youtubeData.language
                );
            }

        } catch (error) {
            console.log(
                "YouTube captions unavailable. Trying audio transcription:",
                error.message
            );
        }
    } else {
        videoUrl = videoItem.videofile;
        sourceType = "upload";
    }

    // Use Python transcription if captions are unavailable
    if (!transcript) {

        console.log(
            `Starting Python transcription. Source: ${sourceType}`
        );

        const transcriptionResponse = await undiciFetch(
            process.env.TRANSCRIPTION_SERVICE_URL ||
            "http://127.0.0.1:8001/transcribe",
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "x-transcription-key":
                        process.env.TRANSCRIPTION_API_KEY
                },
                body: JSON.stringify({
                    videoUrl,
                    sourceType
                }),
                dispatcher: transcriptionAgent,
                signal: AbortSignal.timeout(30 * 60 * 1000)
            }
        );

        const responseText = await transcriptionResponse.text();

        let transcriptionData;

        try {
            transcriptionData = JSON.parse(responseText);
        } catch {
            throw new ApiError(
                502,
                "Transcription service returned an invalid response"
            );
        }

        if (!transcriptionResponse.ok) {
            throw new ApiError(
                503,
                transcriptionData.detail ||
                "Transcription service failed"
            );
        }

        transcript = transcriptionData.transcript?.trim();
    }

    // Validate transcript
    if (!transcript) {
        throw new ApiError(
            502,
            "No transcript received"
        );
    }

    if (transcript.length > 50000) {
        throw new ApiError(
            413,
            "Transcript is too long for AI content generation"
        );
    }

    // Save transcript before Gemini generation
    aiContent.transcript = transcript;
    await aiContent.save();
}

// 10. Translate transcript into English
let englishTranscript;

try {
    englishTranscript =
        await translateTranscriptToEnglish(transcript);
} catch (error) {
    console.error("Translation failed:", error);

    throw new ApiError(
        502,
        "Unable to translate the video transcript into English."
    );
}
// Save English transcript for frontend display
aiContent.transcript = englishTranscript;

// 11. Generate study material using English transcript
let generatedContent;

try {
    generatedContent =
        await generateStudyMaterial(englishTranscript);
} catch (error) {
    console.error("Gemini generation failed:", error);

    throw new ApiError(
        502,
        "Unable to generate AI study material. Please try again."
    );
}

        // 11. Save generated content
        aiContent.summary = generatedContent.summary;
        aiContent.importantTopics =
            generatedContent.importantTopics;
        aiContent.studyNotes = generatedContent.studyNotes;
        aiContent.importantQuestions =
            generatedContent.importantQuestions;
        aiContent.quiz = generatedContent.quiz;
        aiContent.status = "completed";
        aiContent.errorMessage = "";

        await aiContent.save();

        // 12. Return response
        return res.status(200).json(
            new ApiResponse(
                200,
                getStudentAiContent(aiContent),
                "Video transcribed and AI study material generated successfully"
            )
        );

    } catch (error) {
        aiContent.status = "failed";

        aiContent.errorMessage =
            error instanceof ApiError
                ? error.message
                : "Transcription or AI generation failed. Please try again.";

        await aiContent.save();

        throw error;
    }
});


// Transcribe an authorized audio/video file for a YouTube video
const transcribeAuthorizedMedia = asyncHandler(async (req, res) => {
    const { videoId } = req.params;

    if (!mongoose.isValidObjectId(videoId)) {
        throw new ApiError(400, "Invalid video ID");
    }

    if (!req.file) {
        throw new ApiError(400, "Please upload an audio or video file");
    }

    const videoItem = await VideoModel.findById(videoId);

    if (!videoItem) {
        throw new ApiError(404, "Educational video not found");
    }

    if (String(videoItem.owner) !== String(req.user._id)) {
        throw new ApiError(403, "You are not authorized");
    }

    let aiContent;

    try {
        aiContent = await AiContent.findOneAndUpdate(
            {
                video: videoId,
                status: { $ne: "processing" }
            },
            {
                $set: {
                    status: "processing",
                    transcript: "",
                    errorMessage: ""
                },
                $setOnInsert: {
                    video: videoId
                }
            },
            {
                new: true,
                upsert: true,
                setDefaultsOnInsert: true
            }
        );
    } catch (error) {
        if (error.code === 11000) {
            throw new ApiError(409, "AI generation is already in progress");
        }
        throw error;
    }

    try {
        // Upload authorized media to Cloudinary
        const uploadedMedia = await uploadImage(req.file.path);

        if (!uploadedMedia?.secure_url) {
            throw new ApiError(500, "Media upload to Cloudinary failed");
        }

        // Save the authorized media URL
        videoItem.videofile = uploadedMedia.secure_url;
        await videoItem.save();

        // Send media to Python Faster-Whisper service
        const transcriptionResponse = await undiciFetch(
            process.env.TRANSCRIPTION_SERVICE_URL ||
            "http://127.0.0.1:8001/transcribe",
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "x-transcription-key": process.env.TRANSCRIPTION_API_KEY
                },
                body: JSON.stringify({
                    videoUrl: uploadedMedia.secure_url
                }),
                dispatcher: transcriptionAgent,
                signal: AbortSignal.timeout(30 * 60 * 1000)
            }
        );

        const responseText = await transcriptionResponse.text();

        let transcriptionData;

        try {
            transcriptionData = JSON.parse(responseText);
        } catch {
            throw new ApiError(502, "Invalid transcription service response");
        }

        if (!transcriptionResponse.ok) {
            throw new ApiError(
                transcriptionResponse.status,
                transcriptionData.detail || "Transcription failed"
            );
        }

        const transcript = transcriptionData.transcript?.trim();

        if (!transcript) {
            throw new ApiError(422, "No speech detected");
        }

        if (transcript.length > 50000) {
            throw new ApiError(413, "Transcript exceeds 50,000 characters");
        }

        // Translate transcript into English
        const englishTranscript =
            await translateTranscriptToEnglish(transcript);

        // Generate AI study material
        const generatedContent =
            await generateStudyMaterial(englishTranscript);

        aiContent.transcript = englishTranscript;
        aiContent.summary = generatedContent.summary;
        aiContent.importantTopics = generatedContent.importantTopics;
        aiContent.studyNotes = generatedContent.studyNotes;
        aiContent.importantQuestions = generatedContent.importantQuestions;
        aiContent.quiz = generatedContent.quiz;
        aiContent.status = "completed";
        aiContent.errorMessage = "";

        await aiContent.save();

        return res.status(200).json(
            new ApiResponse(
                200,
                getStudentAiContent(aiContent),
                "Media transcribed and AI study material generated successfully"
            )
        );

    } catch (error) {
        aiContent.status = "failed";
        aiContent.errorMessage =
            error.message || "Media transcription failed";

        await aiContent.save();

        throw error;
    }
});

// Retrieve AI content for a video
const getAiContent = asyncHandler(async (req, res) => {
    const { videoId } = req.params;

    if (!mongoose.isValidObjectId(videoId)) {
        throw new ApiError(400, "Invalid video ID");
    }

    const videoItem = await VideoModel.findById(videoId);

    if (!videoItem) {
        throw new ApiError(404, "Video not found");
    }

    const isOwner =
        String(videoItem.owner) === String(req.user._id);

    if (!videoItem.isPublished && !isOwner) {
        throw new ApiError(
            403,
            "You cannot access content for this video"
        );
    }

    const aiContent = await AiContent.findOne({
        video: videoId
    });

    if (!aiContent) {
        throw new ApiError(404, "AI content not found");
    }

    return res.status(200).json(
        new ApiResponse(
            200,
            getStudentAiContent(aiContent),
            "AI content fetched successfully"
        )
    );
});


// Update existing AI content
const updateAiContent = asyncHandler(async (req, res) => {
    const { videoId } = req.params;

    if (!mongoose.isValidObjectId(videoId)) {
        throw new ApiError(400, "Invalid video ID");
    }

    const videoItem = await VideoModel.findById(videoId);

    if (!videoItem) {
        throw new ApiError(404, "Video not found");
    }

    if (String(videoItem.owner) !== String(req.user._id)) {
        throw new ApiError(
            403,
            "You are not authorized to update this AI content"
        );
    }

    const aiContent = await AiContent.findOne({
        video: videoId
    });

    if (!aiContent) {
        throw new ApiError(404, "AI content not found");
    }

    const {
        transcript,
        summary,
        importantTopics,
        importantQuestions,
        studyNotes,
        quiz
    } = req.body;

    if (
        transcript !== undefined &&
        (typeof transcript !== "string" || transcript.length > 50000)
    ) {
        throw new ApiError(400, "Invalid transcript");
    }

    if (
        summary !== undefined &&
        typeof summary !== "string"
    ) {
        throw new ApiError(400, "Invalid summary");
    }

    if (
        importantTopics !== undefined &&
        !Array.isArray(importantTopics)
    ) {
        throw new ApiError(400, "Important topics must be an array");
    }

    if (
        importantQuestions !== undefined &&
        !Array.isArray(importantQuestions)
    ) {
        throw new ApiError(400, "Important questions must be an array");
    }

    if (
        studyNotes !== undefined &&
        typeof studyNotes !== "string"
    ) {
        throw new ApiError(400, "Study notes must be a string");
    }

    if (quiz !== undefined && !Array.isArray(quiz)) {
        throw new ApiError(400, "Quiz must be an array");
    }

    if (transcript !== undefined) aiContent.transcript = transcript;
    if (summary !== undefined) aiContent.summary = summary;

    if (importantTopics !== undefined) {
        aiContent.importantTopics = importantTopics;
    }

    if (importantQuestions !== undefined) {
        aiContent.importantQuestions = importantQuestions;
    }

    if (studyNotes !== undefined) aiContent.studyNotes = studyNotes;
    if (quiz !== undefined) aiContent.quiz = quiz;

    await aiContent.save();

    return res.status(200).json(
        new ApiResponse(
            200,
            getStudentAiContent(aiContent),
            "AI content updated successfully"
        )
    );
});


export {
    generateAiContent,
    transcribeAndGenerateAiContent,
    transcribeAuthorizedMedia,
    getAiContent,
    updateAiContent
};