import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY
});
export const translateTranscriptToEnglish = async (transcript) => {
    if (
        typeof transcript !== "string" ||
        !transcript.trim()
    ) {
        throw new Error("A valid transcript is required");
    }

    const response = await ai.models.generateContent({
        model: "gemini-3.5-flash-lite",

        contents: `
Translate the following video transcript into clear English.

Requirements:
- Preserve the original meaning.
- Do not summarize or omit information.
- Keep technical terms accurate.
- Return only the translated transcript.

TRANSCRIPT:
${transcript}
        `
    });

    const translatedText = response.text?.trim();

    if (!translatedText) {
        throw new Error("Transcript translation failed");
    }

    return translatedText;
};
export const generateStudyMaterial = async (transcript) => {

    // 1. Validate transcript
    if (
        typeof transcript !== "string" ||
        !transcript.trim()
    ) {
        throw new Error("A valid transcript is required");
    }

    if (transcript.length > 50000) {
        throw new Error("Transcript is too long");
    }

    // 2. Generate study material using Gemini
    let response;
    let lastError;

    for (let attempt = 1; attempt <= 3; attempt++) {
        try {
            response = await ai.models.generateContent({
                model: "gemini-3.5-flash-lite",

                contents: `
You are an expert educational assistant for VidAI.

Analyze the following educational video transcript and generate
complete and understandable study material.

Return the result in valid JSON using this structure:

{
    "summary": "A meaningful summary",
    "importantTopics": ["Topic 1", "Topic 2"],
    "studyNotes": "Detailed study notes",
    "importantQuestions": ["Question 1", "Question 2"],
    "quiz": [
        {
            "question": "Question text",
            "options": [
                "Option A",
                "Option B",
                "Option C",
                "Option D"
            ],
            "correctAnswer": "Exact correct option",
            "explanation": "Explanation of the answer"
        }
    ]
}

STUDY NOTES REQUIREMENTS:

1. Generate slightly more detailed notes than ordinary summaries.

2. Organize notes using:
   - Introduction
   - Main headings
   - Subheadings
   - Definitions
   - Important concepts
   - Examples wherever available
   - Conclusion

3. Explain every important topic in 3-5 meaningful sentences.

4. Explain technical terms in simple academic English.

5. Describe processes step by step wherever applicable.

6. Include advantages, disadvantages and applications
   only when supported by the transcript.

7. Make notes suitable for engineering students
   preparing for university examinations.

8. Use paragraphs and bullet points wherever appropriate.

9. Avoid very short one-line explanations.

10. Do not unnecessarily increase the length or repeat information.

OTHER REQUIREMENTS:

- Generate a clear and meaningful summary.
- Identify 10 to 15 important topics from the transcript.
- Arrange important topics in order of their relevance.
- Give a short explanation for each important topic.
- Generate exactly ten important questions.
- Questions should cover different concepts from the transcript.
- Include a mixture of definition-based, conceptual,
  descriptive and application-based questions.
- Avoid repeating similar questions.
- Generate exactly ten MCQs.
- Every MCQ must contain exactly four options.
- The correct answer must exactly match one option.
- Include explanations for all quiz answers.
- Use only information supported by the transcript.
- Return valid JSON only.
- Do not include Markdown code fences.
TRANSCRIPT:
${transcript}
                `,

                config: {
                    responseMimeType: "application/json"
                }
            });

            break;

        } catch (error) {
            lastError = error;

            const isTemporaryError =
                error.status === 503 ||
                error.message?.includes("UNAVAILABLE");

            if (!isTemporaryError || attempt === 3) {
                throw error;
            }

            const delay = 2000 * (2 ** (attempt - 1));

            console.log(
                `Gemini temporarily unavailable. Retry \${attempt} in \${delay / 1000} seconds.`
            );

            await new Promise(resolve =>
                setTimeout(resolve, delay)
            );
        }
    }

    if (!response) {
        throw lastError || new Error("Gemini generation failed");
    }

    // 3. Extract response
    const text = response.text;

    if (!text) {
        throw new Error("Gemini returned an empty response");
    }

    // 4. Parse JSON
    let result;

    try {
        result = JSON.parse(text);
    } catch {
        throw new Error("Gemini returned invalid JSON");
    }

    // 5. Validate response
    if (
        typeof result.summary !== "string" ||
        !Array.isArray(result.importantTopics) ||
        typeof result.studyNotes !== "string" ||
        !Array.isArray(result.importantQuestions) ||
        !Array.isArray(result.quiz)
    ) {
        throw new Error("Invalid study material structure");
    }

    // 6. Validate questions
if (
    result.importantTopics.length < 10 ||
    result.importantTopics.length > 15 ||
    result.importantQuestions.length !== 10 ||
    result.quiz.length !== 10
) {
    throw new Error(
        "Generate 10-15 important topics, 10 important questions and 10 quiz questions"
    );
}


for (let index = 0; index < result.quiz.length; index++) {
    const item = result.quiz[index];

    if (
        !item ||
        typeof item.question !== "string" ||
        !Array.isArray(item.options) ||
        item.options.length !== 4 ||
        typeof item.correctAnswer !== "string" ||
        typeof item.explanation !== "string"
    ) {
        throw new Error(
            `Invalid quiz question structure at question ${index + 1}`
        );
    }

    const options = item.options.map(option =>
        typeof option === "string" ? option.trim() : ""
    );

    if (options.some(option => !option)) {
        throw new Error(
            `Invalid options at quiz question ${index + 1}`
        );
    }

    const answer = item.correctAnswer.trim();

    let correctOption = options.find(
        option => option.toLowerCase() === answer.toLowerCase()
    );

    // Also accept A, B, C, D or Option A, Option B, etc.
    const letterMatch = answer.match(/^(?:option\s*)?([A-D])$/i);

    if (!correctOption && letterMatch) {
        const optionIndex =
            letterMatch[1].toUpperCase().charCodeAt(0) - 65;

        correctOption = options[optionIndex];
    }

    if (!correctOption) {
        throw new Error(
            `Quiz question ${index + 1}: correct answer does not match any option`
        );
    }

    item.question = item.question.trim();
    item.options = options;
    item.correctAnswer = correctOption;
    item.explanation = item.explanation.trim();
}


    // 7. Return study material
    return result;
};
