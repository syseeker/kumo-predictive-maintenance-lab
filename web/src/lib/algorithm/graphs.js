// The request builder takes its context from the last 100 rows of
// recordings/microsoft.json. These examples all finish before the query.
export const earlierCases = [
  { id: 1, age: 18, rotation: "447.67", vibration: "40.17", failed: false },
  { id: 2, age: 7, rotation: "364.07", vibration: "48.12", failed: true },
  { id: 99, age: 14, rotation: "444.82", vibration: "38.53", failed: true },
];

// The simulation has no time zone. UTC arithmetic preserves its clock.
const hourOfYear = (day, hour) =>
  (Date.UTC(2015, 3, day, hour) - Date.UTC(2015, 0, 1)) / 3600000;
const queryHour = hourOfYear(19, 6);
const exampleHour = hourOfYear(17, 12);
const clock = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "UTC",
});

export function graphRecords(current) {
  const warnings = [];
  const events = [];
  const failures = [];
  for (const [hour, , kind, code] of current.events) {
    if (kind === 4) {
      failures.push(hour);
      continue;
    }
    const row = {
      label: kind === 2 ? `Error ${code}` : `Part ${code} replaced`,
      time: clock.format(Date.UTC(2015, 0, 1, hour)).replace(",", ""),
      eligible: hour < exampleHour,
      hoursBefore: exampleHour - hour,
    };
    events.push(row);
    if (kind === 2 && hour > queryHour - 24) warnings.push(row);
  }
  const eligible = events.filter((event) => event.eligible);
  return {
    warnings,
    events,
    eligible,
    failureCount: failures.length,
    failed: failures.some(
      (hour) => hour > exampleHour && hour <= exampleHour + 24,
    ),
  };
}

function relational(current) {
  const machine = `Machine ${current.id}`;
  const { warnings } = graphRecords(current);
  const codes = new Intl.ListFormat("en").format(
    warnings.map((row) => row.label),
  );
  return [
    {
      label: "Task link",
      title: "Follow one question into the tables",
      explain:
        "A task row asks whether one machine will have a failure in the next day. One link finds its machine record. From there, the model can reach individual warnings.",
      apply: warnings.length
        ? `${machine} logged ${codes} in the last day. Each warning keeps its own time and code.`
        : `${machine} had no warnings in the last day. Its age, model and four sensor averages are still available.`,
      detail:
        "The lab joins on both snapshot and machine identifiers. These keys define connections. The encoder leaves them out of the features. Each task has exactly one link to an entity table and one target column.",
      ref: 0,
    },
    {
      label: "Known answers",
      title: "Give only past cases an answer",
      explain:
        "For an earlier question, the full day has already passed. The model shares that known answer with the rows belonging to that example. The new question stays open.",
      apply: `Machine 2 had two warnings on 17 April. A failure the next morning gives that earlier case a “yes”. The 19 April query for ${machine} has no label.`,
      detail:
        "The model assigns related rows to their task rows and distributes context targets during encoding. A warning can carry information about the outcome of its case without being the cause. Snapshot boundaries keep later repairs and failures out of earlier inputs.",
      ref: 1,
    },
    {
      label: "Row embeddings",
      title: "Turn each row into numbers",
      explain:
        "Attention lets the model compare values down a column and combine fields across a row. Each row becomes a list of numbers called an embedding.",
      apply: `${machine} has a mean rotation of ${current.means[1].toFixed(2)} and mean vibration of ${current.means[3].toFixed(2)}. The model reads those values together.`,
      detail:
        "A TabICLv2-style encoder works within each related table. It processes machine rows separately from warning rows, where the code and the time relative to the task matter. The colored blocks illustrate embeddings, without showing learned values.",
      ref: 1,
    },
    {
      label: "Message passing",
      title: "Move evidence along a link",
      explain:
        "One round of message passing moves information across one link, or hop. The machine combines its own embedding with messages from its warnings. The model then reads the updated machine row for the task.",
      apply: warnings.length
        ? `One hop brings ${codes} into the representation of ${machine}. Warnings from other machines stay with their own cases.`
        : `For ${machine}, there are no warning messages to combine. Compare the earlier example where two messages reach Machine 2.`,
      detail:
        "A graph neural network can reuse the same update rule across different table layouts. The local example sets num_hops to 1. After that round, the task link selects one machine embedding for each case, a step called readout.",
      ref: 2,
    },
    {
      label: "Past cases",
      title: "Compare the query with past cases",
      explain:
        "Each case now has a numerical description of its linked history. The query uses attention to weigh information from the cases with known answers.",
      apply: `The query for ${machine} can draw on all 100 examples from 17 April. Machines 2 and 99 each had a failure in the following 24 hours. The other 98 had none.`,
      detail:
        "This is in-context learning. The pretrained model uses the examples during prediction and keeps its weights fixed. The dots show which outcomes were observed. They reveal neither attention weights nor the new machine’s risk.",
      ref: 3,
    },
    {
      label: "Class scores",
      title: "Turn two scores into a probability",
      explain:
        "The classifier produces a raw score for each answer. A calculation called softmax turns the scores into probabilities that add up to one.",
      apply: `Here, p means the estimated chance that ${machine} will have a failure in the next 24 hours. ${current.id === 1 ? "Run the classifier separately for a value." : "The lab’s runnable example uses Machine 1."}`,
      detail:
        "The raw scores are called logits. Increasing the failure logit relative to the other logit increases the failure probability. For a numerical target, the regression model instead returns quantiles, values at different points in the predicted distribution.",
      ref: 3,
    },
  ];
}

function engine(current) {
  const machine = `Machine ${current.id}`;
  const { events, eligible, failed } = graphRecords(current);
  const latest = eligible.at(-1);
  return [
    {
      label: "Graph snapshot",
      title: "Connect the fleet records",
      explain:
        "Kumo Engine reads tables from files or a data warehouse. A graph stores each row as a point called a node. A link, or edge, connects each event to its machine.",
      apply: `The 60-day sample links ${events.length} warnings and replacements to ${machine}. Failure records sit in a separate table for building labels.`,
      detail: `The developer declares primary keys, foreign keys and time columns before building a graph snapshot. Model ${current.model} occurs on ${current.peers} machines. To reach those peers by following links, the developer could add a model table. The supplied data uses model as a field.`,
      ref: 0,
    },
    {
      label: "DiskGraph",
      title: "Find records without scanning the fleet",
      explain:
        "Engine maps each key to a compact integer. An index uses that number to locate the right stretch of records on disk. The loader can jump straight to the linked rows.",
      apply: `Look up ${machine} once to find its event links. Each link leads to an encoded row with details such as the event code and time.`,
      detail:
        "NVIDIA reports 2.4 bytes per key for the mapping in memory, using minimal perfect hashing. That figure covers the mapping alone. DiskGraph keeps an edge index and encoded rows on storage such as an NVMe drive. Offsets mark where the records start.",
      ref: 0,
    },
    {
      label: "Training labels",
      title: "Rewind to a completed day",
      explain:
        "A predictive query defines the machine, the question and the time window. Each earlier prediction time gives one training example. A failure during the following day makes its label “yes”.",
      apply: `Take noon on 17 April as an example. For ${machine}, ${failed ? "a failure appears" : "no failure appears"} in the next 24 hours. That makes the historical label “${failed ? "yes" : "no"}”.`,
      detail:
        "Count failures after the example time through 24 hours later. Any positive count gives one positive label, even if several components failed. Confirm full observation before using a negative label. This worked example uses a completed window in the Microsoft simulation.",
      ref: 1,
    },
    {
      label: "Time filter",
      title: "Gather only the history available then",
      explain:
        "Starting at the machine, the loader follows links to earlier records. It samples a limited number of neighbors so each example fits into a batch.",
      apply: `${eligible.length} of ${events.length} service events for ${machine} precede noon on 17 April. The diagram selects the three latest eligible rows to illustrate sampling.`,
      detail:
        "Each step across a link is one hop. The maximum number of neighbors sampled per hop is called the fanout. The training plan sets this limit and can vary it by link type. The sample shown here illustrates one possible selection.",
      ref: 2,
    },
    {
      label: "GPU batch",
      title: "Send a batch to the model",
      explain:
        "The loader groups several examples, keeping the connections for each one. It packages their features and links into arrays called tensors and sends the batch to the graphics processor.",
      apply: `For ${machine}, the batch can include Model ${current.model}, an event code and the time since that event. Only the selected neighborhood needs to travel with the example.`,
      detail:
        "The universal data loader can gather graphs, sequences or aggregates from DiskGraph. This example follows the graph route to the built-in temporal graph neural network. NVIDIA lists custom PyTorch and Structured Data Models integration as upcoming in the Engine overview.",
      ref: 2,
    },
    {
      label: "Graph model",
      title: "Combine messages with the machine row",
      explain:
        "The model encodes each row and how long ago each event happened. It combines messages from nearby rows with the machine’s own information.",
      apply: `For ${machine}, “${latest.label}” at ${latest.time} occurred ${latest.hoursBefore} ${latest.hoursBefore === 1 ? "hour" : "hours"} before the training example. The model can use both its type and its age.`,
      detail:
        "A temporal heterogeneous graph neural network learns separate weights for different types and directions of links. Sum, mean and maximum capture different patterns in neighboring messages. A skip connection preserves information from the machine itself. Each layer reaches one hop farther.",
      ref: 3,
    },
    {
      label: "Train and score",
      title: "Learn first, then score a new case",
      explain:
        "During training, the model compares its estimates with known answers and adjusts its weights. During inference, it keeps the weights fixed and scores a new history.",
      apply: `A trained model could use ${machine}’s 19 April history to estimate failure risk for the following day. The lab prepares the data and leaves training to a configured program.`,
      detail:
        "A classification head turns the machine embedding into a prediction. The training loss measures disagreement with the label and drives the weight update. Reserve later dates and separate machines for evaluation before relying on the warnings.",
      ref: 3,
    },
  ];
}

export function graphScenes(id, current) {
  return id === "relational" ? relational(current) : engine(current);
}
