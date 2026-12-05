import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import useRouter from'./routes/user.routes.js'
import playlistRouter from './routes/playlist.routes.js'
import videoRouter from './routes/video.routes.js'
import { verifyJWt } from "./middlrwares/auth.middleware.js";
import subscriptionRouter from "./routes/subcription.routes.js";
import likeRouter from './routes/like.routes.js';
import dashboardRouter from './routes/dashboard.routes.js'
import healthcheckRouter from './routes/healthcheck.route.js'
import tweetRouter from './routes/tweet.routes.js'
import aiRouter from './routes/ai.routes.js'
import progressRouter from './routes/progress.routes.js'
import { ApiResponse } from "./utils/ApiResponse.js";

 const app=express()
 app.use(express.json({ limit: "16kb" }));

app.use(express.urlencoded({
    extended: true,
    limit: "16kb"
}));

app.use(cors({
    origin: process.env.CORS_ORIGIN,
    credentials: true
}));

app.use(express.static("public"));
app.use(cookieParser());


app.use("/api/v1/user/",useRouter)
app.use("/api/v1/playlist/",playlistRouter)
app.use("/api/v1/video/",videoRouter)
app.use("/api/v1/subscription/",subscriptionRouter)
app.use("/api/v1/like/", likeRouter )
app.use("/api/v1/dashboard/", dashboardRouter )
app.use("/api/v1/healthcheck/", healthcheckRouter )
app.use("/api/v1/tweet/", tweetRouter )
app.use("/api/v1/ai/", aiRouter )
app.use("/api/v1/progress/",progressRouter)

app.use("/api", (req, res) => {
    res.status(404).json(new ApiResponse(404, null, "API route not found"));
});

app.use("/api", (error, req, res, next) => {
    if (res.headersSent) {
        return next(error);
    }

    const statusCode =
        Number.isInteger(error.statusCode) &&
        error.statusCode >= 400 &&
        error.statusCode < 600
            ? error.statusCode
            : 500;
    const message =
        statusCode < 500 ? error.message : "Internal server error";

    if (statusCode >= 500) {
        console.error("API request failed:", error);
    }

    return res
        .status(statusCode)
        .json(new ApiResponse(statusCode, null, message));
});

//http://localhost:3000/api/v1/user/register
export {app}

