// The example populations follow source/lab.py and source/bring_data.py.
// Model sizes and preprocessing details refer to the lab's local SDM 0.4.0 runners.
export function rowScenes(id, current) {
  const machine = `Machine ${current.id}`;
  const [voltage, rotation, pressure, vibration] = current.means.map((n) =>
    n.toFixed(2),
  );
  const warnings = `${current.warnings} warning${current.warnings === 1 ? "" : "s"}`;
  const age = `${current.age} year${current.age === 1 ? "" : "s"}`;

  if (id === "tabular")
    return [
      {
        label: "One table",
        title: "Which answer is missing?",
        explain:
          "Each past row pairs a machine’s readings with what happened over the next day. These labeled examples form the context. The row we want to score is the query.",
        apply: `By 06:00 on 19 April, ${machine} logged ${warnings} in the past day. We know all six inputs. Will any component fail in the next 24 hours?`,
        detail:
          "The lab uses 30 mornings across 100 machines. Of those 3,000 machine-days, 67 had at least one failure in the following day. The last examples start on 17 April and their labels are complete by 06:00 on 18 April. The machine number identifies the row and stays out of the six features.",
      },
      {
        label: "Cell embedding",
        title: "Turn a reading into a token",
        explain:
          "The model describes each value with a list of numbers called an embedding. It uses wave patterns at several frequencies to capture differences between values.",
        apply: `Follow the mean vibration of ${vibration} through the numerical path. The warning count of ${current.warnings} is also a measured value. A zero count means the log contains no warnings.`,
        detail:
          "After preprocessing, the model uses separate learned Fourier features and projections for numbers and categories. It combines sine and cosine values from overlapping groups of three features into tokens. For missing inputs, it fills in the context mean and adds a learned signal marking the gap. All six inputs here are present.",
        ref: 0,
      },
      {
        label: "Down a column",
        title: "How does this reading compare?",
        explain:
          "Attention lets the model give more weight to some inputs than others. It first gathers patterns down each column using a set of learned summaries. Each row can then draw on those summaries.",
        apply: `Read down the vibration column. Values such as 40.17 and 48.12 help put ${machine}’s ${vibration} in context.`,
        detail:
          "This is column-wise induced set attention. In the small model, 128 learned points attend to each feature group across the context rows. Both past and query rows then read those summaries. The query never contributes to the pool of past examples.",
        ref: 1,
      },
      {
        label: "Across a row",
        title: "Read the signals together",
        explain:
          "Now attention runs sideways. A reading can take on a different meaning depending on the other measurements from the same machine.",
        apply: `For ${machine}, mean rotation was ${rotation} and mean vibration was ${vibration}. The model can consider how these relate to each other and to the warning count of ${current.warnings}.`,
        detail:
          "Within a row, feature groups and learned readout tokens exchange information. The small classifier alternates column attention and row attention four times. The arcs illustrate possible interactions. Finding the strongest ones would require inspecting a model run.",
        ref: 1,
      },
      {
        label: "Readout",
        title: "Pack each row into one vector",
        explain:
          "A few special tokens collect information as the model reads across the row. Joining them gives every row the same length, ready for comparison.",
        apply: `Age (${age}), mean voltage (${voltage}), the other three averages and ${warnings} now contribute to one description of ${machine}.`,
        detail:
          "The local small classifier uses four readout tokens with 128 numbers each. The final row attention updates those tokens, then the encoder normalizes them and joins them into a 512-number vector. Each token can draw on the entire row.",
        ref: 1,
      },
      {
        label: "Labeled examples",
        title: "Let past outcomes guide the query",
        explain:
          "The model now compares whole rows. It uses the known answers attached to past examples to work out which patterns could matter for the new row. This is in-context learning.",
        apply: `On 17 April, Machine 2 had two warnings followed by a failure. Machine 1 had neither. ${machine}’s query can draw on all 3,000 examples, even those with a different warning count.`,
        detail:
          "The small model’s 12-layer transformer lets the query attend to the labeled context. Kumo Tabular learned this ability during pretraining exclusively on synthetic tables generated by structural causal models, with up to 60,000 context rows and 100 columns. The model parameters stay fixed during this single forward pass.",
        ref: 2,
      },
      {
        label: "Class scores",
        title: "Turn two scores into a risk estimate",
        explain:
          "The classifier produces a raw score for each answer. A calculation called softmax converts them into probabilities that add up to one.",
        apply: `For ${machine}, P(Yes) is the estimated chance of a failure in the next 24 hours. The planner could use that estimate to prioritize inspections.`,
        detail:
          "The raw scores are called logits. Softmax exponentiates each logit and divides by the sum of both exponentials. A different task, predicting a numerical target, uses Kumo Tabular’s regression model and its 999 quantiles.",
        ref: 3,
      },
    ];

  return [
    {
      label: "Few examples",
      title: "What could words add to these rows?",
      explain:
        "With few labeled examples, a definition can help explain a number. The Tabular Language Predictor turns evidence from the table into numerical inputs called soft tokens that a language model reads alongside words.",
      apply: `Only two of the latest 100 labeled rows had a failure. For ${machine}, we can explain what the inputs measure. The machine has been in service for ${age} and logged ${warnings} in the past 24 hours.`,
      detail:
        "The examples come from 06:00 on 17 April, with outcomes known by 06:00 on 18 April. This walkthrough applies that history to the selected machine on 19 April. The downloadable language example starts with Machine 1.",
    },
    {
      label: "Eight views",
      title: "Read one query eight ways",
      explain:
        "The tabular encoder reads the same examples and query in several forms called views. Each view gives it another way to compare the query with the earlier examples.",
      apply: `Mean pressure stays ${pressure} for ${machine} in the source row. The encoder can change how it scales that column or where the column appears in the table.`,
      detail:
        "The released checkpoint uses a large Kumo Tabular in-context encoder. Its eight views vary numerical transformations and column order while preserving class order. Each produces a hidden representation of the query before the final classification layer.",
      ref: 0,
    },
    {
      label: "Soft tokens",
      title: "Translate the eight views into tokens",
      explain:
        "A learned translator called the projector turns each view’s summary into one soft token. A soft token carries numbers directly into the language model without spelling them out as words.",
      apply: `For ${machine}, the 100 examples produce eight query tokens. Using all 3,000 examples could change the information in those tokens, but the query still gets eight.`,
      detail:
        "The projector maps each hidden representation into the language model’s embedding space and adds a learned vector for that view. The encoder, projector and language model trained together on synthetic tables. Some training examples included descriptions or text that changed the labeling rule.",
      ref: 1,
    },
    {
      label: "Input prompt",
      title: "Put definitions beside the numbers",
      explain:
        "The prompt brings together the question, column names and types, the query values and the eight soft tokens. Extra words can explain a unit or a rule the table leaves unclear.",
      apply: `The query contains an error count of ${current.warnings}. We could add “Warnings recorded in the preceding 24 hours.” A later diagnosis would give away the answer.`,
      detail:
        "The model also inserts learned tokens shared across tables and columns. These are separate from the eight tokens that depend on the query. Text is optional in the model and can describe the table, task, classes, domain or a specific query. This lab asks for a task description.",
      ref: 2,
    },
    {
      label: "Answer letters",
      title: "Give each possible answer a letter",
      explain:
        "The language model gets a short list of choices. A letter stands for each outcome seen among the labeled examples, so we can compare the scores of the possible answers.",
      apply: `A means no failure within 24 hours. B means at least one component fails. The counts of 98 and 2 describe the past examples. Which letter fits ${machine} today?`,
      detail:
        "The prompt lists the target classes with their shares of the context rows. The local recipe orders “no” before “yes” and uses that order across all eight views. The model supports one categorical target with up to ten observed classes.",
      ref: 2,
    },
    {
      label: "Class probabilities",
      title: "How much weight goes to B?",
      explain:
        "The language model uses the full prompt to score A and B. Softmax turns those scores into a probability for each answer.",
      apply: `The probability of B would be the risk estimate for ${machine}. To test whether the warning definition helps, keep these 100 rows fixed and compare runs with and without that definition.`,
      detail:
        "The classifier reads the language model’s scores for the answer letters and normalizes over those options only. The lab extracts the probability for “yes”. Check many unseen machine-days before drawing conclusions about the value of the descriptions.",
      ref: 3,
    },
  ];
}
