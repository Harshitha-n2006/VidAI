import { v2 as cloudinary } from "cloudinary";
import fs from "fs";
import "dotenv/config";
// console.log("CLOUDINARY_CLOUD_NAME", process.env.CLOUDINARY_CLOUD_NAME);
// console.log("CLOUDINARY_API_KEY", process.env.CLOUDINARY_API_KEY);
//console.log("CLOUDINARY_API_SECRET", process.env.CLOUDINARY_API_SECRET);

cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET
});

const uploadImage = async (localFilePath) => {
    if (!localFilePath) return null;

    try {
        const response = await cloudinary.uploader.upload(
            localFilePath,
            {
                resource_type: "auto"
            }
        );

        return response;

    } catch (error) {
        console.log("CLOUDINARY ERROR:", error);
        return null;

    } finally {
        if (fs.existsSync(localFilePath)) {
            try {
                fs.unlinkSync(localFilePath);
            } catch (cleanupError) {
                console.error("TEMP FILE CLEANUP ERROR:", cleanupError);
            }
        }
    }
};

export { uploadImage };