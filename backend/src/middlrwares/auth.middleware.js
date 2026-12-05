import {Apierror} from "../utils/ApiError.js"
import { asynchandler } from "../utils/asyncHandler.js"
import jwt from "jsonwebtoken"
import {User} from "../models/user.model.js"

export const verifyJWt=asynchandler(async (req,res,next) => {
  try {
    const token = req.cookies?.accessToken || req.header("Authorization")?.replace(/^Bearer\s+/i, "")
    if(!token){
      throw new Apierror(401, "Unauthorized request")
    }
    let decodedToken;
    try {
       decodedToken = jwt.verify(token,process.env.ACCESS_TOKEN_SECRET)
      
    } catch (error) {
      throw new Apierror(401,"Invalid or expired access token")
    }
 
    // console.log("ACCESS TOKEN:", token);
    // console.log("SECRET EXISTS:", !!process.env.ACCESS_TOKEN_SECRET); 
    const user = await User.findById(decodedToken?._id).select("-password -refreshtoken")
    if(!user){
      throw new Apierror(401, "Invalid access token")
    }
    req.user = user
    next()
  } catch (error) {
    console.log("========== VERIFY JWT ERROR ==========");
    throw error
  }
})