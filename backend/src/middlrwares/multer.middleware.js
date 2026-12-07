
import multer from "multer";
import path from "path";
import crypto from "crypto";
import fs from "fs";

const tempDir = path.resolve(process.cwd(), "public", "temp");

// Create the temporary folder if it does not exist
fs.mkdirSync(tempDir, { recursive: true });

const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, tempDir);
    },
    filename: function (req, file, cb) {
        const uniqueName = `${crypto.randomUUID()}${path.extname(file.originalname)}`;
        cb(null, uniqueName);
    }
});

const fileFilter = (req, file, cb) => {
    if (["videofile", "mediafile"].includes(file.fieldname)) {
        const allowedTypes = [
            "video/mp4",
            "video/webm",
            "video/quicktime",
            "audio/mpeg",
            "audio/mp3",
            "audio/wav",
            "audio/x-wav",
            "audio/mp4",
            "audio/aac",
            "audio/ogg",
            "audio/webm",
            "audio/flac"
        ];

        if (allowedTypes.includes(file.mimetype)) {
            return cb(null, true);
        }

        return cb(new Error("Unsupported audio or video file format"));
    }

    if (["thumbnail", "avatar", "coverImage"].includes(file.fieldname)) {
        if (["image/jpeg", "image/png", "image/webp"].includes(file.mimetype)) {
            return cb(null, true);
        }

        return cb(new Error("Only JPG, PNG, and WEBP images are allowed"));
    }

    cb(new Error("Unexpected file field"));
};

export const upload = multer({
    storage,
    fileFilter,
    limits: {
        fileSize: 500 * 1024 * 1024,
        files: 2
    }
});
