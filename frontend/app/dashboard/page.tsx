

"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

type Video = {
  _id: string;
  title: string;
  thumbnail?: string;
  description?: string;
  duration?: number;
  views?: number;
  isPublished?: boolean;
};
type CurrentUser = {
  fullname?: string;
  username?: string;
  email?: string;
  avatar?: string;
};
type LearningProgress = {
  video: Video | null;
  watchPercentage: number;
  completed: boolean;
};

type QuizAttempt = {
  _id: string;
  quizScore: number;
  attemptedAt: string;
};

type ProgressRecord = {
  _id: string;
  video: Video | null;
  quizScore: number;
  quizAttempts: number;
  updatedAt?: string;
  quizHistory?: QuizAttempt[];
};

type DashboardData = {
  videos: Video[];
  continueLearning: LearningProgress[];
  statistics: {
    totalVideosStarted: number;
    completedVideos: number;
    averageProgress: number;
  };
};

export default function DashboardPage() {
  const router = useRouter();

  const [activeTab, setActiveTab] = useState("Overview");
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
const [editingProfile, setEditingProfile] = useState(false);

const [editFullname, setEditFullname] = useState("");
const [editEmail, setEditEmail] = useState("");

const [profileSaving, setProfileSaving] = useState(false);
const [avatarUploading, setAvatarUploading] = useState(false);

const [profileMessage, setProfileMessage] = useState("");
const [profileError, setProfileError] = useState("");
  const [dashboardData, setDashboardData] =
    useState<DashboardData | null>(null);

  const [progressData, setProgressData] =
    useState<ProgressRecord[]>([]);

  const [loading, setLoading] = useState(true);
  const [progressLoading, setProgressLoading] = useState(true);
  const [error, setError] = useState("");
  const [progressError,setProgressError]=useState("")

  const apiUrl = process.env.NEXT_PUBLIC_API_URL;
  // Update profile information
const handleProfileUpdate = async () => {
  try {
    setProfileSaving(true);
    setProfileError("");
    setProfileMessage("");

    const response = await fetch(
      `${apiUrl?.replace(/\/+$/, "")}/user/Accountdetails`,
      {
        method: "PATCH",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          fullname: editFullname,
          email: editEmail,
        }),
      }
    );

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.message || "Unable to update profile.");
    }

    setCurrentUser(result.data);
    setEditingProfile(false);
    setProfileMessage("Profile updated successfully!");
  } catch (err) {
    setProfileError(
      err instanceof Error ? err.message : "Profile update failed."
    );
  } finally {
    setProfileSaving(false);
  }
};


// Change profile photo
const handleAvatarChange = async (
  event: React.ChangeEvent<HTMLInputElement>
) => {
  const file = event.target.files?.[0];

  if (!file) return;

  try {
    setAvatarUploading(true);
    setProfileError("");
    setProfileMessage("");

    const formData = new FormData();
    formData.append("avatar", file);

    const response = await fetch(
      `${apiUrl?.replace(/\/+$/, "")}/user/avatar`,
      {
        method: "PATCH",
        credentials: "include",
        body: formData,
      }
    );

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.message || "Unable to update profile photo.");
    }

    setCurrentUser(result.data);
    setProfileMessage("Profile photo updated successfully!");
  } catch (err) {
    setProfileError(
      err instanceof Error ? err.message : "Photo upload failed."
    );
  } finally {
    setAvatarUploading(false);
    event.target.value = "";
  }
};

  // Fetch dashboard information
  useEffect(() => {
    const loadDashboard = async () => {
      try {
        if (!apiUrl) {
          throw new Error("API URL is missing. Check your .env.local file.");
        }

        const response = await fetch(
          `${apiUrl.replace(/\/+$/, "")}/dashboard/student-dashboard`,
          {
            method: "GET",
            credentials: "include",
            cache: "no-store",
          }
        );

        const text = await response.text();
        let result;

        try {
          result = JSON.parse(text);
        } catch {
          throw new Error(
            `Invalid server response (${response.status}). Check the backend route.`
          );
        }

        if (response.status === 401 || response.status === 403) {
          router.replace("/login");
          return;
        }

        if (!response.ok) {
          throw new Error(
            result.message || "Unable to load your dashboard."
          );
        }

        if (!result.data) {
          throw new Error("Dashboard data is missing.");
        }

        setDashboardData(result.data);
        console.log("Dashboard video thumbnails:", result.data.videos.map((video: Video) => ({
  title: video.title,
  thumbnail: video.thumbnail
})));

console.log("Continue learning thumbnails:", result.data.continueLearning.map((item: LearningProgress) => ({
  title: item.video?.title,
  thumbnail: item.video?.thumbnail
})));
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Something went wrong while loading your dashboard."
        );
      } finally {
        setLoading(false);
      }
    };

    loadDashboard();
  }, [router, apiUrl]);
  // Fetch logged-in user's profile
useEffect(() => {
  const loadCurrentUser = async () => {
    try {
      if (!apiUrl) return;

      const response = await fetch(
        `${apiUrl.replace(/\/+$/, "")}/user/getCurentuser`,
        {
          method: "POST",
          credentials: "include",
          cache: "no-store",
        }
      );

      const result = await response.json();

      if (response.status === 401 || response.status === 403) {
        router.replace("/login");
        return;
      }

      if (!response.ok) {
        throw new Error(result.message || "Unable to fetch user details.");
      }

      setCurrentUser(result.data);
    } catch (err) {
      console.error("Profile fetching error:", err);
    }
  };

  loadCurrentUser();
}, [apiUrl, router]);
  // Fetch quiz progress
  useEffect(() => {
    const loadQuizProgress = async () => {
      try {
        if (!apiUrl) {
          throw new Error("API URL is not configured.");
        }

        const response = await fetch(
          `${apiUrl.replace(/\/+$/, "")}/progress/my-progress`,
          {
            method: "GET",
            credentials: "include",
            cache: "no-store",
          }
        );

        if (response.status === 401 || response.status === 403) {
          router.replace("/login");
          return;
        }

        const result = await response.json();

        if (!response.ok) {
          throw new Error(
            result.message || "Unable to fetch quiz progress."
          );
        }

        setProgressData(
          Array.isArray(result.data) ? result.data : []
        );
      } catch (err) {
        setProgressError(err instanceof Error?err.message:"unable to load quiz performance")
        console.error("Quiz progress error:", err);
      } finally {
        setProgressLoading(false);
      }
    };

    loadQuizProgress();
  }, [router, apiUrl]);

  // Logout
  const handleLogout = async () => {
    try {
      if (!apiUrl) {
        throw new Error("API URL is not configured.");
      }

      const response = await fetch(
        `${apiUrl.replace(/\/+$/, "")}/user/logout`,
        {
          method: "POST",
          credentials: "include",
        }
      );

      if (!response.ok) {
        throw new Error("Logout failed. Please try again.");
      }

      router.replace("/login");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Logout failed."
      );
    }
  };

  // Quiz statistics
  const attemptedQuizzes = progressData.filter(
    (item) => (item.quizAttempts || 0) > 0
  );
  const recentQuizVideos=[...attemptedQuizzes].sort((a,b)=>new Date(b.updatedAt || "").getTime()-new Date(a.updatedAt || "").getTime()).slice(0,5)
  const totalQuizAttempts = progressData.reduce(
    (total, item) => total + (item.quizAttempts || 0),
    0
  );
  // Average of the latest saved score for each attempted video
  const averageQuizScore =
    attemptedQuizzes.length > 0
      ? Math.round(
          attemptedQuizzes.reduce(
            (total, item) => total + (item.quizScore || 0),
            0
          ) / attemptedQuizzes.length
        )
      : 0;
  const highestQuizScore =
    attemptedQuizzes.length > 0
      ? Math.max(
          ...attemptedQuizzes.map((item) => item.quizScore || 0)
        )
      : 0;
  // Flatten quiz history from all videos into one list
  const recentQuizAttempts = attemptedQuizzes
    .flatMap((item) =>
      (item.quizHistory || []).map((attempt) => ({
        ...attempt, videoTitle: item.video?.title || "Educational Video",
      }))
    )
    .sort( (a, b) =>   new Date(b.attemptedAt).getTime() -new Date(a.attemptedAt).getTime()
    )
    .slice(0, 10);

  const statistics = dashboardData?.statistics;

  const menuItems = [
    { label: "Overview", icon: "⌂" },
    { label: "My Learning", icon: "▶" },
    { label: "AI Study Tools", icon: "✦" },
  ];

  return (
    <main className="min-h-screen bg-[#090b12] text-white md:flex">

      {/* Sidebar */}
      <aside className="border-b border-white/10 bg-[#11141e] p-5 md:min-h-screen md:w-64 md:shrink-0 md:border-b-0 md:border-r">

        <header className="flex items-center justify-between">
          <Link href="/" className="text-2xl font-extrabold">
            Vid<span className="text-violet-400">AI</span>
          </Link>

          <button
            onClick={handleLogout}
            className="rounded-xl border border-white/10 px-4 py-3 text-left text-sm text-gray-400 transition hover:bg-white/5 hover:text-white"
          >
            ↪ Log out
          </button>
        </header>

        <p className="mb-4 mt-8 text-xs uppercase tracking-widest text-gray-500">
          Student Workspace
        </p>

        <nav className="flex gap-2 overflow-x-auto md:flex-col">
          {menuItems.map((item) => (
            <button
              key={item.label}
              onClick={() => setActiveTab(item.label)}
              className={`whitespace-nowrap rounded-xl px-4 py-3 text-left text-sm transition ${
                activeTab === item.label
                  ? "bg-violet-600 text-white"
                  : "text-gray-400 hover:bg-white/5 hover:text-white"
              }`}
            >
              <span className="mr-3">{item.icon}</span>
              {item.label}
            </button>
          ))}
        </nav>

        <div className="mt-8 rounded-2xl border border-white/10 bg-white/5 p-4">
          <p className="font-semibold">Your AI study partner</p>
          <p className="mt-2 text-sm leading-6 text-gray-400">
            Turn lessons into summaries, notes, and quizzes.
          </p>
        </div>
      </aside>

      {/* Main Content */}
      <section className="min-w-0 flex-1 p-5 sm:p-8 lg:p-10">

        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm text-violet-300">
              YOUR LEARNING SPACE
            </p>

            <h1 className="mt-2 text-3xl font-bold tracking-tight">
              {activeTab === "Overview"
                ? "Student Dashboard"
                : activeTab}
            </h1>

            <p className="mt-2 text-sm text-gray-400">
              Learn at your own pace. Let AI help you revise.
            </p>
          </div>
            <Link href="/upload"className="rounded-xl bg-violet-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-violet-500">+ Upload Video
  </Link>


{/* Clickable Profile Section */}
<div className="relative">

  {/* Profile Photo Button */}
  <button
    type="button"
    onClick={() => {
      setProfileOpen(!profileOpen);
      setProfileError("");
      setProfileMessage("");
    }}
    className="rounded-full transition hover:ring-2 hover:ring-violet-400"
    title="View Profile"
  >
    {currentUser?.avatar ? (
      <img
        src={currentUser.avatar}
        alt="Profile"
        className="h-11 w-11 rounded-full border border-white/10 object-cover"
      />
    ) : (
      <div className="flex h-11 w-11 items-center justify-center rounded-full bg-violet-600 font-bold">
        {currentUser?.fullname?.charAt(0).toUpperCase() || "S"}
      </div>
    )}
  </button>

  {/* Profile Popup */}
  {profileOpen && (
    <div className="absolute right-0 top-14 z-50 w-80 rounded-2xl border border-white/10 bg-[#171827] p-5 shadow-2xl">

      <div className="flex items-center gap-3">
        {currentUser?.avatar ? (
          <img
            src={currentUser.avatar}
            alt="Profile"
            className="h-14 w-14 rounded-full object-cover"
          />
        ) : (
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-violet-600 text-xl font-bold">
            {currentUser?.fullname?.charAt(0).toUpperCase() || "S"}
          </div>
        )}

        <div className="min-w-0">
          <h3 className="font-semibold text-white">
            {currentUser?.fullname || "Student"}
          </h3>
          <p className="text-sm text-gray-400">
            @{currentUser?.username || "username"}
          </p>
        </div>
      </div>

      <div className="my-4 border-t border-white/10" />

      {editingProfile ? (
        <div className="space-y-3">

          <div>
            <label className="mb-1 block text-sm text-gray-400">
              Full Name
            </label>
            <input
              type="text"
              value={editFullname}
              onChange={(e) => setEditFullname(e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-white/5 p-2 text-white outline-none focus:border-violet-500"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm text-gray-400">
              Email
            </label>
            <input
              type="email"
              value={editEmail}
              onChange={(e) => setEditEmail(e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-white/5 p-2 text-white outline-none focus:border-violet-500"
            />
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              disabled={profileSaving}
              onClick={handleProfileUpdate}
              className="flex-1 rounded-lg bg-violet-600 py-2 text-sm font-semibold text-white hover:bg-violet-500 disabled:opacity-50"
            >
              {profileSaving ? "Saving..." : "Save Changes"}
            </button>

            <button
              type="button"
              onClick={() => setEditingProfile(false)}
              className="rounded-lg bg-white/10 px-3 py-2 text-sm text-white hover:bg-white/20"
            >
              Cancel
            </button>
          </div>

        </div>
      ) : (
        <div className="space-y-3">

          <div>
            <p className="text-xs text-gray-500">Full Name</p>
            <p className="text-sm text-white">
              {currentUser?.fullname || "Not available"}
            </p>
          </div>

          <div>
            <p className="text-xs text-gray-500">Username</p>
            <p className="text-sm text-white">
              @{currentUser?.username || "Not available"}
            </p>
          </div>

          <div>
            <p className="text-xs text-gray-500">Email</p>
            <p className="break-all text-sm text-white">
              {currentUser?.email || "Not available"}
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setEditFullname(currentUser?.fullname || "");
              setEditEmail(currentUser?.email || "");
              setEditingProfile(true);
              setProfileError("");
              setProfileMessage("");
            }}
            className="w-full rounded-lg bg-violet-600 py-2 text-sm font-semibold text-white hover:bg-violet-500"
          >
            Edit Profile
          </button>

        </div>
      )}

      <label className="mt-3 block cursor-pointer rounded-lg border border-white/10 py-2 text-center text-sm text-gray-300 hover:bg-white/10">
        {avatarUploading ? "Uploading Photo..." : "Change Profile Photo"}

        <input
          type="file"
          accept="image/*"
          className="hidden"
          disabled={avatarUploading}
          onChange={handleAvatarChange}
        />
      </label>

      {profileMessage && (
        <p className="mt-3 text-sm text-green-400">
          {profileMessage}
        </p>
      )}

      {profileError && (
        <p className="mt-3 text-sm text-red-400">
          {profileError}
        </p>
      )}

      <button
        type="button"
        onClick={() => {
          setProfileOpen(false);
          setEditingProfile(false);
        }}
        className="mt-3 w-full text-sm text-gray-500 hover:text-white"
      >
        Close
      </button>

    </div>
  )}

</div>
        </header>

        {error && (
          <div
            role="alert"
            className="mt-6 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-300"
          >
            {error}

            <button
              onClick={() => window.location.reload()}
              className="ml-3 underline"
            >
              Retry
            </button>
          </div>
        )}

        {loading ? (
          <div className="mt-10 rounded-2xl border border-white/10 bg-[#11141e] p-8 text-gray-400">
            Loading your learning dashboard...
          </div>
        ) : (
          <>
            {/* OVERVIEW */}
            {activeTab === "Overview" && (
              <>
                <section className="mt-8 rounded-3xl border border-violet-400/20 bg-linear-to-br from-violet-950 via-[#19132d] to-[#11141e] p-6 sm:p-9">

                  <p className="text-sm font-medium text-violet-300">
                    LEARN • UNDERSTAND • REMEMBER
                  </p>

                  <h2 className="mt-4 max-w-xl text-2xl font-bold sm:text-3xl">
                    Your videos. Your notes. Your AI study partner.
                  </h2>

                  <p className="mt-3 max-w-lg text-sm leading-6 text-gray-300">
                    Explore educational videos and turn them into
                    summaries, important questions, and practice quizzes.
                  </p>

                  <button
                    onClick={() => setActiveTab("My Learning")}
                    className="mt-6 rounded-xl bg-violet-600 px-5 py-3 text-sm font-semibold hover:bg-violet-500"
                  >
                    Explore lessons →
                  </button>
                </section>

                {/* Learning Statistics */}
                <h2 className="mb-4 mt-9 text-xl font-bold">
                  Your learning progress
                </h2>

                <div className="grid gap-4 sm:grid-cols-3">
                  <StatCard
                    label="Videos started"
                    value={statistics?.totalVideosStarted ?? 0}
                  />

                  <StatCard
                    label="Videos completed"
                    value={statistics?.completedVideos ?? 0}
                  />

                  <StatCard
                    label="Average progress"
                    value={`${statistics?.averageProgress ?? 0}%`}
                  />
                </div>

                {/* Quiz Performance */}
                <section className="mt-9">

                  <div className="mb-5">
                    <h2 className="text-xl font-bold">
                      Quiz Performance
                    </h2>

                    <p className="mt-2 text-sm text-gray-400">
                      Track your performance in AI-generated quizzes.
                    </p>
                  </div>

                  {progressLoading ? (
                    <p className="rounded-xl border border-white/10 bg-[#11141e] p-5 text-gray-400">
                      Loading quiz performance...
                    </p>
                  ) :  progressError ? (
    <p role="alert" className="rounded-xl border border-red-500/20 bg-red-500/10 p-5 text-red-300">
        {progressError}
    </p>
) : (
                    <>
                      {/* Quiz Statistics */}
                      <div className="grid gap-4 sm:grid-cols-3">

                        <StatCard
                          label="Total quiz attempts"
                          value={totalQuizAttempts}
                        />

                        <StatCard
                          label="Average latest score"
                          value={`${averageQuizScore}%`}
                        />

                        <StatCard
                          label="Highest latest score"
                          value={`${highestQuizScore}%`}
                        />

                      </div>

                      {/* Recent Quiz Results */}
                      <div className="mt-6 rounded-2xl border border-white/10 bg-[#11141e] p-5">

                        <h3 className="text-lg font-semibold">
                          Recent Quiz Results
                        </h3>

                        {attemptedQuizzes.length > 0 ? (
                          <div className="mt-4 space-y-3">
                            {attemptedQuizzes.slice(0, 5).map((item) => (
                              <div
                                key={item._id}
                                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/5 p-4"
                              >
                                <div>
                                  <p className="font-medium">
                                    {item.video?.title || "Educational Video"}
                                  </p>

                                  <p className="mt-1 text-xs text-gray-500">
                                    {item.quizAttempts} attempt(s)
                                  </p>
                                </div>

                                <span className="text-lg font-bold text-violet-400">
                                  {item.quizScore}%
                                </span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="mt-4 text-sm text-gray-400">
                            Your quiz results will appear here after you
                            complete a quiz.
                          </p>
                        )}
                      </div>

                      {/* Individual Quiz History */}
                      <div className="mt-6 rounded-2xl border border-white/10 bg-[#11141e] p-5">

                        <h3 className="text-lg font-semibold">
                          Individual Quiz History
                        </h3>

                        <p className="mt-1 text-sm text-gray-400">
                          View your previous quiz attempts and scores.
                        </p>

                        {recentQuizAttempts.length > 0 ? (
                          <div className="mt-4 space-y-3">
                            {recentQuizAttempts.map((attempt) => (
                              <div
                                key={attempt._id}
                                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/5 p-4"
                              >
                                <div>
                                  <p className="font-medium">
                                    {attempt.videoTitle || "Educational Video"}
                                  </p>

                                  <p className="mt-1 text-xs text-gray-500">
                                    {attempt.attemptedAt ? new Date(
                                      attempt.attemptedAt
                                    ).toLocaleString():"date unavailable"}
                                  </p>
                                </div>

                                <span className="text-lg font-bold text-violet-400">
                                  {attempt.quizScore}%
                                </span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="mt-4 text-sm text-gray-400">
                            Your individual quiz attempts will appear here.
                          </p>
                        )}
                      </div>
                    </>
                  )}
                </section>

                {/* Continue Learning */}
                <section className="mt-9">

                  <div className="flex items-center justify-between gap-3">
                    <h2 className="text-xl font-bold">
                      Continue learning
                    </h2>

                    <button
                      onClick={() => setActiveTab("My Learning")}
                      className="text-sm text-violet-300 hover:text-violet-200"
                    >
                      View all
                    </button>
                  </div>

                  {dashboardData?.continueLearning.length ? (
                    <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                      {dashboardData.continueLearning.map((item, index) =>
                        item.video ? (
                          <VideoCard
                            key={item.video._id || index}
                            video={item.video}
                            progress={item.watchPercentage}
                          />
                        ) : null
                      )}
                    </div>
                  ) : (
                    <EmptyState message="You haven't started any lessons yet. Explore the latest videos below." />
                  )}
                </section>

                <VideoSection
                  title="Recently uploaded lessons"
                  videos={dashboardData?.videos ?? []}
                />
              </>
            )}

            {/* MY LEARNING */}
            {activeTab === "My Learning" && (
              <>
                <section className="mt-8">

                  <h2 className="text-xl font-bold">
                    Continue learning
                  </h2>

                  {dashboardData?.continueLearning.length ? (
                    <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                      {dashboardData.continueLearning.map((item, index) =>
                        item.video ? (
                          <VideoCard
                            key={item.video._id || index}
                            video={item.video}
                            progress={item.watchPercentage}
                          />
                        ) : null
                      )}
                    </div>
                  ) : (
                    <EmptyState message="Your in-progress lessons will appear here." />
                  )}
                </section>

                <VideoSection
                  title="All available lessons"
                  videos={dashboardData?.videos ?? []}
                />
              </>
            )}

            {/* AI STUDY TOOLS */}
            {activeTab === "AI Study Tools" && (
              <section className="mt-8">

                <div className="rounded-2xl border border-white/10 bg-[#11141e] p-6">
                  <h2 className="text-xl font-bold">
                    AI Study Tools
                  </h2>

                  <p className="mt-3 text-sm leading-6 text-gray-400">
                    Choose a lesson to generate study materials using
                    VidAI's AI services.
                  </p>
                </div>

                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  {[
                    {
                      title: "Video summaries",
                      description: "Review the key ideas from a lesson.",
                    },
                    
                      {
                      title: "Important questions",
                      description: "Prepare for exams with key questions.",
                    },
                    {
                      title: "Practice quizzes",
                      description: "Test your understanding of a lesson.",
                    },
                  ].map((tool) => (
                    <div
                      key={tool.title}
                      className="rounded-2xl border border-white/10 bg-[#11141e] p-5"
                    >
                      <span className="text-xl text-violet-300">
                        ✦
                      </span>

                      <h3 className="mt-3 font-semibold">
                        {tool.title}
                      </h3>

                      <p className="mt-2 text-sm leading-6 text-gray-400">
                        {tool.description}
                      </p>

                      <p className="mt-4 text-xs text-gray-500">
                        Choose a video from My Learning to use this tool.
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </section>
    </main>
  );
}

// Statistics Card
function StatCard({
  label,
  value,
}: {
  label: string;
  value: string | number;
}) {
  return (
    <div className="rounded-2xl border border-white/10 bg-[#11141e] p-5">
      <p className="text-sm text-gray-400">{label}</p>

      <p className="mt-3 text-3xl font-bold">{value}</p>
    </div>
  );
}
function EmptyState({ message }: { message: string }) {
  return (
    <div className="mt-4 rounded-2xl border border-dashed border-white/10 bg-white/5 p-6 text-sm leading-6 text-gray-400">
      {message}
    </div>
  );
}

// Video Card
function VideoCard({
  video,
  progress,
}: {
  video: Video;
  progress: number;
}) {
  const safeProgress = Math.min(100, Math.max(0, progress || 0));

  return (
    <Link
      href={`/videos/${video._id}`}
      className="block overflow-hidden rounded-2xl border border-white/10 bg-[#11141e] transition hover:border-violet-400/40"
    >
      {video.thumbnail ? (
        <img
          src={video.thumbnail}
          alt={video.title}
          className="h-44 w-full object-cover"
        />
      ) : (
        <div className="flex h-44 items-center justify-center bg-white/5 text-gray-500">No thumbnail available
        </div>
      )}

      <div className="p-5">
        <h3 className="line-clamp-2 font-semibold">
          {video.title}
        </h3>

        <p className="mt-2 line-clamp-2 text-sm text-gray-400">
          {video.description || "Continue watching this educational video."}
        </p>

        <div className="mt-4">
          <div className="mb-2 flex justify-between text-xs text-gray-400">
            <span>Learning progress</span>
            <span>{safeProgress}%</span>
          </div>

          <div className="h-2 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-violet-500"
              style={{ width: `${safeProgress}%` }}
            />
          </div>
        </div>
        <p className="mt-4 text-sm font-medium text-violet-300">
          Continue watching →
        </p>
      </div>
    </Link>
  );
}

// Video Section
function VideoSection({
  title,
  videos,
}: {
  title: string;
  videos: Video[];
}) {
  return (
    <section className="mt-9">
      <h2 className="text-xl font-bold">{title}</h2>

      {videos.length > 0 ? (
        <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {videos.map((video) => (
            <VideoCard
              key={video._id}
              video={video}
              progress={0}
            />
          ))}
        </div>
      ) : (
        <EmptyState message="No videos are available at the moment." />
      )}
    </section>
  );
}