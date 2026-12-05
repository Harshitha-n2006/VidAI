import { isValidObjectId } from "mongoose";
import { User } from "../models/user.model.js";
import { Subscription } from "../models/subscription.model.js";
import { Apierror } from "../utils/ApiError.js";
import { Apiresponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";


// Toggle subscription: Subscribe / Unsubscribe
const toggleSubscription = asyncHandler(async (req, res) => {
    const { channelId } = req.params;
    const subscriberId = req.user._id;

    // Validate channel ID
    if (!isValidObjectId(channelId)) {
        throw new Apierror(400, "Invalid channel ID");
    }

    // Check whether channel exists
    const channel = await User.findById(channelId);

    if (!channel) {
        throw new Apierror(404, "Channel not found");
    }

    // Prevent subscribing to own channel
    if (subscriberId.toString() === channelId) {
        throw new Apierror(400, "You cannot subscribe to your own channel");
    }

    // Check existing subscription
    const existingSubscription = await Subscription.findOne({
        subscriber: subscriberId,
        channel: channelId
    });

    // Unsubscribe if already subscribed
    if (existingSubscription) {
        await Subscription.deleteOne({
            _id: existingSubscription._id
        });

        return res.status(200).json(
            new Apiresponse(200, {
                isSubscribed: false
            }, "Unsubscribed successfully")
        );
    }

    // Otherwise, subscribe
    await Subscription.create({
        subscriber: subscriberId,
        channel: channelId
    });

    return res.status(201).json(
        new Apiresponse(201, {
            isSubscribed: true
        }, "Subscribed successfully")
    );
});


// Get subscribers of a channel
const getUserChannelSubscribers = asyncHandler(async (req, res) => {
    const { channelId } = req.params;

    if (!isValidObjectId(channelId)) {
        throw new Apierror(400, "Invalid channel ID");
    }

    // Check whether channel exists
    const channel = await User.findById(channelId);

    if (!channel) {
        throw new Apierror(404, "Channel not found");
    }

    // Fetch subscribers
    const subscribers = await Subscription.find({
        channel: channelId
    }).populate(
        "subscriber",
        "username fullname avatar"
    );

    return res.status(200).json(
        new Apiresponse(
            200,
            subscribers,
            "Subscribers fetched successfully"
        )
    );
});


// Get channels subscribed to by the logged-in user
const getSubscribedChannels = asyncHandler(async (req, res) => {
    // Get logged-in user's ID from authentication middleware
    const subscriberId = req.user._id;

    const channels = await Subscription.find({
        subscriber: subscriberId
    }).populate(
        "channel",
        "username fullname avatar"
    );

    return res.status(200).json(
        new Apiresponse(
            200,
            channels,
            "Subscribed channels fetched successfully"
        )
    );
});


export {
    toggleSubscription,
    getUserChannelSubscribers,
    getSubscribedChannels
};