
import mongoose from "mongoose";

const connectDB = async () => {
  try {
    console.log("Connecting to MongoDB...");

    const connection = await mongoose.connect(
      process.env.MONGODB_URI,
      { serverSelectionTimeoutMS: 15000 }
    );

    console.log("MongoDB connected:", connection.connection.host);

  } catch (error) {
    console.error("MongoDB connection failed:");
    console.error(error);
    process.exit(1);
  }
};

export default connectDB;
