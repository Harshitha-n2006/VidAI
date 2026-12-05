"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams } from "next/navigation";

type ChannelProfile = {
  _id:string;
  fullname: string;
  username: string;
  avatar: string;
  coverImage: string;
  subscribersCount: number;
  channelsSubscribedCount: number;
  isSubscribed: boolean;
};

function ChannelProfileContent() {
  const params = useParams();
  const username = params.username as string;

  const [profile, setProfile] = useState<ChannelProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [isSubscribing,setIsSubscribing]=useState(false);
  const handleSubscribe=async()=>{
    if(!profile || isSubscribing) return ;
    try{
      setIsSubscribing(true);
      const apiUrl=process.env.NEXT_PUBLIC_API_URL;
      if(!apiUrl){
        throw new Error ("API URL is missing");
      }
      const response=await fetch(`${apiUrl.replace(/\/+$/,"")}/subscription/${profile._id}/toggle-subscription`,{
        method:"PATCH",
        credentials:"include",
      
      }) 
      const result=await response.json();
      if(!response.ok){
        throw new Error(result.message || "Unable to subscribe.");
      }
      const subscribed=result.data.isSubscribed;
      setProfile((prev)=>{
        if(!prev) return prev;
        return{
          ...prev,
          isSubscribed:subscribed,
          subscribersCount:prev.subscribersCount+(subscribed?1:-1)
        }
      })
    }
    catch(err){
      setError(err instanceof Error? err.message:"Something went wrong ")
    }
    finally{
      setIsSubscribing(false)
    }
  }

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const apiUrl = process.env.NEXT_PUBLIC_API_URL;

        if (!apiUrl) {
          throw new Error("API URL is missing.");
        }

        const response = await fetch(
          `${apiUrl.replace(/\/+$/, "")}/user/c/${encodeURIComponent(username)}`,
          {
            method: "GET",
            credentials: "include",
            cache: "no-store",
          }
        );

        const result = await response.json();

        if (!response.ok) {
          throw new Error(
            result.message || "Unable to load profile."
          );
        }

        setProfile(result.data);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Something went wrong."
        );
      } finally {
        setLoading(false);
      }
    };

    if (username) {
      fetchProfile();
    }
  }, [username]);

  if (loading) {
    return (
      <main className="min-h-screen bg-[#090b12] p-8 text-white">
        Loading profile...
      </main>
    );
  }

  if (error || !profile) {
    return (
      <main className="min-h-screen bg-[#090b12] p-8 text-red-400">
        {error || "Profile not found."}
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#090b12] text-white">
      <div className="mx-auto max-w-5xl px-5 py-10">
        <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#11141e]">
          <div className="h-48 bg-linear-to-r from-violet-900 to-purple-700">
            {profile.coverImage && (
              <img
                src={profile.coverImage}
                alt="Cover"
                className="h-full w-full object-cover"
              />
            )}
          </div>

          <div className="p-6">
            <div className="-mt-16 mb-5">
              <img
                src={profile.avatar}
                alt={profile.fullname}
                className="h-28 w-28 rounded-full border-4 border-[#11141e] object-cover"
              />
            </div>

            <h1 className="text-2xl font-bold">
              {profile.fullname}
            </h1>

            <p className="mt-1 text-gray-400">
              {profile.username}
            </p>

            <div className="mt-5 flex gap-8 text-sm">
              <p>
                <strong>{profile.subscribersCount}</strong>{" "}
                <span className="text-gray-400">Subscribers</span>
              </p>

              <p>
                <strong>{profile.channelsSubscribedCount}</strong>{" "}
                <span className="text-gray-400">Subscriptions</span>
              </p>
            </div>
            <button
              onClick={handleSubscribe}
              disabled={isSubscribing}
              className="mt-6 rounded-md bg-violet-600 px-4 py-2 text-sm font-medium text-white hover:bg-violet-700 focus:outline-none focus:ring-2 focus:ring-violet-500 focus:ring-offset-2"
            >
              {isSubscribing ? "Subscribing..." : profile.isSubscribed ? "Unsubscribe" : "Subscribe"}
            </button>

            <p className="mt-6 text-sm text-gray-400">
              Public channel profile
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}
export default function ChannelProfilePage() {
  return (
    <Suspense fallback={<div>Loading channel profile...</div>}>
      <ChannelProfileContent />
    </Suspense>
  );
}