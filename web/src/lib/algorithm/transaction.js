const guide =
  "https://github.com/NVIDIA/kumo-engine/blob/main/packages/experimental/kumo-transaction/recipes/";
export const firstRecipe = guide + "blueprint_v1/README.md";
const date = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "UTC",
});

// The training example supplies all machines. Show three complete groups for one.
// An hour with several events must survive intact even at the edge of the excerpt.
export function serviceGroups(current) {
  const groups = [];
  for (const [hour, , kind, code] of current.events) {
    if (kind === 4) continue;
    if (groups.at(-1)?.hour !== hour) {
      groups.push({
        hour,
        time: date.format(Date.UTC(2015, 0, 1, hour)).replace(",", ""),
        entries: [],
      });
    }
    groups
      .at(-1)
      .entries.push(
        kind === 2 ? "Error " + code : "Part " + code + " replaced",
      );
  }
  return groups;
}

export function transactionScenes(id, current) {
  const groups = serviceGroups(current);
  const last = groups.at(-1);
  const previous = groups.at(-2);
  const hours = last.hour - previous.hour;
  const machine = "Machine " + current.id;
  const gap = hours + (hours === 1 ? " hour" : " hours");
  const codes = new Intl.ListFormat("en").format(last.entries);
  const recipeLink = ["Kumo Transaction · blueprint_v1", firstRecipe];
  return [
    {
      label: "Event history",
      title: "Which events belong together?",
      explain:
        "Kumo Transaction learns from events that occur at uneven intervals. In the financial example, payments belong to one account. Here, warnings and replacements belong to one machine.",
      apply: `${machine} has ${groups.length} distinct event times in 60 days. The last two are ${gap} apart. ${last.entries.length > 1 ? codes + " share the latest hour, so their order is unknown." : "The most recent entry is “" + codes + "”."}`,
      detail:
        "The kit provides a training recipe without pretrained weights. Kumo Engine’s DiskGraph normally supplies each history through the chosen time. Graph learning is optional. Step 8 groups the fleet’s service events by machine and hour. A training program would need to translate those groups into model inputs.",
      resource: recipeLink,
    },
    {
      label: "Field tokens",
      title: "Give each field a meaning",
      explain:
        "A token is an identifier the model can read. The flat recipe puts field tokens in a line. Including time tells the model whether two events came minutes or weeks apart.",
      apply: `For ${machine}, keep the ${gap} gap and the codes from ${last.time} together. A single count would lose which events occurred.`,
      detail:
        "The financial tokenizer encodes fields such as merchants and amounts. For this example we propose a time bucket, elapsed hours and a set of codes per hour. Encoding the set together avoids inventing an order. Fit the vocabulary on training records only. A coarse time bucket can discard useful detail.",
      ref: 0,
      anchor: "design-choices-that-matter",
    },
    {
      label: "Learn order",
      title: "Ask the model to predict one token ahead",
      explain:
        "During training, the decoder reads the history from left to right. At each position it predicts the next token. The actual next token is already in the log, so this part needs no failure labels.",
      apply: `Stop just before the last code group. The training target is “${codes}”. The model must predict it before it can read it.`,
      detail:
        "The blueprint_v1 recipe trains a Hugging Face Llama decoder in the kit’s own PyTorch loop. Causal attention blocks later tokens. Each output at position i is compared with the token at i + 1. This shifted target prevents the model from succeeding by copying the current token. NeMo AutoModel is unnecessary for this recipe.",
      ref: 1,
      resource: recipeLink,
    },
    {
      label: "Readout",
      title: "Keep a summary of the entire sequence",
      explain:
        "After training, let the decoder read all eligible events. The last token’s internal state now reflects earlier tokens too. Saving this list of numbers gives us an embedding.",
      apply: `For ${machine}, the summary can reflect both “${previous.entries.join(" and ")}” and the later “${codes}”. Changing that order could change the embedding.`,
      detail:
        "The last-token readout selects the final valid position, ignoring padding. This is a hidden representation, separate from the scores used to predict the next token. The financial recipe compares up to 128 recent transactions against one transaction alone. This small fleet illustrates the operation without a trained embedding.",
      ref: 2,
      resource: recipeLink,
    },
    {
      label: "Reuse",
      title: "Give the same history two different jobs",
      explain:
        "A task head is a predictor built for one question. Two heads can use the same frozen embedding, but each needs examples with its own correct answers.",
      apply: `One head could estimate whether ${machine} will fail in 24 hours. Another could estimate whether a warning will recur within a week. The event log alone does not provide both sets of labels.`,
      detail:
        "Use the same point in time for the embedding and both questions. Construct each label only once its observation window has closed. A linear classifier can test the frozen embedding. The kit also supports adapting selected weights with low-rank updates. Evaluate that as a separate experiment.",
    },
    {
      label: "Two tiers",
      title: "What if the log is too long?",
      explain:
        "The flat design spends one position on each field. A two-tier design first combines fields within each event. A second model reads one summary per event, leaving room for a longer history.",
      apply: `In this proposed version we treat one logged hour as an event. The values for ${last.time} would share one position in ${machine}’s history.`,
      detail:
        "This is a design alternative. The blueprint_v2 recipe compresses the profile and each event separately before a causal decoder predicts the next event’s fields. The pragma_like recipe instead uses a bidirectional history encoder for masked prediction. Neither extra encoder runs inside the flat blueprint_v1 recipe.",
      anchor: "design-choices-that-matter",
      resource: [
        "Two-tier recipe · blueprint_v2",
        guide + "blueprint_v2/README.md",
      ],
    },
    {
      label: "Graph option",
      title: "Could another machine supply a clue?",
      explain:
        "A sequence describes one machine. A graph can add information about connected machines. To test that idea, a separate graph model summarizes the neighbors and passes that summary to the sequence model.",
      apply: `Model ${current.model} appears on ${current.peers} machines including ${machine}. A shared model record could connect them. A matching part type alone cannot identify a shared physical part.`,
      detail:
        "This optional hybrid uses DiskGraph to align neighbors and history at the same time. The graph encoder can learn from labels or predict future neighborhood statistics. Freeze it and project its summary into the profile input. Compare graph only, sequence only and combined models on the same cases.",
      anchor: "adding-graph-signal",
    },
    {
      label: "Test the gain",
      title: "Did the embedding improve the warning?",
      explain:
        "Try the same classifier twice. Give it the ordinary columns first. Then add the learned summary. Keep the test machines and dates identical so we can tell whether the extra information helps.",
      apply: `At a fixed number of inspections, would the team catch more failures? ${machine} is one possible test case. The 100-machine simulation cannot establish a benefit on a working fleet.`,
      detail:
        "Use separate machines and later dates for evaluation. Also compare with hand-built history features and an order-shuffled control. NVIDIA’s TabFormer tests found that the history embedding did not consistently improve on raw features. This experiment tests a new hypothesis for maintenance.",
      ref: 3,
      anchor: "what-the-kit-provides",
      resource: recipeLink,
    },
  ];
}
