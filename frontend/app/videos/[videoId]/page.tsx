"use client";

import {Suspense, useEffect, useState, useRef } from "react";
import { useParams, useRouter } from "next/navigation";

// Video type
type Video = {
  _id: string;
  title: string;
  videofile: string;
  youtubeUrl?: string;
  sourceType?: "file" | "youtube";
  thumbnail?: string;
  description: string;
  duration: number;
  views: number;
  isPublished?: boolean;
  owner: string;
};

// Quiz question type
type QuizQuestion = {
  question: string;
  options: string[];
  // correctAnswer: string;
  // explanation?: string;
};
type QuizReview = {
  question: string;
  correctAnswer: string;
  explanation: string;
  selectedAnswer: string;
};

// AI content type
type AIContent = {
  transcript?: string;
  summary?: string;
  importantTopics?: string[];
  studyNotes?: string;
  importantQuestions?: string[];
  quiz?: QuizQuestion[];
  status?: string;
};

// AI section type
type AISection =
  | "summary"
  | "transcript"
  | "topics"
  | "notes"
  | "questions"
  | "quiz";

function VideoPageContent() {
  const params = useParams();
  const router = useRouter();

  const videoId = params.videoId as string;
  const apiUrl = process.env.NEXT_PUBLIC_API_URL;

  // Video states
  const [video, setVideo] = useState<Video | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [manualTranscript, setManualTranscript] = useState("");
  const [mediaFile, setMediaFile] = useState<File | null>(null);

  // AI states
  const [aiContent, setAiContent] = useState<AIContent | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiFetching, setAiFetching] = useState(true);
  const [aiError, setAiError] = useState("");

  const [activeAISection, setActiveAISection] =
    useState<AISection>("summary");

  // Quiz states
  const [selectedAnswers, setSelectedAnswers] =
    useState<Record<number, string>>({});

  const [quizSubmitted, setQuizSubmitted] = useState(false);
  const [quizSaving, setQuizSaving] = useState(false);
  const [quizSaveError, setQuizSaveError] = useState("");
  const [savedQuizScore, setSavedQuizScore] = useState<number | null>(null);
 const lastSavedProgress = useRef(0);

const videoRef = useRef<HTMLVideoElement | null>(null);

const [savedPlaybackPosition, setSavedPlaybackPosition] = useState(0);
const [quizReview,setQuizReview]=useState<QuizReview[]>([])

  // Fetch video detail
  useEffect(() => {
    const fetchVideo = async () => {
      try {
        if (!apiUrl) {
          throw new Error("API URL is missing. Check .env.local.");
        }

        const response = await fetch(
          `${apiUrl.replace(/\/+$/, "")}/video/${videoId}`,
          {
            method: "GET",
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
          throw new Error(result.message || "Unable to fetch video.");
        }

        setVideo(result.data);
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

    if (videoId) {
      fetchVideo();
    }
  }, [videoId, router, apiUrl]);
  
  useEffect(() => {
  const fetchSavedProgress = async () => {
    try {
      if (!apiUrl || !videoId) return;

      const response = await fetch(
        `${apiUrl.replace(/\/+$/, "")}/progress/my-progress`,
        {
          method: "GET",
          credentials: "include",
          cache: "no-store",
        }
      );

      if (!response.ok) return;

      const result = await response.json();

      const progressList = Array.isArray(result.data)
        ? result.data
        : result.data?.progress || [];

      const currentProgress = progressList.find(
        (item: any) => item.video?._id === videoId
      );

      if (currentProgress) {
        setSavedPlaybackPosition(
          currentProgress.lastWatchedPosition || 0
        );

        lastSavedProgress.current =
          currentProgress.watchPercentage || 0;
      }
    } catch (error) {
      console.error("Error fetching saved progress:", error);
    }
  };

  fetchSavedProgress();
}, [apiUrl, videoId]);
useEffect(() => {
  const player = videoRef.current;

  if (
    player &&
    player.readyState >= 1 &&
    savedPlaybackPosition > 0 &&
    savedPlaybackPosition < player.duration
  ) {
    player.currentTime = savedPlaybackPosition;
  }
}, [savedPlaybackPosition]);

  // Fetch previously generated AI content
  useEffect(() => {
    const fetchAIContent = async () => {
      try {
        if (!apiUrl) {
          throw new Error("API URL is missing.");
        }

        const response = await fetch(
          `${apiUrl.replace(/\/+$/, "")}/ai/${videoId}`,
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
          return;
        }

        const content = result.data?.aiContent ?? result.data;

        if (content && content.status === "completed") {
          setAiContent(content);
        }
      } catch (err) {
        console.error("Unable to fetch saved AI content:", err);
      } finally {
        setAiFetching(false);
      }
    };

    if (videoId) {
      fetchAIContent();
    }
  }, [videoId, router, apiUrl]);

  // Generate transcript and AI study material
  const generateAIContent = async () => {
    try {
      setAiLoading(true);
      setAiError("");
      setAiContent(null);
      setSelectedAnswers({});
      setQuizSubmitted(false);
      setSavedQuizScore(null);
      setQuizSaveError("");
      setQuizReview([]);

      if (!apiUrl) {
        throw new Error("API URL is missing.");
      }

      const response = await fetch(
        `${apiUrl.replace(/\/+$/, "")}/ai/${videoId}/transcribe`,
        {
          method: "POST",
          credentials: "include",
        }
      );

      if (response.status === 401 || response.status === 403) {
        router.replace("/login");
        return;
      }

     const responseText = await response.text();
console.log("AI API status:", response.status);
console.log("AI API response:", responseText);

let result;

try {
  result = JSON.parse(responseText);
} catch {
  throw new Error("Backend returned HTML instead of JSON. Check the backend terminal.");
}

      if (!response.ok) {
        if( response.status === 409){
        throw new Error(
          result.message || "AI content generation failed."
        );}
       if( response.status === 502 || response.status=== 503){
        throw new Error(
          result.message || "AI service iss temporarily unavailable.plaease try again"
        );}
        throw new Error(
          result.message || "AI content genration failed"
        );

      }

      const content = result.data?.aiContent ?? result.data;

      setAiContent(content);
      setActiveAISection("summary");
    } catch (err) {
      setAiError(
        err instanceof Error
          ? err.message
          : "Something went wrong."
      );
    } finally {
      setAiLoading(false);
    }
  };

  // Upload authorized media and generate AI study material
  const generateFromAuthorizedMedia = async () => {
    try {
      if (!mediaFile) {
        throw new Error("Please select an audio or video file first.");
      }

      setAiLoading(true);
      setAiError("");
      setAiContent(null);
      setSelectedAnswers({});
      setQuizSubmitted(false);
      setSavedQuizScore(null);
      setQuizSaveError("");
      setQuizReview([]);

      if (!apiUrl) {
        throw new Error("API URL is missing.");
      }

      const formData = new FormData();
      formData.append("mediafile", mediaFile);

      const response = await fetch(
        `${apiUrl.replace(/\/+$/, "")}/video/${videoId}/transcribe-media`,
        {
          method: "POST",
          credentials: "include",
          body: formData,
        }
      );

      if (response.status === 401 || response.status === 403) {
        router.replace("/login");
        return;
      }

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.message || "Media transcription failed."
        );
      }

      const content = result.data?.aiContent ?? result.data;

      setAiContent(content);
      setActiveAISection("summary");
      setMediaFile(null);

    } catch (err) {
      setAiError(
        err instanceof Error
          ? err.message
          : "Something went wrong."
      );
    } finally {
      setAiLoading(false);
    }
  };

    // Generate AI study material from a manually pasted transcript
  const generateFromTranscript = async () => {
    try {
      if (!manualTranscript.trim()) {
        throw new Error("Please paste the video transcript first.");
      }

      setAiLoading(true);
      setAiError("");
      setAiContent(null);
      setSelectedAnswers({});
      setQuizSubmitted(false);
      setSavedQuizScore(null);
      setQuizSaveError("");
      setQuizReview([]);

      if (!apiUrl) {
        throw new Error("API URL is missing.");
      }

      const response = await fetch(
        `${apiUrl.replace(/\/+$/, "")}/ai/${videoId}/generate`,
        {
          method: "POST",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            transcript: manualTranscript.trim(),
          }),
        }
      );

      if (response.status === 401 || response.status === 403) {
        router.replace("/login");
        return;
      }

      const responseText = await response.text();

      let result;

      try {
        result = JSON.parse(responseText);
      } catch {
        throw new Error("Backend returned an invalid response.");
      }

      if (!response.ok) {
        throw new Error(
          result.message || "AI study material generation failed."
        );
      }

      const content = result.data?.aiContent ?? result.data;

      setAiContent(content);
      setActiveAISection("summary");

    } catch (err) {
      setAiError(
        err instanceof Error
          ? err.message
          : "Something went wrong."
      );
    } finally {
      setAiLoading(false);
    }
  };

  // Select quiz answer
  const handleAnswerSelect = (
    questionIndex: number,
    answer: string
  ) => {
    if (quizSubmitted) return;

    setSelectedAnswers((previous) => ({
      ...previous,
      [questionIndex]: answer,
    }));
  };


 

  // Submit quiz and save score in MongoDB
  const submitQuiz = async () => {
    try {
      setQuizSaving(true);
      setQuizSaveError("");


      if (!apiUrl) {
        throw new Error("API URL is missing.");
      }

      const totalQuestions = aiContent?.quiz?.length || 0;

      if (totalQuestions === 0) {
        throw new Error("No quiz questions available.");
      }

      if (Object.keys(selectedAnswers).length !== totalQuestions) {
        throw new Error("Please answer all questions.");
      }

      // const correctAnswers = calculateScore();

      // const percentage = Math.round(
      //   (correctAnswers / totalQuestions) * 100
      // );

      const response = await fetch(
        `${apiUrl.replace(/\/+$/, "")}/progress/${videoId}/quiz`,
        {
          method: "POST",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
           selectedAnswers,
          }),
        }
      );

      if (response.status === 401 || response.status === 403) {
        router.replace("/login");
        return;
      }

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.message || "Unable to save quiz score."
        );
      }

      // Save successful: display quiz result
      setSavedQuizScore(result.data?.score ?? null);
      setQuizReview(result.data?.quizReview?? [])
      setQuizSubmitted(true);


    } catch (err) {
      setQuizSaveError(
        err instanceof Error
          ? err.message
          : "Something went wrong."
      );
    } finally {
      setQuizSaving(false);
    }
  };
  const saveVideoProgress = async (
  percentage: number,
  currentTime: number,
  force = false
) => {
  try {
    if (!apiUrl || !videoId) return;

    const roundedPercentage = Math.min(
      100,
      Math.round(percentage)
    );

    // Avoid unnecessary API requests
    if (
      !force &&
      roundedPercentage < lastSavedProgress.current + 10
    ) {
      return;
    }

    if (
      !force &&
      roundedPercentage <= lastSavedProgress.current
    ) {
      return;
    }

    const response = await fetch(
      `${apiUrl.replace(/\/+$/, "")}/progress/${videoId}`,
      {
        method: "PATCH",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          watchPercentage: roundedPercentage,
          lastWatchedPosition: currentTime,
        }),
      }
    );

    if (!response.ok) {
      console.error("Failed to save video progress");
      return;
    }

    lastSavedProgress.current = Math.max(
      lastSavedProgress.current,
      roundedPercentage
    );
  } catch (error) {
    console.error("Error saving video progress:", error);
  }
};


  // Loading screen
  if (loading) {
    return (
      <main className="min-h-screen bg-[#090b12] p-8 text-white">
        Loading video...
      </main>
    );
  }

  // Error screen
  if (error || !video) {
    return (
      <main className="min-h-screen bg-[#090b12] p-8 text-white">
        <p className="text-red-400">
          {error || "Video not found."}
        </p>

        <button
          onClick={() => router.back()}
          className="mt-4 rounded bg-blue-500 px-4 py-2 text-white"
        >
          Go Back
        </button>
      </main>
    );
  }

  // AI navigation sections
 const aiSections: { id: AISection; label: string }[] = [
  { id: "summary", label: "Summary" },
  { id: "transcript", label: "Transcript" },
  { id: "topics", label: "Important Topics" },
  { id: "notes", label: "Study Notes" },
  { id: "questions", label: "Important Questions" },
  { id: "quiz", label: "Quizzes" },
];

  const quizQuestions = aiContent?.quiz || [];
  // Extract YouTube video ID
let youtubeVideoId = "";

if (video.youtubeUrl) {
  try {
    const url = new URL(video.youtubeUrl);
    const host = url.hostname.replace(/^www\./, "");

    if (host === "youtu.be") {
      youtubeVideoId = url.pathname.slice(1).split("/")[0];
    } else if (
      host === "youtube.com" ||
      host === "m.youtube.com"
    ) {
      youtubeVideoId =
        url.searchParams.get("v") ||
        url.pathname.split("/")[2] ||
        "";
    }

    if (!/^[a-zA-Z0-9_-]{11}$/.test(youtubeVideoId)) {
      youtubeVideoId = "";
    }
  } catch {
    youtubeVideoId = "";
  }
}

  return (
    <main className="min-h-screen bg-[#090b12] p-5 text-white md:p-8">

      {/* Header */}
      <header className="mb-8 flex items-center justify-between">
        <h1 className="text-2xl font-bold">
          Vid<span className="text-violet-400">AI</span>
        </h1>

        <button
          onClick={() => router.push("/dashboard")}
          className="rounded-xl border border-white/10 px-4 py-2 hover:bg-white/10"
        >
          Home
        </button>
      </header>

      <div className="grid gap-8 lg:grid-cols-3">

        {/* Video Player */}
        <section className="lg:col-span-2">{/* Video Thumbnail */}
{video.thumbnail && (
  <div className="mb-6 overflow-hidden rounded-xl">
    <img
      src={video.thumbnail}
      alt={video.title}
      className="aspect-video w-full object-cover"
    />
  </div>
)}



          <h2 className="mt-5 text-2xl font-bold">
            {video.title}
          </h2>

          <p className="mt-3 text-sm leading-7 text-gray-400">
            {video.description}
          </p>

          <div className="mt-5 flex gap-5 text-sm text-gray-400">
            <span>{video.views} views</span>
            <span>{video.duration} seconds</span>
          </div>

        </section>

        {/* AI Study Partner */}
        <aside className="rounded-2xl border border-white/10 bg-[#11141e] p-5">

          <h2 className="text-xl font-bold">
            ✦ AI Study Partner
          </h2>

          <p className="mt-2 text-sm text-gray-400">
            Learn smarter with AI-generated study materials.
          </p>

          {/* Generate AI Button */}
{/* Manual Transcript for YouTube Videos */}
{/* Automatic AI Generation for YouTube Videos */}
{video && (video.sourceType === "youtube" || video.youtubeUrl) && (
  <button
    onClick={generateAIContent}
    disabled={aiLoading}
    className="mt-5 w-full rounded-lg bg-violet-600 px-4 py-3 font-semibold hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-50"
  >
    {aiLoading
      ? "Retrieving Transcript and Generating..."
      : aiContent
        ? "Regenerate AI Material"
        : "Generate AI Study Material"}
  </button>
)}
{/* Upload authorized media for transcription */}
{video && (video.sourceType === "youtube" || video.youtubeUrl) && (
  <div className="mt-5 space-y-3">
    <label className="block text-sm font-medium text-gray-300">
      Upload an audio/video file you are authorized to use
    </label>

    <input
      type="file"
      accept="audio/*,video/*"
      onChange={(event) =>
        setMediaFile(event.target.files?.[0] ?? null)
      }
      disabled={aiLoading}
      className="block w-full text-sm text-gray-300"
    />

    {mediaFile && (
      <p className="text-sm text-gray-400">
        Selected: {mediaFile.name}
      </p>
    )}

    <button
      onClick={generateFromAuthorizedMedia}
      disabled={aiLoading || !mediaFile}
      className="rounded-lg bg-violet-600 px-4 py-2 text-white disabled:opacity-50"
    >
      {aiLoading
        ? "Uploading and generating..."
        : "Generate from uploaded media"}
    </button>
  </div>
)}

{/* Generate AI Button for Uploaded Videos */}
{!(video && (video.sourceType === "youtube" || video.youtubeUrl)) && (
  <button
    onClick={generateAIContent}
    disabled={aiLoading}
    className="mt-5 w-full rounded-lg bg-blue-600 px-4 py-3 font-semibold hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
  >
    {aiLoading
      ? "Generating Study Material..."
      : aiContent
        ? "Regenerate AI Material"
        : "Generate AI Study Material"}
  </button>
)}
        </aside>
      </div>

      {/* AI Generated Content */}
      {aiContent && (
        <section className="mt-8 rounded-2xl border border-white/10 bg-[#11141e] p-5 md:p-8">

         
          <h2 className="mb-6 text-2xl font-bold">
            AI Generated Study Material
          </h2>
          {/* Horizontal AI Navigation Tabs */}
<div className="mb-8 flex gap-3 overflow-x-auto whitespace-nowrap pb-2">
  {aiSections.map((section) => (
    <button
      key={section.id}
      onClick={() => setActiveAISection(section.id)}
      className={`shrink-0 rounded-xl border px-5 py-3 text-sm font-semibold transition ${
        activeAISection === section.id
          ? "border-violet-500 bg-violet-600 text-white"
          : "border-white/10 bg-white/5 text-gray-300 hover:bg-violet-500/20"
      }`}
    >
      {section.label}
    </button>
  ))}
</div>

          {/* Summary */}
          {activeAISection === "summary" && (
            <div>
              <h3 className="mb-4 text-xl font-semibold text-violet-400">
                Video Summary
              </h3>

              <p className="whitespace-pre-line leading-8 text-gray-300">
                {aiContent.summary || "No summary available."}
              </p>
            </div>
          )}

          {/* Transcript */}
          {activeAISection === "transcript" && (
            <div>
              <h3 className="mb-4 text-xl font-semibold text-violet-400">
                Video Transcript
              </h3>

              <p className="whitespace-pre-line leading-8 text-gray-300">
                {aiContent.transcript || "No transcript available."}
              </p>
            </div>
          )}

          {/* Important Topics */}
          {activeAISection === "topics" && (
            <div>
              <h3 className="mb-4 text-xl font-semibold text-violet-400">
                Important Topics
              </h3>

              <ul className="list-inside list-disc space-y-3 text-gray-300">
                {aiContent.importantTopics?.length ? (
                  aiContent.importantTopics.map((topic, index) => (
                    <li key={index}>{topic}</li>
                  ))
                ) : (
                  <li>No important topics available.</li>
                )}
              </ul>
            </div>
          )}

          {/* Study Notes */}
          {activeAISection === "notes" && (
            <div>
              <h3 className="mb-4 text-xl font-semibold text-violet-400">
                Study Notes
              </h3>

              <p className="whitespace-pre-line leading-8 text-gray-300">
                {aiContent.studyNotes || "No study notes available."}
              </p>
            </div>
          )}

          {/* Important Questions */}
          {activeAISection === "questions" && (
            <div>
              <h3 className="mb-4 text-xl font-semibold text-violet-400">
                Important Questions
              </h3>

              <ol className="list-inside list-decimal space-y-4 text-gray-300">
                {aiContent.importantQuestions?.length ? (
                  aiContent.importantQuestions.map((question, index) => (
                    <li key={index}>{question}</li>
                  ))
                ) : (
                  <li>No questions available.</li>
                )}
              </ol>
            </div>
          )}

          {/* Practice Quiz */}
          {activeAISection === "quiz" && (
            <div>
              <h3 className="mb-6 text-xl font-semibold text-violet-400">
                Practice Quiz
              </h3>

              {quizQuestions.length === 0 ? (
                <p className="text-gray-400">
                  No quiz questions available.
                </p>
              ) : (
                <>
                  {quizQuestions.map((question, index) => (
                    
                    <div
                      key={index}
                      className="mb-6 rounded-xl border border-white/10 p-5"
                    >
                      <h4 className="mb-4 font-semibold">
                        {index + 1}. {question.question}
                      </h4>

                      <div className="space-y-3">
                        {question.options.map((option, optionIndex) => (
                          <label
                            key={optionIndex}
                            className={`flex cursor-pointer items-center gap-3 rounded-lg border p-3 ${
                              selectedAnswers[index] === option
                                ? "border-violet-500 bg-violet-500/10"
                                : "border-white/10"
                            }`}
                          >
                            <input
                              type="radio"
                              name={`question-${index}`}
                              value={option}
                              checked={selectedAnswers[index] === option}
                              disabled={quizSubmitted || quizSaving}
                              onChange={() =>
                                handleAnswerSelect(index, option)
                              }
                            />

                            <span>{option}</span>
                          </label>
                        ))}
                        
                      </div>
                     

                      {/* Correct Answer and Explanation */}
                      {/* Correct Answer and Explanation */}
{quizSubmitted && quizReview[index] && (
  <div className="mt-4 rounded-lg bg-white/5 p-4 text-sm">
    <p
      className={
        quizReview[index].selectedAnswer ===
        quizReview[index].correctAnswer
          ? "text-green-400"
          : "text-red-400"
      }
    >
      Your answer: {quizReview[index].selectedAnswer}
    </p>

    <p className="mt-2 text-green-400">
      Correct answer: {quizReview[index].correctAnswer}
    </p>

    <p className="mt-2 text-gray-300">
      Explanation: {quizReview[index].explanation}
    </p>
  </div>
)}
                    </div>
                  ))}
                   {quizSubmitted && savedQuizScore !== null &&(
                          <div className="mt-5 rounded-xl border border-green-500/30 p-4">
                            <h3 className="text-xl font-bold text-green-400">
                              Quize Result
                            </h3>
                            <p className="mt-2 text-gray-300">
                              Your Score:{savedQuizScore}%
                            </p>
                          </div>
                        )}

                  {/* Submit Quiz */}
                  {!quizSubmitted ? (
                    <>
                      <button
                        onClick={submitQuiz}
                        disabled={
                          quizSaving ||
                          Object.keys(selectedAnswers).length !==
                            quizQuestions.length
                        }
                        className="rounded-lg bg-violet-600 px-6 py-3 font-semibold hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {quizSaving ? "Saving Score..." : "Submit Quiz"}
                      </button>

                      {quizSaveError && (
                        <p className="mt-3 text-sm text-red-400">
                          {quizSaveError}
                        </p>
                      )}
                    </>
                  ) : (
                    <div className="rounded-xl bg-violet-500/10 p-5">
                      
                     

                      <button
                        onClick={() => {
                          setSelectedAnswers({});
                          setQuizSubmitted(false);
                          setSavedQuizScore(null);
                          setQuizSaveError("");
                          setQuizReview([])
                        }}
                        className="mt-4 rounded-lg bg-blue-600 px-5 py-2 hover:bg-blue-700"
                      >
                        Try Again
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

        </section>
      )}

    </main>
  );
}

export default function VideoPage() {
  return (
    <Suspense fallback={<div>Loading video...</div>}>
      <VideoPageContent />
    </Suspense>
  );
}