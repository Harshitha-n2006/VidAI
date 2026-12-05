import mongoose, {Schema} from "mongoose";
const subscriptionSchema=mongoose.Schema({
    subcriber:{
        type:Schema.Types.ObjectId,//one who subscribing
        ref: "User"
    },
    channel:{
        type:Schema.Types.ObjectId,//one who is being subscribed
        ref:"User"
    }
})
subscriptionSchema.index(
    {subcriber:1,channel:1},{unique:true}
)
export const Subscription=mongoose.model("Subscription",subscriptionSchema  )