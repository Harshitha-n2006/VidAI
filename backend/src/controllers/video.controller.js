import mongoose, { isValidObjectId } from "mongoose";
import { video as VideoModel } from "../models/video.model.js";
import { User } from "../models/user.model.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { uploadImage } from "../utils/cloudinary.js";

const getAllVideos = asyncHandler(async (req, res) => {
    const { page = "1", limit = "10", query, sortBy = "createdAt", sortType = "desc", userId } = req.query;
    const pageNumber = Number(page);
const limitNumber = Number(limit);

if (
    !Number.isInteger(pageNumber) ||
    !Number.isInteger(limitNumber) ||
    pageNumber < 1 ||
    limitNumber < 1 ||
    limitNumber > 50
) {
    throw new ApiError(400, "Invalid pagination parameters");
}
    const filter = {};

    if (query) {
        filter.$or = [
            { title: { $regex: query, $options: "i" } },
            { description: { $regex: query, $options: "i" } }
        ];
    }

    if (userId) {
        filter.owner = userId;
    }

    const videos = await VideoModel.find(filter)
        .sort({ [sortBy]: sortType === "desc" ? -1 : 1 })
        .skip((pageNumber - 1) * limitNumber)
        .limit(limitNumber);

    return res
        .status(200)
        .json(new ApiResponse(200, videos, "Videos fetched successfully"));
});

const publishAVideo = asyncHandler(async (req, res) => {
    const { title, description } = req.body;

    if (!title || !description) {
        throw new ApiError(400, "Title and description are required");
    }

    const videoFile = req.files?.videofile?.[0]?.path;
    const thumbnail = req.files?.thumbnail?.[0]?.path;

    if (!videoFile) {
        throw new ApiError(400, "Video file is required");
    }
    if (!thumbnail) {
        throw new ApiError(400, "Thumbnail is required");
    }

    const uploadedVideo = await uploadImage(videoFile);
    if (!uploadedVideo) {
        throw new ApiError(400, "Video file failed to upload");
    }
    console.log("Cloudinary secure URL:",uploadedVideo?.secure_url);
    console.log("Cloudinary original URL:",uploadedVideo?.url);

    const uploadedThumbnail = await uploadImage(thumbnail);
    if (!uploadedThumbnail) {
        throw new ApiError(400, "Thumbnail failed to upload");
    }

    const newVideo = await VideoModel.create({
        videofile: uploadedVideo.secure_url,
        thumbnail: uploadedThumbnail.secure_url,
        title,
        description,
        duration: uploadedVideo.duration,
        owner: req.user._id
    });

    return res
        .status(201)
        .json(new ApiResponse(201, newVideo, "Video published successfully"));
});

const addYoutubeVideo = asyncHandler(async (req, res) => {
    const { title, description, youtubeUrl } = req.body;

    if (!title || !description || !youtubeUrl) {
        throw new ApiError(400, "Title, description and YouTube URL are required");
    }

    let videoId;

    try {
        const url = new URL(youtubeUrl);
        const hostname = url.hostname.replace(/^www\./, "");

        if (hostname === "youtu.be") {
            videoId = url.pathname.split("/")[1];
        } else if (
            hostname === "youtube.com" ||
            hostname === "m.youtube.com"
        ) {
            if (url.pathname === "/watch") {
                videoId = url.searchParams.get("v");
            } else if (
                url.pathname.startsWith("/embed/") ||
                url.pathname.startsWith("/shorts/")
            ) {
                videoId = url.pathname.split("/")[2];
            }
        }
    } catch {
        throw new ApiError(400, "Invalid YouTube URL");
    }

    if (!videoId || !/^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
        throw new ApiError(400, "Please enter a valid YouTube video URL");
    }

    const newVideo = await VideoModel.create({
        title,
        description,
        youtubeUrl: `https://www.youtube.com/watch?v=${videoId}`,
        videofile: "",
        sourceType: "youtube",
        thumbnail: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`,
        duration: 0,
        owner: req.user._id
    });

    return res.status(201).json(
        new ApiResponse(201, newVideo, "YouTube video added successfully")
    );
});

const getVideoById = asyncHandler(async (req, res) => {
    const { videoId } = req.params;

    if (!videoId || !isValidObjectId(videoId)) {
        throw new ApiError(400, "Valid video id is required");
    }

    const video = await VideoModel.findById(videoId);
    if (!video) {
        throw new ApiError(404, "Video not found");
    }

    return res
        .status(200)
        .json(new ApiResponse(200, video, "Video fetched successfully"));
});

const updateVideo = asyncHandler(async (req, res) => {
    const { videoId } = req.params;
    const { title, description } = req.body || {};

    if (!videoId || !isValidObjectId(videoId)) {
        throw new ApiError(400, "Valid video id is required");
    }

    const video = await VideoModel.findById(videoId);
    if (!video) {
        throw new ApiError(404, "Video is not found");
    }

    if (video.owner.toString() !== req.user._id.toString()) {
        throw new ApiError(403, "You are not authorized to update this video");
    }

    if (title) video.title = title;
    if (description) video.description = description;

    if (req.file) {
        const thumbnailLocalPath = req.file.path;
        const thumbnail = await uploadImage(thumbnailLocalPath);

        if (!thumbnail) {
            throw new ApiError(400, "Thumbnail upload failed");
        }

        video.thumbnail = thumbnail.url;
    }

    await video.save();

    return res
        .status(200)
        .json(new ApiResponse(200, video, "Video updated successfully"));
});

const deleteVideo = asyncHandler(async (req, res) => {
    const { videoId } = req.params;

    if (!videoId || !isValidObjectId(videoId)) {
        throw new ApiError(400, "Valid video id is required");
    }

    const video = await VideoModel.findById(videoId);
    if (!video) {
        throw new ApiError(404, "Video is not found");
    }

    if (video.owner.toString() !== req.user._id.toString()) {
        throw new ApiError(403, "You are not authorized to delete this video");
    }

    await VideoModel.findByIdAndDelete(videoId);

    return res
        .status(200)
        .json(new ApiResponse(200, null, "Video is deleted successfully"));
});

const togglePublishStatus = asyncHandler(async (req, res) => {
    const { videoId } = req.params;

    if (!videoId || !isValidObjectId(videoId)) {
        throw new ApiError(400, "Valid video id is required");
    }

    const video = await VideoModel.findById(videoId);
    if (!video) {
        throw new ApiError(404, "Video is not found");
    }
    if(video.owner.toString()!== req.user._id.toString()){
        throw new ApiError(403, "You are not authorized to change the publish status of this video");
    }

    video.isPublished = !video.isPublished;
    await video.save();

    return res
        .status(200)
        .json(new ApiResponse(200, video, "Publish status updated successfully"));
});

export {
    getAllVideos,
    publishAVideo,
    addYoutubeVideo,
    getVideoById,
    updateVideo,
    deleteVideo,
    togglePublishStatus
};