// The plan behind /goals. The site and this repository are public, so nothing here names people,
// labs, venues, programs or test scores, or says what an unpublished paper is about.

export type GoalId = "paper" | "grad" | "dsa" | "second" | "study" | "next" | "bonus";

export interface Goal {
  id: GoalId;
  name: string;
  finish: string;
  // The finish line's date, as shown and as a day key to count down to.
  date?: { label: string; key: string };
}

export const TIERS: { name: string; goals: Goal[] }[] = [
  {
    name: "Must",
    goals: [
      { id: "paper", name: "Research paper", finish: "Submitted by", date: { label: "20 June 2027", key: "2027-06-20" } },
      { id: "grad", name: "Grad school applications", finish: "All complete by", date: { label: "19 December 2027", key: "2027-12-19" } },
      { id: "dsa", name: "DSA", finish: "One problem each weekday, 30 minutes" },
    ],
  },
  {
    name: "Should",
    goals: [
      { id: "second", name: "Second paper in progress", finish: "Submitted around", date: { label: "24 May 2027", key: "2027-05-24" } },
      { id: "study", name: "RL and AI study", finish: "My own PPO and one RL project on GitHub" },
      { id: "next", name: "Jobs or research", finish: "Choose in the week of 1 March, then apply" },
    ],
  },
  {
    name: "Bonus",
    goals: [{ id: "bonus", name: "One more paper", finish: "Only when the musts are on track, with extra reading" }],
  },
];

export const DATES: { date: string; name: string; status: "confirmed" | "estimate" | "guess" | "my date" }[] = [
  { date: "2027-01-10", name: "Optional summer program", status: "confirmed" },
  { date: "2027-01-31", name: "First research application", status: "confirmed" },
  { date: "2027-03-30", name: "Second research application", status: "estimate" },
  { date: "2027-04-01", name: "Third research application", status: "confirmed" },
  { date: "2027-04-15", name: "Fourth research application", status: "confirmed" },
  { date: "2027-05-24", name: "Second paper", status: "guess" },
  { date: "2027-06-07", name: "Bonus autumn program", status: "estimate" },
  { date: "2027-06-20", name: "Research paper", status: "my date" },
  { date: "2027-11-16", name: "Fifth research application", status: "estimate" },
  { date: "2027-12-01", name: "First big round of grad school deadlines", status: "estimate" },
  { date: "2027-12-15", name: "Mid-December grad school deadlines", status: "estimate" },
  { date: "2027-12-19", name: "Every application complete", status: "my date" },
];

interface TaskSource {
  goal: GoalId;
  text: string;
  // The day it is meant for, when it has one.
  on?: string;
  // The week's deadline: the one task that can't slip.
  due?: true;
}

interface WeekSource {
  // The Monday.
  start: string;
  // DSA problems to aim for, and their topic.
  dsa: number;
  topic?: string;
  // Days with nothing at all.
  off?: string[];
  // Depends on the jobs-or-research choice in March.
  draft?: true;
  tasks: TaskSource[];
}

const WEEK_SOURCES: WeekSource[] = [
  { start: "2026-12-28", dsa: 0, off: ["2027-01-01"], tasks: [
    { goal: "study", text: "First 3 self-check questions, then 30 minutes of makemore Part 3", on: "2026-12-29" },
    { goal: "study", text: "Finish makemore Part 3", on: "2026-12-30" },
    { goal: "study", text: "makemore Part 5, WaveNet", on: "2026-12-31" },
    { goal: "study", text: "Build GPT with Karpathy, up to single-head attention (2 hours)", on: "2027-01-02" },
    { goal: "second", text: "Message the second paper’s lead about its status and my part", on: "2027-01-02" },
    { goal: "study", text: "Build GPT, multi-head to the full Transformer (2 hours)", on: "2027-01-03" },
  ] },
  { start: "2027-01-04", dsa: 2, topic: "arrays", tasks: [
    { goal: "paper", text: "Start at the lab. Ask about the paper’s claim, venue and my part" },
    { goal: "bonus", text: "Optional: apply to the summer program. Skip it if the week is too much", on: "2027-01-09" },
  ] },
  { start: "2027-01-11", dsa: 4, topic: "arrays, hashing", tasks: [
    { goal: "paper", text: "Get the platform running" },
    { goal: "paper", text: "Write down the paper’s claim, venue and my part", on: "2027-01-15" },
    { goal: "study", text: "GPT tokenizer", on: "2027-01-16" },
    { goal: "study", text: "First third of the GPT-2 video", on: "2027-01-17" },
  ] },
  { start: "2027-01-18", dsa: 4, topic: "two pointers", tasks: [
    { goal: "paper", text: "Read three related papers and draft a one-page problem statement" },
    { goal: "next", text: "Start the first research application one evening" },
    { goal: "study", text: "GPT-2 video, middle third", on: "2027-01-23" },
    { goal: "study", text: "GPT-2 video, last third", on: "2027-01-24" },
  ] },
  { start: "2027-01-25", dsa: 4, topic: "sliding window", tasks: [
    { goal: "paper", text: "Get the problem statement agreed" },
    { goal: "next", text: "Submit the first research application", on: "2027-01-28", due: true },
    { goal: "study", text: "makemore Part 4, first half", on: "2027-01-30" },
    { goal: "study", text: "makemore Part 4, second half. That finishes the playlist", on: "2027-01-31" },
  ] },
  { start: "2027-02-01", dsa: 4, topic: "stacks", tasks: [
    { goal: "paper", text: "Pick the baseline" },
    { goal: "study", text: "RL map 1: read the quickstart intro and the PufferLib docs, then write a tiny environment" },
    { goal: "second", text: "Agree my piece of the second paper", on: "2027-02-06" },
    { goal: "next", text: "Ask two professors for recommendation letters" },
  ] },
  { start: "2027-02-08", dsa: 4, topic: "binary search", tasks: [
    { goal: "paper", text: "Get the baseline running" },
    { goal: "study", text: "RL map 1: bind the environment to PufferLib and train an agent" },
    { goal: "second", text: "Outline my section", on: "2027-02-13" },
  ] },
  { start: "2027-02-15", dsa: 4, topic: "binary search, linked lists", tasks: [
    { goal: "paper", text: "Run the first experiment" },
    { goal: "grad", text: "Check whether my English test is still valid" },
    { goal: "study", text: "RL map 2: work through Karpathy’s Pong from Pixels" },
    { goal: "second", text: "Make a first small test set", on: "2027-02-20" },
  ] },
  { start: "2027-02-22", dsa: 4, topic: "linked lists", tasks: [
    { goal: "paper", text: "Show the first result" },
    { goal: "study", text: "DL map 18: Markov decision processes, TD learning and Q-learning" },
    { goal: "second", text: "Fix whatever broke in the test set", on: "2027-02-27" },
    { goal: "next", text: "Confirm both letter writers" },
  ] },
  { start: "2027-03-01", dsa: 4, topic: "trees", tasks: [
    { goal: "next", text: "Decide: jobs, research or both", due: true },
    { goal: "study", text: "RL map 2: classes of methods, then train Puffer Target" },
    { goal: "second", text: "Start making the full set", on: "2027-03-06" },
  ] },
  { start: "2027-03-08", dsa: 4, topic: "trees", tasks: [
    { goal: "paper", text: "Improve the method from the first result" },
    { goal: "study", text: "RL map 3: build an environment as complex as Target" },
    { goal: "second", text: "Finish the full set", on: "2027-03-13" },
    { goal: "next", text: "If jobs: update my CV and send the first 3 applications" },
  ] },
  { start: "2027-03-15", dsa: 4, topic: "heaps", tasks: [
    { goal: "paper", text: "Ask whether RL can go into the project" },
    { goal: "study", text: "RL map 3: train an agent on my environment, then add one feature" },
    { goal: "second", text: "Run the evaluation on the full set", on: "2027-03-20" },
  ] },
  { start: "2027-03-22", dsa: 3, topic: "review what I failed", tasks: [
    { goal: "paper", text: "Get the first main result" },
    { goal: "study", text: "RL map 4: read the PPO paper, then the GAE paper" },
    { goal: "next", text: "Submit the second research application", on: "2027-03-27", due: true },
  ] },
  { start: "2027-03-29", dsa: 3, topic: "backtracking", tasks: [
    { goal: "next", text: "Submit the third research application. Reuse the last answers", on: "2027-03-31", due: true },
    { goal: "study", text: "RL map 4: The 37 Implementation Details of PPO, next to CleanRL’s code" },
    { goal: "second", text: "Results table", on: "2027-04-03" },
  ] },
  { start: "2027-04-05", dsa: 4, topic: "backtracking", tasks: [
    { goal: "paper", text: "Fix the list of experiments the paper needs" },
    { goal: "study", text: "RL map 2: read the DQN paper, then skim Rainbow" },
    { goal: "next", text: "Submit the fourth research application. It needs a letter in first", on: "2027-04-10", due: true },
  ] },
  { start: "2027-04-12", dsa: 4, topic: "graphs", tasks: [
    { goal: "paper", text: "Run the experiments" },
    { goal: "study", text: "RL map 4: write PPO myself and check it against CleanRL" },
    { goal: "second", text: "Ask 3 people to help check the evaluation", on: "2027-04-17" },
    { goal: "next", text: "Email two labs directly with my result" },
  ] },
  { start: "2027-04-19", dsa: 2, topic: "light week", tasks: [
    { goal: "paper", text: "Paper work only. This is a light week" },
  ] },
  { start: "2027-04-26", dsa: 4, topic: "graphs", tasks: [
    { goal: "paper", text: "Run the ablations" },
    { goal: "study", text: "RL map 7: observations, rewards and hyperparameters. Skim IPPO and MAPPO" },
    { goal: "second", text: "Make the figures", on: "2027-05-01" },
  ] },
  { start: "2027-05-03", dsa: 4, topic: "1-D dynamic programming", tasks: [
    { goal: "paper", text: "Outline the paper and write its method section" },
    { goal: "study", text: "RL map 8: read Reinforcement Learning at Lyft" },
    { goal: "study", text: "RL map 5: pick my project" },
    { goal: "second", text: "Write my section", on: "2027-05-08" },
  ] },
  { start: "2027-05-10", dsa: 4, topic: "dynamic programming", tasks: [
    { goal: "paper", text: "Write the results section" },
    { goal: "grad", text: "Ask for the first recommendation letter, and about extending if I want to" },
    { goal: "study", text: "RL map 5: set up the simulator" },
    { goal: "second", text: "Send the full draft to co-authors", on: "2027-05-15" },
  ] },
  { start: "2027-05-17", dsa: 2, tasks: [
    { goal: "paper", text: "Send the full draft for review" },
    { goal: "second", text: "Final fixes", on: "2027-05-22" },
  ] },
  { start: "2027-05-24", dsa: 3, topic: "greedy", tasks: [
    { goal: "second", text: "Submit the second paper. The date is a guess, so check it", on: "2027-05-24", due: true },
    { goal: "paper", text: "Revise the draft" },
    { goal: "study", text: "RL map 5: train a first agent on my project" },
  ] },
  { start: "2027-05-31", dsa: 4, topic: "intervals", tasks: [
    { goal: "paper", text: "Second draft" },
    { goal: "study", text: "RL map 5: compare my agent with a simple baseline" },
    { goal: "bonus", text: "Apply to the autumn program. Skip it if I’m full", on: "2027-06-05" },
  ] },
  { start: "2027-06-07", dsa: 3, topic: "plus 1 timed mock", tasks: [
    { goal: "paper", text: "Fill the gaps reviewers would spot" },
    { goal: "study", text: "RL map 5: write up the project on GitHub" },
  ] },
  { start: "2027-06-14", dsa: 3, topic: "plus 1 timed mock", tasks: [
    { goal: "paper", text: "Submit the paper, or freeze it if the venue’s deadline is later", due: true },
    { goal: "grad", text: "Ask the other two letter writers" },
    { goal: "next", text: "If jobs: 5 applications" },
  ] },
  { start: "2027-06-21", dsa: 2, topic: "plus 1 timed mock", tasks: [
    { goal: "paper", text: "Clean up and hand over the code" },
    { goal: "next", text: "Update my CV and portfolio with both papers" },
  ] },
  { start: "2027-06-28", dsa: 0, tasks: [
    { goal: "grad", text: "Get all three letters agreed in writing" },
    { goal: "paper", text: "Last days at the lab. Say my thank-yous, then rest" },
  ] },
  { start: "2027-07-05", dsa: 2, draft: true, tasks: [
    { goal: "next", text: "Rest until Wednesday, then list every application and its status" },
    { goal: "next", text: "Jobs: 5 applications" },
    { goal: "next", text: "Research: email three labs with my papers" },
  ] },
  { start: "2027-07-12", dsa: 5, draft: true, tasks: [
    { goal: "grad", text: "Shortlist 8 programs, with each one’s deadline and GRE rule", due: true },
    { goal: "second", text: "Reply to the reviews, if it went into the May cycle" },
    { goal: "study", text: "ML map 3: classification and performance measures" },
    { goal: "next", text: "Jobs: 5 applications, 1 mock" },
    { goal: "next", text: "Research: follow up with the labs" },
  ] },
  { start: "2027-07-19", dsa: 5, draft: true, tasks: [
    { goal: "grad", text: "Book the English test for mid-August if I need it, and decide on the GRE", due: true },
    { goal: "study", text: "ML map 4: regression, gradient descent and regularisation" },
    { goal: "next", text: "Jobs: 5 applications, 1 mock" },
  ] },
  { start: "2027-07-26", dsa: 5, draft: true, tasks: [
    { goal: "grad", text: "One full English practice test", due: true },
    { goal: "second", text: "Choose the conference, or plan the resubmission" },
    { goal: "study", text: "ML map 6 and 7: decision trees, random forests and boosting" },
    { goal: "next", text: "Jobs: 5 applications, 1 mock" },
  ] },
  { start: "2027-08-02", dsa: 5, draft: true, tasks: [
    { goal: "grad", text: "English practice on my weakest section", due: true },
    { goal: "study", text: "LLM map phase 3: the InstructGPT paper and RLHF" },
    { goal: "next", text: "Jobs: 5 applications, 1 mock" },
    { goal: "next", text: "Research: apply to the August program" },
  ] },
  { start: "2027-08-09", dsa: 5, draft: true, tasks: [
    { goal: "grad", text: "Second English practice test", due: true },
    { goal: "study", text: "LLM map phase 3: LoRA and QLoRA" },
    { goal: "next", text: "Jobs: 5 applications, 1 mock" },
  ] },
  { start: "2027-08-16", dsa: 5, draft: true, tasks: [
    { goal: "grad", text: "Take the English test. No study or applications this week", due: true },
  ] },
  { start: "2027-08-23", dsa: 5, draft: true, tasks: [
    { goal: "grad", text: "List the stories and results for my statement", due: true },
    { goal: "study", text: "LLM map phase 3: start fine-tuning an open model with LoRA" },
    { goal: "next", text: "Jobs: review which applications got replies, and fix my CV" },
  ] },
  { start: "2027-08-30", dsa: 0, draft: true, tasks: [] },
  { start: "2027-09-06", dsa: 5, draft: true, tasks: [
    { goal: "grad", text: "First draft of my statement", due: true },
    { goal: "grad", text: "Check the new deadlines on each program’s page" },
    { goal: "study", text: "Finish the fine-tuning project and put it on GitHub" },
    { goal: "next", text: "Jobs: 5 applications, 1 mock" },
  ] },
  { start: "2027-09-13", dsa: 5, draft: true, tasks: [
    { goal: "grad", text: "Take the GRE if the shortlist needs it. If not, start the second draft", due: true },
    { goal: "next", text: "Jobs: 5 applications, 1 mock" },
  ] },
  { start: "2027-09-20", dsa: 5, draft: true, tasks: [
    { goal: "grad", text: "Second draft, sent to two people for feedback", due: true },
    { goal: "next", text: "Jobs: 5 applications, 1 mock" },
  ] },
  { start: "2027-09-27", dsa: 5, draft: true, tasks: [
    { goal: "grad", text: "Send the letter writers the program list, deadlines and my CV", due: true },
    { goal: "grad", text: "Check the budget, including application fees" },
    { goal: "bonus", text: "Read the Dota 2 paper, RL map 6" },
  ] },
  { start: "2027-10-04", dsa: 5, draft: true, tasks: [
    { goal: "grad", text: "Open every application account and fill in the basics", due: true },
    { goal: "bonus", text: "Read IMPALA, RL map 9" },
    { goal: "next", text: "Jobs: 5 applications, 1 mock" },
  ] },
  { start: "2027-10-11", dsa: 0, draft: true, tasks: [] },
  { start: "2027-10-18", dsa: 5, draft: true, tasks: [
    { goal: "grad", text: "Final statement, using the feedback", due: true },
    { goal: "bonus", text: "Read DreamerV3, RL map 9" },
    { goal: "next", text: "Jobs: 5 applications, 1 mock" },
    { goal: "next", text: "Research: check whether the fifth application has opened" },
  ] },
  { start: "2027-10-25", dsa: 5, draft: true, tasks: [
    { goal: "grad", text: "Tailor the statement for the two earliest programs and send my test results", due: true },
    { goal: "next", text: "Jobs: 5 applications, 1 mock" },
    { goal: "next", text: "Research: draft the fifth application" },
  ] },
  { start: "2027-11-01", dsa: 5, draft: true, tasks: [
    { goal: "grad", text: "Tailor two more statements and remind the letter writers", due: true },
    { goal: "next", text: "Jobs: 5 applications, 1 mock" },
    { goal: "next", text: "Research: finish the fifth application" },
  ] },
  { start: "2027-11-08", dsa: 5, draft: true, tasks: [
    { goal: "grad", text: "Submit any early-round programs", due: true },
    { goal: "next", text: "Research: submit the fifth application" },
  ] },
  { start: "2027-11-15", dsa: 5, draft: true, tasks: [
    { goal: "grad", text: "Tailor the remaining statements", due: true },
    { goal: "grad", text: "Check that every letter has arrived" },
    { goal: "next", text: "Jobs: 5 applications, 1 mock" },
  ] },
  { start: "2027-11-22", dsa: 5, tasks: [{ goal: "grad", text: "Submit everything due by 1 December", due: true }] },
  { start: "2027-11-29", dsa: 5, tasks: [{ goal: "grad", text: "Submit everything due by 9 December", due: true }] },
  { start: "2027-12-06", dsa: 5, tasks: [{ goal: "grad", text: "Submit everything due in mid-December", due: true }] },
  { start: "2027-12-13", dsa: 5, tasks: [
    { goal: "grad", text: "Confirm every application shows as complete, with letters and test results", due: true },
    { goal: "bonus", text: "Start the form for next summer’s program" },
  ] },
  { start: "2027-12-20", dsa: 0, tasks: [
    { goal: "next", text: "Look back at the year: papers, projects, applications and what I skipped" },
  ] },
  { start: "2027-12-27", dsa: 0, tasks: [
    { goal: "grad", text: "Rest, then plan 2028, starting with any January and February deadlines" },
  ] },
];

export interface Task extends TaskSource {
  id: string;
}

export interface Week extends Omit<WeekSource, "tasks"> {
  tasks: Task[];
}

// A task's id is its week, its goal and its place among that goal's tasks, so rewording it keeps
// its tick.
export const WEEKS: Week[] = WEEK_SOURCES.map((week) => {
  const seen: Partial<Record<GoalId, number>> = {};
  return {
    ...week,
    tasks: week.tasks.map((task) => {
      const place = (seen[task.goal] = (seen[task.goal] ?? 0) + 1);
      return { ...task, id: `${week.start}_${task.goal}${place}` };
    }),
  };
});

export const NORMAL_WEEK: { when: string; what: string; time?: string }[] = [
  { when: "Monday to Friday", what: "One DSA problem", time: "30 min" },
  { when: "Monday to Thursday", what: "RL after DSA, from 1 February", time: "45 min" },
  { when: "Saturday morning", what: "Second paper, from 6 February", time: "3 h" },
  { when: "Friday night, Sunday", what: "Off" },
];

export const RULES: { title: string; body: string }[] = [
  { title: "January is different", body: "Weekends finish the Zero to Hero playlist. Evenings are DSA only while I settle in." },
  { title: "On a bad day", body: "Read one DSA problem and its solution for 10 minutes. That counts." },
  { title: "After a missed day or week", body: "Skip it and start the next one fresh. Never double up." },
  { title: "When a week is too full", body: "Drop bonus first, then should. The musts stay." },
  { title: "Behind on everything", body: "Cut the second paper, then RL, then DSA. The research paper stays." },
  { title: "From July", body: "The grad school task comes first each week, at about 3 hours. Then DSA, then jobs or research. If an offer comes, that work replaces the jobs and research tasks." },
];

export const CHECKPOINTS: { date: string; question: string; ifNot: string }[] = [
  { date: "2027-01-15", question: "Are the paper’s claim, venue and my part clear?", ifNot: "Ask for a 30-minute meeting that week" },
  { date: "2027-01-31", question: "Is Zero to Hero finished?", ifNot: "Drop the GPT-2 video and start RL anyway" },
  { date: "2027-03-01", question: "Have I chosen jobs, research or both?", ifNot: "Do both, and start applying now" },
  { date: "2027-03-15", question: "Can RL go into the lab project?", ifNot: "Keep RL as evening study and forget the extra paper for now" },
  { date: "2027-05-24", question: "Is the second paper ready?", ifNot: "Send it to the next cycle and keep Saturdays free" },
];

// The plan as bars. A bar with no end is a single day: a choice or a check. `main` is the one that
// leads, and `open` is one still to be decided.
export interface Chart {
  title: string;
  // First day shown, and the day after the last.
  from: string;
  to: string;
  // Where the month lines fall.
  months: string[];
  bars: Bar[];
}

export interface Bar {
  name: string;
  // Whose tasks it counts.
  goal: GoalId;
  start: string;
  end?: string;
  main?: true;
  open?: true;
}

export const CHARTS: Chart[] = [
  {
    title: "Grad school applications lead the second half, whatever I choose in March",
    from: "2027-01-01",
    to: "2028-01-01",
    months: ["2027-01-01", "2027-03-01", "2027-05-01", "2027-07-01", "2027-09-01", "2027-11-01"],
    bars: [
      { name: "Research paper", goal: "paper", start: "2027-01-04", end: "2027-06-30" },
      { name: "Karpathy playlist", goal: "study", start: "2027-01-02", end: "2027-01-31" },
      { name: "RL basics and project", goal: "study", start: "2027-02-01", end: "2027-06-13" },
      { name: "Second paper", goal: "second", start: "2027-02-06", end: "2027-05-24" },
      { name: "Jobs, research, both?", goal: "next", start: "2027-03-01" },
      { name: "Research applications", goal: "next", start: "2027-03-22", end: "2027-04-15" },
      { name: "My chosen path", goal: "next", start: "2027-07-05", end: "2027-12-31", open: true },
      { name: "Grad applications", goal: "grad", start: "2027-07-12", end: "2027-12-19", main: true },
    ],
  },
  {
    title: "January to June: the research paper runs throughout, other goals take turns",
    from: "2026-12-29",
    to: "2027-07-01",
    months: ["2027-01-01", "2027-02-01", "2027-03-01", "2027-04-01", "2027-05-01", "2027-06-01"],
    bars: [
      { name: "Research paper", goal: "paper", start: "2027-01-04", end: "2027-06-30", main: true },
      { name: "DSA, weekdays", goal: "dsa", start: "2027-01-04", end: "2027-06-30" },
      { name: "Zero to Hero", goal: "study", start: "2026-12-29", end: "2027-01-31" },
      { name: "RL, four evenings", goal: "study", start: "2027-02-01", end: "2027-06-30" },
      { name: "Second paper, Saturdays", goal: "second", start: "2027-02-06", end: "2027-05-24" },
      { name: "Choose: jobs, research?", goal: "next", start: "2027-03-01" },
      { name: "Check: RL at the lab?", goal: "study", start: "2027-03-15" },
    ],
  },
];

export const MONTHS: { month: string; paper: string; study: string; second: string; dsa: string }[] = [
  { month: "January", paper: "Platform running, one-page problem statement agreed", study: "Zero to Hero finished", second: "One message about status and my part", dsa: "15: arrays, two pointers, sliding window" },
  { month: "February", paper: "Baseline and first experiment", study: "RL map 1 and 2: first environment and agent, Pong from Pixels. DL map 18", second: "Scope fixed, my section outlined", dsa: "30: stacks, binary search, linked lists" },
  { month: "March", paper: "First main result", study: "RL map 2 to 4: a harder environment, then the PPO and GAE papers", second: "My experiments running", dsa: "45: trees, heaps" },
  { month: "April", paper: "Full experiments and ablations", study: "RL map 4 and 7: my own PPO, the DQN paper, practical advice", second: "Results in, figures made", dsa: "60: backtracking, graphs" },
  { month: "May", paper: "Full draft out for review", study: "RL map 5: one small project", second: "Submit in the late May cycle", dsa: "75: dynamic programming, greedy, intervals" },
  { month: "June", paper: "Submit, hand over the code", study: "Write up the RL project", second: "Buffer, or respond to reviews", dsa: "90: timed mocks, weak topics" },
];

export const MAPS: { map: string; now: string; later: string }[] = [
  { map: "Reinforcement learning", now: "Sections 1 to 5 and 7, one paper from 8, three bonus papers from 6 and 9", later: "Infrastructure, the sim-building ladder, the rest of 6, 8 and 9, the full Berkeley course" },
  { map: "LLMs", now: "Phases 0 and 1, mostly through Karpathy’s playlist; the main papers and project of phase 3", later: "CS224N, phases 2 and 4, Constitutional AI" },
  { map: "AI research", now: "Sections 4 to 7, mostly through the playlist", later: "Generative models, modern LLMs, multimodal, state space models, geometric deep learning" },
  { map: "ML (beginners)", now: "Chapters 3, 4, 6 and 7, for job interviews", later: "Support vector machines, PCA, clustering" },
  { map: "DL (beginners)", now: "Chapter 18 on RL; chapters 10, 11 and 16 overlap the playlist", later: "The TensorFlow and Keras chapters, GANs" },
];

// The full plans this page comes from. Access is set on each one, not here.
export const PLANS: { label: string; href: string }[] = [
  { label: "My 2027 goals", href: "https://claude.ai/artifact/Gkqs4wYFdEwThKhG7n6VVR" },
  { label: "2027, week by week", href: "https://claude.ai/artifact/9zKHgT3Zjr9srfdZE5ZEGj" },
  { label: "The six-month plan", href: "https://claude.ai/artifact/Q5gjdUAjjpUzDXSY15JsAV" },
];
