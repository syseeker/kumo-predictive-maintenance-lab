// Lesson selection and the questions inside a lesson are independent.
export const lessonSteps = [
  {
    id: "decision",
    name: "Decision",
    question: "What decision are we making?",
    action: "See the records",
  },
  {
    id: "records",
    name: "Input",
    question: "Which records can we use?",
    action: "Why this approach?",
  },
  {
    id: "why",
    name: "Model choice",
    question: "Why this Kumo model or tool?",
    action: "Explore the algorithm",
  },
  {
    id: "algorithm",
    name: "Algorithm",
    question: "How does it turn inputs into an answer?",
    action: "See the expected output",
  },
  {
    id: "output",
    name: "Expected output",
    question: "What does it return?",
    action: "Reveal the outcome",
  },
  {
    id: "evidence",
    name: "Evidence",
    question: "How do we check the result?",
    action: "Find the code",
  },
  {
    id: "code",
    name: "Code",
    question: "Where is the code?",
    action: "Bring your own data",
  },
  {
    id: "adapt",
    name: "Bring your own data",
    question: "How would I use my own data?",
    action: "Next lesson",
  },
];

export function initialStep(value) {
  // An outcome always requires a deliberate reveal in the running lesson.
  if (value === "evidence") return "output";
  return value === "comparison" || lessonSteps.some((s) => s.id === value)
    ? value
    : "decision";
}
